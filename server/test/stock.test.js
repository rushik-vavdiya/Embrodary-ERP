import { expect, it } from "vitest";
import { factory, newBusiness, today, useDatabase } from "./setup/app.js";

useDatabase();
const stockOf = async (api, id) => { const i = await api.get(`/inventory/items?q=Red`); const x = i.items.find((y) => y._id === id); return [x.qty, x.value]; };
const materials = async (api) => (await api.get(`/accounts/profit-and-loss?from=${today()}&to=${today()}`)).direct;

it("deducts stock once, and an edit or cancel puts it back exactly", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz);
  expect(await stockOf(api, f.thread._id)).toEqual([50, 500000]);
  const rec = await api.post("/production", f.entry());
  expect(await stockOf(api, f.thread._id)).toEqual([46, 460000]);
  expect(await materials(api)).toBe(40000);
  await api.put(`/production/${rec._id}`, f.entry({ pieces: 80, materials: [{ itemId: f.thread._id, warehouseId: biz.store, qty: 10 }] }));
  expect(await stockOf(api, f.thread._id)).toEqual([40, 400000]);
  expect(await materials(api)).toBe(100000);
  expect((await api.get(`/orders/${f.order._id}`)).items[0].producedQty).toBe(80);
  await api.post(`/production/${rec._id}/cancel`, { reason: "Entered twice" }, 200);
  expect(await stockOf(api, f.thread._id)).toEqual([50, 500000]);
  expect(await materials(api)).toBe(0);
  const order = await api.get(`/orders/${f.order._id}`), machine = await api.get(`/machines/${f.machine._id}`);
  expect(order.items[0]).toMatchObject({ producedQty: 0, machineStitches: 0 });
  expect(machine).toMatchObject({ totalStitches: 0, runMinutes: 0 });
  await api.post(`/production/${rec._id}/cancel`, { reason: "Again please" }, 409);
});

it("saves nothing at all when one part of an entry fails", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz);
  const res = await api.post("/production", f.entry({ materials: [{ itemId: f.thread._id, warehouseId: biz.store, qty: 51 }] }), 409);
  expect(res.body.code).toBe("NO_STOCK");
  expect((await api.get("/production")).total).toBe(0);
  expect((await api.get(`/orders/${f.order._id}`)).items[0].producedQty).toBe(0);
  expect((await api.get(`/machines/${f.machine._id}`)).totalStitches).toBe(0);
  expect(await stockOf(api, f.thread._id)).toEqual([50, 500000]);
});

it("does not repeat a double submit, and survives parallel entries", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), key = { "Idempotency-Key": "same-click-0001" };
  const [a, b] = [await api.post("/production", f.entry({ pieces: 20 }), 201, key), await api.post("/production", f.entry({ pieces: 20 }), 201, key)];
  expect(b._id).toBe(a._id);
  expect((await stockOf(api, f.thread._id))[0]).toBe(46);
  const all = await Promise.all(Array.from({ length: 6 }, () => api.raw("post", "/production", f.entry({ pieces: 10, materials: [{ itemId: f.thread._id, warehouseId: biz.store, qty: 1 }] }))));
  const ok = all.filter((r) => r.status === 201).length;
  expect(all.every((r) => [201, 409].includes(r.status))).toBe(true);
  expect(ok).toBeGreaterThan(0);
  expect((await stockOf(api, f.thread._id))[0]).toBe(46 - ok);
  expect((await api.get(`/orders/${f.order._id}`)).items[0].producedQty).toBe(20 + ok * 10);
});

it("refuses over-production", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz);
  const res = await api.post("/production", f.entry({ pieces: 211 }), 409);
  expect(res.body.code).toBe("OVER_PRODUCTION");
  await api.post("/production", f.entry({ pieces: 210 }));
});

it("values stock by weighted average through purchase, issue, return and transfer", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), day = today(), id = f.thread._id;
  const supplier = await api.post("/parties", { name: "Thread House", kinds: ["supplier"], stateCode: "27" });
  const po = await api.post("/purchases", { supplierId: supplier._id, day, warehouseId: biz.store, lines: [{ itemId: id, qty: 50, rate: 20000, taxRate: 12 }] });
  await api.post(`/purchases/${po._id}/receive`, { day, lines: [{ itemId: id, qty: 51, rate: 20000 }] }, 409);
  const done = await api.post(`/purchases/${po._id}/receive`, { day, supplierRef: "TH-77", lines: [{ itemId: id, qty: 50, rate: 20000 }] }, 200);
  expect(done.status).toBe("received");
  expect(await stockOf(api, id)).toEqual([100, 1500000]); // average Rs 150
  const bills = await api.get("/invoices?kind=purchase");
  expect(bills.items[0]).toMatchObject({ taxable: 1000000, igst: 120000, total: 1120000, balance: 1120000 }); // another state: IGST
  const move = (b, s = 201) => api.post("/inventory/movements", { itemId: id, warehouseId: biz.store, day, ...b }, s);
  await move({ type: "issue", qty: 10, orderId: f.order._id });
  expect(await stockOf(api, id)).toEqual([90, 1350000]);
  await move({ type: "return", qty: 11, orderId: f.order._id }, 409);
  await move({ type: "return", qty: 4, orderId: f.order._id });
  expect(await stockOf(api, id)).toEqual([94, 1410000]);
  const second = await api.post("/inventory/warehouses", { name: "Unit 2" });
  await move({ type: "transfer", qty: 30, toWarehouseId: second._id });
  expect(await stockOf(api, id)).toEqual([94, 1410000]);
  expect((await api.get(`/inventory/items/${id}/levels`)).map((l) => l.qty).sort()).toEqual([30, 64]);
  await move({ type: "adjustment", qty: -4 }, 400); // needs a reason
  await move({ type: "adjustment", qty: -4, reason: "Damaged by water" });
  expect(await stockOf(api, id)).toEqual([90, 1350000]);
  const pl = await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`);
  expect(pl.direct).toBe(6 * 15000 + 4 * 15000);
});

it("warns when stock is low", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz);
  await api.post("/production", f.entry({ materials: [{ itemId: f.thread._id, warehouseId: biz.store, qty: 46 }] }));
  const list = await api.get("/notifications");
  expect(list.items.find((n) => n.type === "low_stock").message).toBe("Red thread is low: 4 cone left");
  expect((await api.get("/inventory/items?low=true")).items).toHaveLength(1);
});
