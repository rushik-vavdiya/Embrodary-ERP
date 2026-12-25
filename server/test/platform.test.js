import ExcelJS from "exceljs";
import { expect, it } from "vitest";

import { FORMATS } from "../../shared/stitch-engine/index.js";
import { checkBusiness } from "../src/modules/notification/alerts.job.js";
import { systemContext } from "../src/core/context.js";
import { REPORTS } from "../src/modules/report/report.service.js";
import { addDays, as, factory, mongoose, newBusiness, square, staff, today, useDatabase } from "./setup/app.js";

useDatabase();
const day = today();
const isPdf = (r) => { expect(r.status, JSON.stringify(r.body).slice(0, 300)).toBe(200); expect(r.body.subarray(0, 5).toString()).toBe("%PDF-"); expect(r.body.length).toBeGreaterThan(3000); };

it("prints every document in all three languages", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz, { taxRate: 5 });
  const design = await api.post("/designs", { name: "ફૂલ બોર્ડર", doc: square() }), quote = await api.post("/quotations", { prospect: { name: "नया ग्राहक" }, day, type: "job_work", items: [{ qty: 10, billing: { method: "per_piece", rate: 1000 } }] });
  const inv = await api.post(`/invoices/${(await api.post("/invoices", { partyId: f.customer._id, day, lines: [{ description: "ભરતકામ", qty: 2, rate: 50000, taxRate: 5 }] }))._id}/post`, {}, 200);
  const note = await api.post(`/invoices/${inv._id}/credit-note`, { day, reason: "Less", lines: [{ index: 0, amount: 1000 }] });
  const pay = await api.post("/payments", { direction: "in", partyId: f.customer._id, accountId: biz.bank, day, amount: 5000, mode: "cash" });
  const po = await api.post("/purchases", { supplierId: f.customer._id, day, warehouseId: biz.store, lines: [{ itemId: f.thread._id, qty: 5, rate: 100 }] });
  const ch = await api.post("/challans", { kind: "fabric_in", day, partyId: f.customer._id, lines: [{ fabric: "Net", qty: 20 }] });
  await api.post("/hr/salaries/run", { month: day.slice(0, 7) }, 200);
  const slip = (await api.get("/hr/salaries")).items[0];
  const all = { invoice: [inv._id, note._id], quotation: [quote._id], order: [f.order._id], "job-card": [f.order._id], challan: [ch._id], payment: [pay._id], payslip: [slip._id], "purchase-order": [po._id], "color-sheet": [design._id], "machine-label": [f.machine._id] };
  for (const [type, ids] of Object.entries(all)) for (const id of ids) for (const lang of ["en", "gu", "hi"]) isPdf(await api.raw("get", `/documents/${type}/${id}?lang=${lang}`));
  isPdf(await api.raw("get", "/documents/machine-labels"));
});

it("runs every report and exports it to PDF, Excel and CSV", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz);
  await api.post("/production", f.entry({ rejects: 3, downtimeMinutes: 30, downtimeReasonId: biz.lib.downtime[0]._id }));
  await api.post("/quality", { day, orderId: f.order._id, itemId: f.item, passed: 90, rejected: 5, defects: [{ defectId: biz.lib.defect[0]._id, qty: 5 }] });
  await api.post(`/machines/${f.machine._id}/status`, { status: "running" }, 200);
  await api.post(`/invoices/${(await api.post("/invoices", { partyId: f.customer._id, day, lines: [{ description: "x", qty: 1, rate: 50000, taxRate: 5 }] }))._id}/post`, {}, 200);
  await api.post("/expenses", { day, categoryId: biz.lib.expense_category[0]._id, amount: 1000, accountId: biz.cash });
  await api.post("/expenses", { day, categoryId: biz.lib.expense_category[0]._id, amount: 1000, partyId: f.customer._id });
  const list = await api.get("/reports");
  expect(list.map((r) => r.key).sort()).toEqual(Object.keys(REPORTS).sort());
  for (const { key } of list) {
    const r = await api.get(`/reports/${key}?from=${addDays(day, -30)}&to=${day}`);
    if (key !== "loans") expect(r.rows.length, key).toBeGreaterThan(0);
    isPdf(await api.raw("get", `/reports/${key}/export?format=pdf`));
    const x = await api.raw("get", `/reports/${key}/export?format=xlsx`), book = new ExcelJS.Workbook();
    await book.xlsx.load(x.body);
    expect(book.worksheets[0].rowCount, key).toBeGreaterThan(1);
    expect((await api.raw("get", `/reports/${key}/export?format=csv`)).status).toBe(200);
  }
  const eff = (await api.get("/reports/efficiency")).rows[0]; // 5 runs x 20,000 stitches in 690 minutes at 750 RPM
  expect(eff.efficiency).toBeCloseTo((100000 / (690 * 750)) * 100, 3);
});

