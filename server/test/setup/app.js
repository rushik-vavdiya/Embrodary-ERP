import request from "supertest";
import { afterAll, beforeAll, inject } from "vitest";
import mongoose from "mongoose";

// Set before the app is loaded, so env.js never needs a real .env
process.env.MONGODB_URI = inject("mongo");
const { default: app } = await import("../../src/app.js");
const { connectDatabase } = await import("../../src/config/database.js");
const { User } = await import("../../src/modules/user/user.model.js");
const { createBusiness } = await import("../../src/modules/business/business.service.js");
const { signAccessToken } = await import("../../src/modules/auth/token.service.js");
const { dayKey, addDays } = await import("../../../shared/format.js");

export const useDatabase = () => {
  beforeAll(() => connectDatabase(process.env.MONGODB_URI, `test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`));
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
};
export const PASSWORD = "Test1234!x";
export const today = () => dayKey(new Date(), "Asia/Kolkata");
export { addDays, app, mongoose, User };

let phone = 9000000000 + Math.floor(Math.random() * 9e8);
// A signed-in caller. Failing calls print the server's answer, so a red test explains itself.
export const as = (token, lang = "en") => {
  const call = async (method, url, body, expected, headers = {}) => {
    let r = request(app)[method](`/api/v1${url}`).set("Accept-Language", lang).set(headers);
    if (token) r = r.set("Authorization", `Bearer ${token}`);
    if (body?.file) { r = r.attach("file", body.file, body.name); for (const [k, v] of Object.entries(body.fields || {})) r = r.field(k, v); } else if (body !== undefined) r = r.send(body);
    if (/pdf|export|backup$|documents|template|\/files\//.test(url)) r = r.buffer(true).parse((res, cb) => { const c = []; res.on("data", (d) => c.push(d)); res.on("end", () => cb(null, Buffer.concat(c))); });
    const res = await r;
    if (Buffer.isBuffer(res.body) && /json/.test(res.headers["content-type"] || "") && !/attachment/.test(res.headers["content-disposition"] || "")) res.body = JSON.parse(res.body.toString());
    if (expected && res.status !== expected) throw new Error(`${method.toUpperCase()} ${url} gave ${res.status}, expected ${expected}: ${JSON.stringify(res.body).slice(0, 700)}`);
    return expected && expected < 400 && !Buffer.isBuffer(res.body) ? res.body.data : res;
  };
  return { get: (u, s = 200) => call("get", u, undefined, s), post: (u, b = {}, s = 201, h) => call("post", u, b, s, h), put: (u, b, s = 200) => call("put", u, b, s), patch: (u, b, s = 200) => call("patch", u, b, s), del: (u, s = 200) => call("delete", u, undefined, s), raw: call };
};
export const newBusiness = async (name = "Test Embroidery", extra = {}) => {
  const { owner } = await mongoose.connection.transaction(async () => {
    const { business } = await createBusiness({ name, stateCode: "24", ...extra });
    return { owner: await new User({ name: "Owner", email: `o${++phone}@example.com`, phone: `+91${phone}`, password: PASSWORD, role: "owner", businessId: business._id, isEmailVerified: true }).save() };
  });
  const api = as(signAccessToken(owner));
  const [accounts, stores, shifts, lib] = [await api.get("/accounts"), await api.get("/inventory/warehouses"), await api.get("/hr/shifts"), await api.get("/library/pick")];
  return { owner, api, businessId: owner.businessId, bank: accounts.items.find((a) => a.type === "bank")._id, cash: accounts.items.find((a) => a.type === "cash")._id, store: stores.items[0]._id, day: shifts.items.find((s) => s.name === "Day")._id, night: shifts.items.find((s) => s.name === "Night")._id, lib };
};
export const staff = async (biz, role, extra = {}) => {
  const user = await new User({ name: role, phone: `+91${++phone}`, password: PASSWORD, role, businessId: biz.businessId, ...extra }).save();
  return { user, api: as(signAccessToken(user)) };
};
export const square = (size = 30, type = "tatami") => ({ version: 1, frame: { width: 200, height: 200 }, settings: {}, objects: [{ id: "a", name: "Square", matrix: [1, 0, 0, 1, 0, 0], subpaths: [{ closed: true, nodes: [{ x: -size / 2, y: -size / 2 }, { x: size / 2, y: -size / 2 }, { x: size / 2, y: size / 2 }, { x: -size / 2, y: size / 2 }] }], stitch: { type, density: 0.4, length: 4 }, color: { hex: "#c8102e", name: "Red", code: "1147" } }] });
// The usual starting point: a customer, a 20-head machine, an operator, thread in stock and one order
export const factory = async (biz, { qty = 200, stitches = 20000, rate = 250, taxRate = 0, type = "own_fabric", stateCode = "24" } = {}) => {
  const { api } = biz, day = today();
  const customer = await api.post("/parties", { name: "Shree Textiles", kinds: ["customer"], stateCode });
  const machine = await api.post("/machines", { name: "Tajima 20 head", heads: 20, needles: 9, maxRpm: 1000, safeRpm: 750 });
  const operator = await api.post("/hr/employees", { name: "Ramesh", wageType: "daily", wageRate: 60000 });
  const thread = await api.post("/inventory/items", { name: "Red thread", category: "thread", unit: "cone", minStock: 5 });
  await api.post("/inventory/movements", { type: "opening", itemId: thread._id, warehouseId: biz.store, qty: 50, rate: 10000, day });
  const order = await api.post("/orders", { partyId: customer._id, day, dueDay: addDays(day, 10), type, items: [{ description: "Saree border", qty, stitchesPerPiece: stitches, billing: { method: "per_1000_stitches", rate }, taxRate }] });
  const entry = (over = {}) => ({ day, shiftId: biz.day, orderId: order._id, itemId: order.items[0]._id, machineId: machine._id, operatorId: operator._id, pieces: 100, rejects: 0, materials: [{ itemId: thread._id, warehouseId: biz.store, qty: 4 }], ...over });
  return { customer, machine, operator, thread, order, item: order.items[0]._id, entry, day };
};
