import request from "supertest";
import { expect, it } from "vitest";
import { ACTIONS, MODULES } from "../src/config/permissions.js";
import { Party } from "../src/modules/party/party.model.js";
import { PASSWORD, app, as, factory, mongoose, newBusiness, square, staff, today, useDatabase } from "./setup/app.js";

useDatabase();
const day = today();

it("never shows or changes another business's records", async () => {
  const a = await newBusiness("Alpha"), b = await newBusiness("Beta"), f = await factory(a);
  const design = await a.api.post("/designs", { name: "Secret", doc: square() });
  await a.api.post("/production", f.entry());
  const inv = await a.api.post("/invoices", { partyId: f.customer._id, day, lines: [{ description: "x", qty: 1, rate: 5000 }] });
  const urls = { parties: f.customer._id, machines: f.machine._id, orders: f.order._id, "hr/employees": f.operator._id, "inventory/items": f.thread._id, designs: design._id, invoices: inv._id };
  for (const [path, id] of Object.entries(urls)) {
    await b.api.get(`/${path}/${id}`, 404);
    if (path !== "library") expect((await b.api.get(`/${path}`)).items, path).toHaveLength(0);
  }
  await b.api.patch(`/parties/${f.customer._id}`, { name: "Hacked" }, 404);
  await b.api.del(`/machines/${f.machine._id}`, 404);
  await b.api.get(`/designs/${design._id}/doc`, 404);
  await b.api.get(`/documents/invoice/${inv._id}`, 404);
  await b.api.get(`/machines/${f.machine._id}/detail`, 404);
  // Linking to another business's record is refused too
  await b.api.post("/invoices", { partyId: f.customer._id, day, lines: [{ description: "x", qty: 1, rate: 1 }] }, 400);
  await b.api.post("/orders", { partyId: f.customer._id, day, type: "direct", items: [{ qty: 1, billing: { method: "per_piece", rate: 1 } }] }, 400);
  await b.api.post("/quality", { day, orderId: f.order._id, itemId: f.item, passed: 1 }, 400);
  expect(await b.api.get("/system/search?q=Shree")).toHaveLength(0);
  expect((await b.api.get("/dashboard")).production.today.pieces).toBe(0);
  expect((await b.api.get("/reports/production")).rows).toHaveLength(0);
  expect((await b.api.get("/system/audit")).items.every((x) => x.label !== "Shree Textiles")).toBe(true);
  expect((await a.api.get(`/parties/${f.customer._id}`)).name).toBe("Shree Textiles");
});

it("stops any query that forgets the business", async () => {
  await expect(Party.find({}).lean()).rejects.toThrow("Tenant guard");
  await expect(Party.updateMany({}, { name: "x" })).rejects.toThrow("Tenant guard");
  await expect(Party.aggregate([{ $group: { _id: null } }])).rejects.toThrow("Tenant guard");
  await expect(Party.findOne({ businessId: { $ne: null } })).rejects.toThrow("Tenant guard");
});

it("limits each role in the API", async () => {
  const biz = await newBusiness(), f = await factory(biz);
  await biz.api.post("/production", f.entry());
  const op = await staff(biz, "operator", { employeeId: f.operator._id }), acc = await staff(biz, "accountant"), des = await staff(biz, "designer"), store = await staff(biz, "inventory_manager");
  for (const u of ["/invoices", "/accounts/day-book", "/parties", "/hr/salaries", "/system/audit", "/staff", "/costing", "/designs", "/reports", "/system/backup"]) await op.api.get(u, 403);
  await op.api.post("/machines", { name: "x" }, 403);
  await des.api.post("/production", f.entry(), 403);
  await des.api.get("/payments", 403);
  await store.api.get("/invoices", 403);
  await acc.api.get("/invoices");
  await acc.api.post("/machines", { name: "x" }, 403);
  // An operator sees no prices, and only their own entries under their own name
  const seen = await op.api.post("/production", f.entry({ operatorId: (await biz.api.post("/hr/employees", { name: "Other" }))._id, pieces: 10 }));
  expect(seen.operatorId).toBe(f.operator._id);
  for (const k of ["totalCost", "wageCost", "earned", "materialCost"]) expect(seen).not.toHaveProperty(k);
  expect((await op.api.get("/dashboard")).money).toBeUndefined();
  const pm = await staff(biz, "production_manager"), order = await pm.api.get(`/orders/${f.order._id}`);
  expect(order).not.toHaveProperty("total");
  expect(order.items[0]).not.toHaveProperty("billing");
  expect((await pm.api.get("/hr/employees")).items[0]).not.toHaveProperty("wageRate");
});