it("exports designs in every format, and imports DST and EXP", async () => {
  const biz = await newBusiness(), { api } = biz, d = await api.post("/designs", { name: "Square", doc: square() });
  for (const format of [...Object.keys(FORMATS), "svg", "json"]) { const r = await api.raw("post", `/designs/${d._id}/export`, { format }); expect(r.status, format).toBe(200); expect(r.body.length).toBeGreaterThan(200); }
  expect(await api.get(`/designs/${d._id}/files`)).toHaveLength(Object.keys(FORMATS).length + 2);
  for (const format of ["dst", "exp"]) {
    const bytes = (await api.raw("post", `/designs/${d._id}/export`, { format })).body;
    const back = await api.post("/designs/import", { file: bytes, name: `copy.${format}` });
    expect(back.stats.stitches).toBe(d.stats.stitches);
    expect(back.imported).toBe(format);
  }
  const { doc, revision } = await api.get(`/designs/${d._id}/doc`);
  doc.objects[0].matrix[4] = 90; // moved out of the frame
  const saved = await api.put(`/designs/${d._id}/doc`, { doc, revision });
  expect(saved.warnings.some((w) => w.code === "OUT_OF_FRAME")).toBe(true);
  await api.post(`/designs/${d._id}/export`, { format: "dst" }, 422);
  expect((await api.put(`/designs/${d._id}/doc`, { doc, revision }, 409)).body.code).toBe("STALE");
  await api.post(`/designs/${d._id}/versions`, { note: "Moved" });
  await api.post(`/designs/${d._id}/versions/1/restore`, {}, 200);
  expect((await api.get(`/designs/${d._id}/doc`)).doc.objects[0].matrix[4]).toBe(0);
  await api.post(`/designs/${d._id}/decide`, { decision: "approve" }, 200);
  expect((await api.put(`/designs/${d._id}/doc`, { doc, revision: 2 }, 409)).body.code).toBe("DESIGN_LOCKED");
  expect((await api.post(`/designs/${d._id}/versions`, {})).status).toBe("draft");
});

it("imports a sheet with a preview and an error report", async () => {
  const biz = await newBusiness(), { api } = biz, csv = "Name,Code,Phone,Credit limit,GSTIN\nAarti Fashion,AF1,9898989898,50000,\nBad one,AF1,1,abc,123\n,X9,,,\n";
  const up = (name = "p.csv") => ({ file: Buffer.from(csv), name });
  const p = await api.post("/system/import/parties/preview", up(), 200);
  expect(p).toMatchObject({ total: 3, valid: 1, invalid: 2 });
  expect(p.errors[0].errors.map((e) => e.field)).toEqual(expect.arrayContaining(["gstin", "creditLimit", "code"]));
  expect((await api.get("/parties")).total).toBe(0);
  expect((await api.post("/system/import/parties", up(), 200)).created).toBe(1);
  expect((await api.get("/parties")).items[0]).toMatchObject({ name: "Aarti Fashion", creditLimit: 5000000 });
  // What we export can be imported again
  const out = (await api.raw("get", "/library/export?type=thread&format=xlsx")).body, other = await newBusiness("Second");
  const again = await other.api.post("/system/import/library:thread/preview", { file: out, name: "t.xlsx" }, 200);
  expect(again.total).toBe(biz.lib.thread.length);
  for (const t of await api.get("/system/import/types")) expect((await api.raw("get", `/system/import/${t.key}/template`)).status, t.key).toBe(200);
});

