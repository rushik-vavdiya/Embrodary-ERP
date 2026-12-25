import { expect, it } from "vitest";
import { FORMATS } from "../../shared/stitch-engine/index.js";
import { addDays, factory, newBusiness, square, today, useDatabase } from "./setup/app.js";

useDatabase();

// The whole business in one test: order -> design -> export -> production -> quality -> challan -> invoice -> payment -> profit
it("runs an order from enquiry to profit report", async () => {
  const biz = await newBusiness(), { api } = biz, day = today(), f = await factory(biz);

  const design = await api.post("/designs", { name: "Paisley border", doc: square() });
  expect(design.stats.stitches).toBeGreaterThan(500);
  const quote = await api.post("/quotations", { partyId: f.customer._id, day, type: "own_fabric", items: [{ designId: design._id, qty: 200, stitchesPerPiece: 20000, billing: { method: "per_1000_stitches", rate: 250, extras: [{ label: "Design charge", basis: "fixed", rate: 50000 }] }, taxRate: 5 }] });
  expect(quote).toMatchObject({ amount: 1050000, tax: 52500, total: 1102500 });
  await api.post(`/quotations/${quote._id}/convert`, {}, 409); // not accepted yet
  await api.post(`/quotations/${quote._id}/status`, { status: "accepted" }, 200);
  const order = await api.post(`/quotations/${quote._id}/convert`, { dueDay: addDays(day, 7) });
  const item = order.items[0]._id, entry = (o) => f.entry({ orderId: order._id, itemId: item, ...o });

  // No production before the design is approved
  const blocked = await api.post("/production", entry(), 409);
  expect(blocked.body.code).toBe("DESIGN_NOT_APPROVED");
  const { url } = await api.post(`/designs/${design._id}/share`, { days: 7 });
  const token = url.split("/").pop(), { as } = await import("./setup/app.js"), guest = as(null);
  const seen = await guest.get(`/public/designs/${token}`);
  expect(seen).toMatchObject({ name: "Paisley border", business: "Test Embroidery" });
  await guest.post(`/public/designs/${token}`, { name: "Customer", decision: "approve" }, 200);

  const file = await api.raw("post", `/designs/${design._id}/export`, { format: "dst" });
  expect(file.status).toBe(200);
  expect(FORMATS.dst.decode(new Uint8Array(file.body)).count).toBeGreaterThan(500);

  const plan = await api.post("/planning", { orderId: order._id, itemId: item, machineId: f.machine._id, qty: 200, plannedStart: new Date().toISOString() });
  expect((await api.get(`/orders/${order._id}`)).stage).toBe("assigned");
  await api.post("/production", entry({ pieces: 105, rejects: 5, assignmentId: plan._id }));
  const second = await api.post("/production", entry({ pieces: 100, shiftId: biz.night, assignmentId: plan._id }));
  expect(second.orderStage).toBe("quality");
  expect(second.stitches).toBe(2000000);
  expect((await api.get(`/planning/${plan._id}`)).status).toBe("done");

  const defect = biz.lib.defect[0]._id, check = (o) => ({ day, orderId: order._id, itemId: item, ...o });
  await api.post("/quality", check({ passed: 201 }), 409);
  await api.post("/quality", check({ passed: 190, rework: 10, defects: [{ defectId: defect, qty: 10 }], reworkCost: 5000 }));
  expect((await api.get(`/orders/${order._id}`)).stage).toBe("rework");
  await api.post("/production", entry({ kind: "rework", pieces: 10, materials: [] }));
  await api.post("/quality", check({ passed: 10 }));
  expect((await api.get(`/orders/${order._id}`)).stage).toBe("packing");

  const line = (qty) => ({ kind: "delivery", day, partyId: f.customer._id, lines: [{ orderId: order._id, itemId: item, qty }] });
  await api.post("/challans", line(201), 409);
  const challan = await api.post("/challans", line(200));
  expect((await api.get(`/orders/${order._id}`)).stage).toBe("dispatched");

  const ready = await api.get(`/invoices/from-order/${order._id}`);
  expect(ready.lines[0]).toMatchObject({ qty: 200, amount: 1050000 });
  const draft = await api.post("/invoices", { partyId: f.customer._id, day, lines: ready.lines, challanIds: [challan._id] });
  const invoice = await api.post(`/invoices/${draft._id}/post`, {}, 200);
  expect(invoice).toMatchObject({ taxable: 1050000, cgst: 26250, sgst: 26250, igst: 0, total: 1102500, balance: 1102500 });
  expect((await api.get(`/orders/${order._id}`)).stage).toBe("invoiced");

  await api.post("/payments", { direction: "in", partyId: f.customer._id, accountId: biz.bank, day, amount: 500000, mode: "upi", allocations: [{ invoiceId: invoice._id, amount: 500000 }] });
  expect((await api.get(`/invoices/${invoice._id}`)).balance).toBe(602500);
  await api.post("/payments", { direction: "in", partyId: f.customer._id, accountId: biz.bank, day, amount: 602500, mode: "bank", allocations: [{ invoiceId: invoice._id, amount: 602500 }] });
  expect((await api.get(`/invoices/${invoice._id}`))).toMatchObject({ balance: 0, paid: 1102500 });

  // Profit: revenue without tax, minus 8 cones of thread at Rs 100
  const pl = await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`);
  expect(pl).toMatchObject({ revenue: 1050000, direct: 80000, grossProfit: 970000, netProfit: 970000 });
  const report = await api.get(`/reports/order_profit?from=${day}&to=${day}`), row = report.rows.find((r) => r.number === order.number);
  expect(row).toMatchObject({ revenue: 1050000, material: 80000, pieces: 200 + 10 });
  expect(row.profit).toBe(row.revenue - row.material - row.machine - row.wages - row.subcontract - row.other);
  const compare = await api.get(`/costing/order/${order._id}`);
  expect(compare.actual.invoiced).toBe(1050000);
  expect(compare.actual.total).toBe(compare.actual.rows.reduce((s, r) => s + r.amount, 0));
  expect(compare.estimate.total).toBeGreaterThan(0);
  const dash = await api.get("/dashboard");
  expect(dash.production.today.pieces).toBe(210);
  expect(dash.money.revenue).toBe(1050000);
  expect(dash.dues.receivable).toBe(0);
});

it("matches the check values from the brief", async () => {
  const biz = await newBusiness(), f = await factory(biz), r = await biz.api.post("/costing/compute", { input: { qty: 200, stitchesPerPiece: 20000, heads: 20, rpm: 750, setupMinutes: 0, efficiency: 1, billing: { method: "per_1000_stitches", rate: 250 } } }, 200);
  expect(f.order.amount).toBe(1000000); // Rs 10,000
  expect(r).toMatchObject({ totalStitches: 4000000, runs: 10, revenue: 1000000 });
  expect(Math.round(r.stitchingMinutes)).toBe(267);
});

it("keeps old orders unchanged when a preset or rate changes", async () => {
  const biz = await newBusiness(), f = await factory(biz), { api } = biz;
  const before = (await api.get(`/orders/${f.order._id}`)).snapshot;
  const preset = biz.lib.stitch_preset[0];
  await api.patch(`/library/${preset._id}`, { name: preset.name, attrs: { density: 0.99 } });
  const { settings } = await api.get("/business/profile");
  await api.patch("/business/settings", { costComponents: settings.costComponents.map((c) => ({ ...c, rate: 1 })) });
  const after = (await api.get(`/orders/${f.order._id}`)).snapshot;
  expect(after).toEqual(before);
  expect(after.library.find((l) => l.code === preset.code).attrs.density).not.toBe(0.99);
});

it("handles customer fabric, subcontract work and their bills", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz, { type: "customer_fabric", qty: 100 }), day = today();
  const none = await api.post("/production", f.entry({ pieces: 50, fabricUsed: 100 }), 409);
  expect(none.body.code).toBe("NO_FABRIC");
  await api.post("/challans", { kind: "fabric_in", day, partyId: f.customer._id, orderId: f.order._id, partyRef: "ST-9", lines: [{ fabric: "Georgette", qty: 300 }] });
  const made = await api.post("/production", f.entry({ pieces: 50, fabricUsed: 150, fabricDamage: 5 }));
  let [row] = await api.get("/fabric");
  expect(row).toMatchObject({ received: 300, used: 150, damaged: 5, balance: 145 });
  await api.post("/challans", { kind: "fabric_out", day, partyId: f.customer._id, orderId: f.order._id, lines: [{ fabric: "Georgette", qty: 146 }] }, 409);
  await api.post(`/production/${made._id}/cancel`, { reason: "Wrong entry" }, 200);
  [row] = await api.get("/fabric");
  expect(row).toMatchObject({ used: 0, damaged: 0, balance: 300 });

  const worker = await api.post("/parties", { name: "Ajay Job Work", kinds: ["subcontractor"] });
  const job = await api.post("/subcontract", { partyId: worker._id, orderId: f.order._id, itemId: f.item, process: "Hand stone work", day, qty: 60, rate: 1000 });
  await api.post(`/subcontract/${job._id}/receive`, { day, good: 61 }, 409);
  const got = await api.post(`/subcontract/${job._id}/receive`, { day, good: 38, rejected: 2 }, 200);
  expect(got).toMatchObject({ receivedQty: 38, rejectedQty: 2, billed: 38000, status: "partial" });
  expect((await api.get(`/parties/${worker._id}/overview`)).balance.payable).toBe(38000);
  expect((await api.get(`/orders/${f.order._id}`)).items[0].producedQty).toBe(38);
  await api.post(`/subcontract/${job._id}/receipts/${got.receipts[0]._id}/cancel`, { reason: "Counted wrong" }, 200);
  expect((await api.get(`/parties/${worker._id}/overview`)).balance.payable).toBe(0);
  expect((await api.get(`/orders/${f.order._id}`)).items[0].producedQty).toBe(0);
});

it("saves a curve with Bezier handles, as the studio draws it", async () => {
  const { api } = await newBusiness(), doc = square();
  Object.assign(doc.objects[0].subpaths[0].nodes[0], { in: [-4, 0], out: [4, 0] });
  const design = await api.post("/designs", { name: "Curve", doc });
  expect(design.stats.stitches).toBeGreaterThan(500);
});

it("records why an order is late and keeps staff documents", async () => {
  const { api } = await newBusiness();
  const party = await api.post("/parties", { name: "Late Customer", kinds: ["customer"] });
  const order = await api.post("/orders", { partyId: party._id, day: "2026-12-01", type: "job_work", items: [{ description: "Butta", qty: 10, billing: { method: "per_piece", rate: 100 } }] });
  expect((await api.patch(`/orders/${order._id}`, { delayReason: "Fabric came late" })).delayReason).toBe("Fabric came late");
  const file = await api.post("/files", { file: Buffer.from("%PDF-1.4\n%%EOF"), name: "id.pdf", fields: { module: "employees" } });
  const staff = await api.post("/hr/employees", { name: "Asha" });
  const saved = await api.patch(`/hr/employees/${staff._id}`, { documents: [{ fileId: file._id, name: file.name }] });
  expect(saved.documents).toHaveLength(1);
});