it("lets the owner edit the matrix, and enforces it at once", async () => {
  const biz = await newBusiness(), des = await staff(biz, "designer");
  await des.api.get("/parties", 403);
  const { roles } = await biz.api.get("/business/permissions"), mine = roles.find((r) => r.role === "designer").permissions;
  await biz.api.put("/business/permissions", { role: "designer", permissions: { ...mine, parties: ["view", "create"] } });
  await des.api.post("/parties", { name: "New" });
  await des.api.put("/business/permissions", { role: "designer", permissions: Object.fromEntries(MODULES.map((m) => [m, ACTIONS])) }, 403);
  await biz.api.del("/business/permissions/designer");
  await des.api.get("/parties", 403);
});

it("keeps branch staff inside their branch", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), two = await api.post("/business/branches", { name: "Unit 2" });
  const mk = (branchId) => api.post("/orders", { partyId: f.customer._id, day, type: "direct", branchId, items: [{ qty: 1, billing: { method: "per_piece", rate: 100 } }] });
  const main = (await api.get("/business/profile")).branches.find((b) => b.name === "Main")._id, [o1, o2] = [await mk(main), await mk(two._id)];
  const man = await staff(biz, "manager", { branchIds: [two._id] });
  await man.api.get(`/orders/${o2._id}`);
  await man.api.get(`/orders/${o1._id}`, 404);
  await man.api.get(`/reports/orders?branchId=${main}`, 403);
});

it("forces staff to set their own password first", async () => {
  const biz = await newBusiness(), number = "9812345678";
  await biz.api.post("/staff", { name: "Suresh", phone: number, password: PASSWORD, role: "operator" });
  await biz.api.post("/staff", { name: "Boss", phone: "9812345679", password: PASSWORD, role: "owner" }, 400);
  const login = await request(app).post("/api/v1/auth/login").send({ email: number, password: PASSWORD });
  expect(login.status).toBe(200);
  const me = as(login.body.data.accessToken), blocked = await me.get("/dashboard", 403);
  expect(blocked.body.code).toBe("PASSWORD_CHANGE_REQUIRED");
  const res = await me.post("/auth/change-password", { currentPassword: PASSWORD, newPassword: "MyOwn123x" }, 200);
  await as(res.accessToken).get("/dashboard");
});

it("signs up a business and its owner, never a chosen role", async () => {
  const body = { name: "New Owner", email: "new@example.com", phone: "9811111111", password: PASSWORD, businessName: "Fresh Embroidery", role: "super_admin" };
  await request(app).post("/api/v1/auth/register").send(body).expect(201);
  const user = await mongoose.model("User").findOne({ email: body.email }).lean();
  expect(user.role).toBe("owner");
  expect((await mongoose.model("Business").findById(user.businessId).lean()).name).toBe("Fresh Embroidery");
  await request(app).post("/api/v1/auth/login").send({ email: body.email, password: PASSWORD }).expect(403); // email not verified
});

it("keeps the super admin away from business data", async () => {
  const biz = await newBusiness();
  const { signAccessToken } = await import("../src/modules/auth/token.service.js");
  const admin = await mongoose.model("User").create({ name: "Admin", email: "root@example.com", phone: "9822222222", password: PASSWORD, role: "super_admin", isEmailVerified: true }), api = as(signAccessToken(admin));
  await api.get("/orders", 403);
  await api.get("/admin/businesses");
  await biz.api.get("/admin/businesses", 403);
  await api.patch(`/admin/businesses/${biz.businessId}/status`, { isActive: false });
  await biz.api.get("/dashboard", 403);
});

it("rejects bad input, injected operators and wrong files", async () => {
  const biz = await newBusiness(), { api } = biz;
  await api.post("/parties", { name: { $gt: "" } }, 400);
  await api.get("/parties?q[$ne]=x"); // ignored, not an operator
  await api.get("/parties/not-an-id", 400);
  await api.post("/parties", { name: "x", gstin: "123" }, 400);
  await request(app).post("/api/v1/auth/login").send({ email: { $gt: "" }, password: { $gt: "" } }).expect(400);
  await api.post("/files", { file: Buffer.from("<svg onload=alert(1)>"), name: "x.png", fields: { module: "quality" } }, 400);
  await api.post("/designs/import", { file: Buffer.from("hello"), name: "x.dst" }, 422);
  await api.post("/designs/import", { file: Buffer.from("hello"), name: "x.emb" }, 400);
  await as(null).get("/orders", 401);
  await as("bad").get("/orders", 401);
});

it("writes who changed what, before and after", async () => {
  const biz = await newBusiness(), p = await biz.api.post("/parties", { name: "Old name" });
  await biz.api.patch(`/parties/${p._id}`, { name: "New name" });
  const [log] = (await biz.api.get(`/system/timeline/${p._id}`)).items;
  expect(log).toMatchObject({ userName: "Owner", action: "update", entity: "Party", before: { name: "Old name" }, after: { name: "New name" } });
});