it("backs up and restores a whole business", async () => {
  const biz = await newBusiness("Backup Co"), { api } = biz, f = await factory(biz);
  await api.post("/production", f.entry());
  const design = await api.post("/designs", { name: "Kept", doc: square() });
  const file = (await api.raw("get", "/system/backup")).body;
  await api.patch(`/parties/${f.customer._id}`, { name: "Changed later" });
  await api.post("/parties", { name: "Added later" });
  const body = { file, name: "b.json.gz" };
  expect((await api.post("/system/backup/preview", body, 200)).rows.find((r) => r.name === "Party")).toMatchObject({ inFile: 1, now: 2 });
  await api.post("/system/backup/restore", { ...body, fields: { confirm: "wrong" } }, 400);
  await api.post("/system/backup/restore", { ...body, fields: { confirm: "Backup Co" } }, 200);
  expect((await api.get("/parties")).items.map((p) => p.name)).toEqual(["Shree Textiles"]);
  expect((await api.get("/production")).total).toBe(1);
  expect((await api.get(`/designs/${design._id}/doc`)).doc.objects).toHaveLength(1);
  expect((await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`)).direct).toBe(40000);
  await api.post("/production", f.entry({ pieces: 10 })); // numbering continues
  await api.post("/system/backup/restore", { file: Buffer.from("{}"), name: "b.json", fields: { confirm: "Backup Co" } }, 400);
  await (await staff(biz, "manager")).api.get("/system/backup", 403);
});

it("accepts machine data only with a key, and keeps it apart from production", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), at = new Date().toISOString();
  const { key, _id } = await api.post("/api-keys", { name: "Gateway", applyStatus: true });
  const send = (events, k = key) => as(null).raw("post", "/ingest/v1/events", { events }, undefined, { "X-Api-Key": k });
  const events = [{ eventId: "1", machine: f.machine.code, type: "status", status: "running", at }, { eventId: "2", machine: f.machine.code, type: "count", stitches: 5000, at }, { eventId: "3", machine: "NOPE", type: "count", stitches: 1, at }];
  expect((await send(events, "emb_bad")).status).toBe(401);
  expect((await send(events)).body.data).toMatchObject({ accepted: 2, duplicates: 0, rejected: [{ eventId: "3" }] });
  expect((await send(events)).body.data).toMatchObject({ accepted: 0, duplicates: 2 });
  expect(await api.get(`/machines/${f.machine._id}`)).toMatchObject({ status: "running", totalStitches: 0 });
  expect((await api.get("/production")).total).toBe(0);
  await api.del(`/api-keys/${_id}`);
  expect((await send(events)).status).toBe(401);
});

it("raises time-based alerts once, to people who may see them", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), acc = await staff(biz, "accountant"), op = await staff(biz, "operator");
  const { Machine } = await import("../src/modules/machine/machine.model.js"), { ProductionOrder } = await import("../src/modules/order/order.model.js");
  await Machine.updateOne({ businessId: biz.businessId, _id: f.machine._id }, { statusSince: new Date(Date.now() - 2 * 3600000) });
  await ProductionOrder.updateOne({ businessId: biz.businessId, _id: f.order._id }, { dueDay: addDays(day, -2) });
  await api.post("/maintenance", { machineId: f.machine._id, type: "preventive", title: "Oil", dueDay: day });
  const inv = await api.post("/invoices", { partyId: f.customer._id, day: addDays(day, -5), dueDay: addDays(day, -1), lines: [{ description: "x", qty: 1, rate: 5000 }] });
  await api.post(`/invoices/${inv._id}/post`, {}, 200);
  const ctx = await systemContext(biz.businessId);
  await checkBusiness(ctx); await checkBusiness(ctx);
  const types = async (who) => (await who.get("/notifications")).items.map((n) => n.type).sort();
  expect(await types(api)).toEqual(expect.arrayContaining(["long_idle", "maintenance_due", "order_delay", "payment_due"]));
  expect((await types(api)).filter((t) => t === "order_delay")).toHaveLength(1);
  expect(await types(acc.api)).toContain("payment_due");
  expect(await types(op.api)).not.toContain("payment_due");
  await api.put("/notifications/preferences", { muted: ["breakdown"] });
  await api.post(`/machines/${f.machine._id}/status`, { status: "breakdown", note: "Motor" }, 200);
  expect(await types(api)).not.toContain("breakdown");
  expect((await api.get("/maintenance?status=open")).items[0].type).toBe("breakdown");
});

it("plans machines, warns about conflicts and estimates delivery", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), start = new Date(Date.now() + 3600000).toISOString(), job = { orderId: f.order._id, itemId: f.item, machineId: f.machine._id, qty: 100, plannedStart: start };
  await api.post("/planning", job);
  const clash = await api.post("/planning", job, 409);
  expect(clash.body.details.conflicts[0].code).toBe("OVERLAP");
  await api.post("/planning", { ...job, force: true });
  const e = await api.get(`/planning/estimate/${f.order._id}`);
  expect(e.isEstimate).toBe(true);
  expect(new Date(e.finish) > new Date()).toBe(true);
  expect((await api.get("/planning/bottlenecks")).machines[0].jobs).toBe(2);
});

it("records status history, downtime and maintenance with parts", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), id = f.machine._id;
  await api.post(`/machines/${id}/status`, { status: "idle" }, 400); // needs a reason
  await api.post(`/machines/${id}/status`, { status: "running" }, 200);
  await api.post(`/machines/${id}/faults`, { head: 21 }, 400);
  await api.post(`/machines/${id}/faults`, { head: 3, note: "Needle bar" }, 201).catch(() => api.post(`/machines/${id}/faults`, { head: 4 }, 200));
  const m = await api.post("/maintenance", { machineId: id, type: "preventive", title: "Oil", basis: "stitches", every: 1000000, repeats: true });
  await api.post(`/maintenance/${m._id}/complete`, { doneDay: day, cost: 5000, accountId: biz.cash, parts: [{ itemId: f.thread._id, warehouseId: biz.store, qty: 1 }] }, 200);
  expect((await api.get("/maintenance?status=scheduled")).total).toBe(1);
  expect((await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`)).direct).toBe(15000);
  const d = await api.get(`/machines/${id}/detail`);
  expect(d.history.map((h) => h.status)).toEqual(["running", "idle"]);
  expect((await api.get("/machines/floor"))[0]).toMatchObject({ status: "running" });
});

