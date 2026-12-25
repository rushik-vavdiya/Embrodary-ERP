// Fills the database with a clearly labelled demo business, or removes it again.
//   npm run seed             add the demo business
//   npm run seed -- --remove delete the demo business and everything in it
// The records are made through the API, so they follow the same rules as typed data.
process.env.MAIL_LOG_ONLY = "true";
process.env.RUN_JOBS = "false";
const { default: mongoose } = await import("mongoose");
const { default: app } = await import("../src/app.js");
const { env } = await import("../src/config/env.js");
const { connectDatabase } = await import("../src/config/database.js");
const { User } = await import("../src/modules/user/user.model.js");
const { Business } = await import("../src/modules/business/business.model.js");
const { createBusiness } = await import("../src/modules/business/business.service.js");
const { signAccessToken } = await import("../src/modules/auth/token.service.js");
const { addDays, dayKey } = await import("../../shared/format.js");
const { DEMO_BUSINESS, DEMO_PASSWORD, DEMO_USERS } = await import("./demo.config.js");

const remove = async (owner) => {
  const { businessId } = owner, userIds = (await User.collection.find({ businessId }).toArray()).map((u) => u._id);
  // Native driver calls, so records that the app never deletes (ledger, activity log) go too
  for (const model of Object.values(mongoose.models)) {
    if (model.schema.path("businessId")) await model.collection.deleteMany({ businessId });
    else if (model.schema.path("userId")) await model.collection.deleteMany({ userId: { $in: userIds } });
  }
  await User.collection.deleteMany({ _id: { $in: userIds } });
  await Business.collection.deleteOne({ _id: businessId });
};

// A rounded or polygon shape as a design document
const shape = (type, color, points) => ({ id: "s1", name: "Shape", matrix: [1, 0, 0, 1, 0, 0], color, stitch: { type, density: 0.4, length: 3.5 }, subpaths: [{ closed: true, nodes: points }] });
const ring = (n, r, inner = r) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, k = i % 2 ? inner : r; return { x: Math.round(Math.cos(a) * k * 100) / 100, y: Math.round(Math.sin(a) * k * 100) / 100 }; });
const RED = { hex: "#c8102e", name: "Red", code: "1147" }, GOLD = { hex: "#c2a14d", name: "Gold", code: "Z-1" }, GREEN = { hex: "#15803d", name: "Green", code: "1250" };
const doc = (...objects) => ({ version: 1, frame: { width: 200, height: 200 }, settings: {}, objects: objects.map((o, i) => ({ ...o, id: `s${i + 1}` })) });

const seed = async (api) => {
  const today = dayKey(new Date(), "Asia/Kolkata"), ago = (n) => addDays(today, -n), ahead = (n) => addDays(today, n);
  const first = (await api("get", "/accounts")).items, bank = first.find((a) => a.type === "bank")._id, cash = first.find((a) => a.type === "cash")._id;
  const store = (await api("get", "/inventory/warehouses")).items[0]._id;
  const shifts = (await api("get", "/hr/shifts")).items, dayShift = shifts.find((s) => s.name === "Day")._id, nightShift = shifts.find((s) => s.name === "Night")._id;
  const lib = await api("get", "/library/pick");
  await api("post", "/accounts/entries", { type: "capital", day: ago(30), accountId: bank, amount: 50000000, notes: "Opening capital" });

  const party = (body) => api("post", "/parties", body);
  const shree = await party({ name: "Shree Textiles (demo)", kinds: ["customer"], contact: "Kiran", phone: "+919100000001", city: "Surat", stateCode: "24", paymentTerms: 30, language: "gu" });
  const mumbai = await party({ name: "Mumbai Fashions (demo)", kinds: ["customer"], city: "Mumbai", stateCode: "27", paymentTerms: 15, language: "hi" });
  const jobber = await party({ name: "Ajay Job Work (demo)", kinds: ["subcontractor"], stateCode: "24" });
  const supplier = await party({ name: "Thread House (demo)", kinds: ["supplier"], stateCode: "24" });

  const machine = (name, heads) => api("post", "/machines", { name, heads, needles: 9, maxRpm: 1000, safeRpm: 750, price: 180000000, purchaseDay: ago(700), lifeYears: 10, powerKw: 2 });
  const m1 = await machine("Machine 1 (20 head)", 20), m2 = await machine("Machine 2 (15 head)", 15);
  const employee = (body) => api("post", "/hr/employees", body);
  const ramesh = await employee({ name: DEMO_USERS.operator.name, wageType: "daily", wageRate: 70000, joiningDay: ago(200), shiftId: dayShift, machineId: m1._id });
  const suresh = await employee({ name: "Suresh Kumar", wageType: "monthly", wageRate: 1800000, joiningDay: ago(150), shiftId: nightShift, machineId: m2._id });
  for (const [key, user] of Object.entries(DEMO_USERS)) {
    if (key === "owner") continue;
    await api("post", "/staff", { ...user, password: DEMO_PASSWORD, ...(key === "operator" ? { employeeId: ramesh._id } : {}) });
  }

  const item = (body) => api("post", "/inventory/items", body);
  const red = await item({ name: "Red rayon thread", category: "thread", unit: "cone", minStock: 10, hex: "#c8102e", supplierId: supplier._id });
  const gold = await item({ name: "Gold zari thread", category: "thread", unit: "cone", minStock: 12, hex: "#c2a14d", supplierId: supplier._id });
  const backing = await item({ name: "Cut-away backing", category: "backing", unit: "metre", minStock: 50 });
  for (const [it, qty, rate] of [[red, 60, 14000], [gold, 20, 26000], [backing, 300, 1800]]) await api("post", "/inventory/movements", { type: "opening", itemId: it._id, warehouseId: store, qty, rate, day: ago(30) });
  const po = await api("post", "/purchases", { supplierId: supplier._id, day: ago(20), warehouseId: store, lines: [{ itemId: red._id, qty: 24, rate: 14500, taxRate: 12 }] });
  await api("post", `/purchases/${po._id}/receive`, { day: ago(18), supplierRef: "TH-2041", lines: [{ itemId: red._id, qty: 24, rate: 14500 }] });

  const design = (name, ...objects) => api("post", "/designs", { name, doc: doc(...objects) });
  const flower = await design("Demo flower butta", shape("tatami", RED, ring(16, 22, 13)), shape("satin", GOLD, ring(24, 6)));
  const leaf = await design("Demo star motif", shape("tatami", GREEN, ring(12, 25, 11)));
  for (const d of [flower, leaf]) {
    const { url } = await api("post", `/designs/${d._id}/share`, { days: 7 });
    await api("post", `/public/designs/${url.split("/").pop()}`, { name: "Demo customer", decision: "approve" });
  }

  const order = (partyId, day, due, design_, qty, rate, stitches, priority = "normal") => api("post", "/orders", { partyId, day, dueDay: due, type: "own_fabric", priority, items: [{ designId: design_._id, description: design_.name, qty, stitchesPerPiece: stitches, billing: { method: "per_1000_stitches", rate }, taxRate: 5 }] });
  const done = await order(shree._id, ago(21), ago(6), flower, 200, 450, 20000);
  const running = await order(mumbai._id, ago(9), ahead(3), leaf, 400, 400, 14000, "high");
  await order(shree._id, ago(2), ahead(12), flower, 150, 480, 20000);

  const make = async (o, machine_, operator, shiftId, back, pieces, extra = {}) => api("post", "/production", { day: ago(back), shiftId, orderId: o._id, itemId: o.items[0]._id, machineId: machine_._id, operatorId: operator._id, pieces, rejects: 2, materials: [{ itemId: red._id, warehouseId: store, qty: 3 }, { itemId: gold._id, warehouseId: store, qty: 1 }], ...extra });
  await make(done, m1, ramesh, dayShift, 16, 100);
  await make(done, m1, suresh, nightShift, 15, 100);
  await api("post", "/quality", { day: ago(14), orderId: done._id, itemId: done.items[0]._id, passed: 196 });
  const challan = await api("post", "/challans", { kind: "delivery", day: ago(12), partyId: shree._id, lines: [{ orderId: done._id, itemId: done.items[0]._id, qty: 196 }] });
  const ready = await api("get", `/invoices/from-order/${done._id}`);
  const draft = await api("post", "/invoices", { partyId: shree._id, day: ago(12), lines: ready.lines, challanIds: [challan._id] });
  const invoice = await api("post", `/invoices/${draft._id}/post`, {});
  await api("post", "/payments", { direction: "in", partyId: shree._id, accountId: bank, day: ago(4), amount: Math.round(invoice.total / 2), mode: "upi", allocations: [{ invoiceId: invoice._id, amount: Math.round(invoice.total / 2) }] });

  for (const [back, pieces] of [[6, 70], [5, 85], [3, 60], [1, 75]]) await make(running, m2, suresh, dayShift, back, pieces);
  await api("post", "/planning", { orderId: running._id, itemId: running.items[0]._id, machineId: m2._id, qty: 100, plannedStart: new Date(Date.now() + 3600e3).toISOString() });
  await api("post", `/machines/${m1._id}/status`, { status: "running" });

  await api("post", "/subcontract", { partyId: jobber._id, orderId: running._id, itemId: running.items[0]._id, process: "Hand stone work", day: ago(2), qty: 50, rate: 800 });
  await api("post", "/quotations", { partyId: mumbai._id, day: ago(1), type: "own_fabric", validTill: ahead(14), items: [{ description: "Kurti neck design", qty: 300, stitchesPerPiece: 9000, billing: { method: "per_piece", rate: 1800 }, taxRate: 5 }] });
  const category = lib.expense_category?.[0]?._id;
  await api("post", "/expenses", { day: ago(10), categoryId: category, amount: 1200000, accountId: cash, notes: "Electricity (demo)" });
  for (const back of [1, 2]) await api("post", "/hr/attendance", { day: ago(back), marks: [{ employeeId: ramesh._id, status: "present" }, { employeeId: suresh._id, status: back === 2 ? "half_day" : "present" }] });
  await api("post", "/parties/rate-cards", { name: "Standard 1000 stitches (demo)", method: "per_1000_stitches", rate: 450 });
};

const run = async () => {
  if (env.NODE_ENV === "production") throw new Error("The demo data is not for a production database");
  await connectDatabase();
  const existing = await User.findOne({ email: DEMO_USERS.owner.email });
  if (process.argv.includes("--remove")) {
    if (!existing) return console.log("There is no demo business to remove.");
    const business = await Business.findById(existing.businessId);
    if (business && business.name !== DEMO_BUSINESS) throw new Error("That login does not belong to the demo business, so nothing was removed");
    await remove(existing);
    return console.log("The demo business was removed.");
  }
  if (existing) return console.log("The demo business already exists. Run: npm run seed -- --remove");

  const owner = await mongoose.connection.transaction(async () => {
    const { business } = await createBusiness({ name: DEMO_BUSINESS, stateCode: "24", city: "Surat" });
    return new User({ ...DEMO_USERS.owner, password: DEMO_PASSWORD, role: "owner", businessId: business._id, isEmailVerified: true }).save();
  }).then(() => User.findOne({ email: DEMO_USERS.owner.email }));

  const server = app.listen(0), token = signAccessToken(owner);
  const api = async (method, url, body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/v1${url}`, { method: method.toUpperCase(), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) throw new Error(`${method.toUpperCase()} ${url}: ${JSON.stringify(json).slice(0, 500)}`);
    return json.data;
  };
  try {
    await seed(api);
    console.log(`Demo business added. Sign in as ${DEMO_USERS.owner.email}; the password is in scripts/demo.config.js.`);
  } catch (error) {
    await remove(owner); // never leave a half-made demo behind
    throw error;
  } finally {
    server.closeAllConnections();
    server.close();
  }
};

try { await run(); } catch (error) { console.error("Seed failed:", error.message); process.exitCode = 1; } finally { await mongoose.disconnect(); }
process.exit(); // idle design workers and keep-alive sockets must not hold the command open
