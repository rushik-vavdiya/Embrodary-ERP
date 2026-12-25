// Creates one Owner account with its own business and about three months of sample history.
//   $env:SEED_EMAIL="you@example.com"; $env:SEED_PASSWORD="..."; npm run seed-account
// Optional: SEED_NAME, SEED_BUSINESS, SEED_PHONE. The password is never stored in the project.
// Every record goes through the API, so it follows the same rules as typed data. All names are made up.
process.env.MAIL_LOG_ONLY = "true";
process.env.RUN_JOBS = "false";
const { default: mongoose } = await import("mongoose");
const { default: app } = await import("../src/app.js");
const { connectDatabase } = await import("../src/config/database.js");
const { User } = await import("../src/modules/user/user.model.js");
const { Business } = await import("../src/modules/business/business.model.js");
const { createBusiness } = await import("../src/modules/business/business.service.js");
const { signAccessToken } = await import("../src/modules/auth/token.service.js");
const { registerSchema } = await import("../src/modules/auth/auth.validation.js");
const { PATTERNS } = await import("../../shared/stitch-engine/shapes.js");
const { addDays, dayKey } = await import("../../shared/format.js");

const env = process.env;
const account = {
  name: env.SEED_NAME || "Rushik Vavdiya", email: env.SEED_EMAIL, password: env.SEED_PASSWORD,
  phone: env.SEED_PHONE || "+919000012000", businessName: env.SEED_BUSINESS || "Rushik Embroidery Works",
};

// Repeatable "random" numbers, so every run gives the same business
let state = 7;
const rnd = () => (state = (state * 48271) % 2147483647) / 2147483647;
const between = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const pick = (list) => list[between(0, list.length - 1)];
const rupees = (v) => Math.round(v * 100);

const remove = async (businessId) => {
  const userIds = (await User.collection.find({ businessId }).toArray()).map((u) => u._id);
  for (const model of Object.values(mongoose.models)) {
    if (model.schema.path("businessId")) await model.collection.deleteMany({ businessId });
    else if (model.schema.path("userId")) await model.collection.deleteMany({ userId: { $in: userIds } });
  }
  await User.collection.deleteMany({ _id: { $in: userIds } });
  await Business.collection.deleteOne({ _id: businessId });
};

const COLORS = {
  red: { hex: "#c8102e", name: "Red", code: "1147" }, gold: { hex: "#c2a14d", name: "Gold zari", code: "Z-101" }, green: { hex: "#15803d", name: "Green", code: "1250" },
  blue: { hex: "#1d4ed8", name: "Royal blue", code: "1366" }, maroon: { hex: "#7f1d3a", name: "Maroon", code: "1182" }, pink: { hex: "#db2777", name: "Rani pink", code: "1109" },
};
const design = (name, parts, colors) => ({
  name,
  doc: {
    version: 1, frame: { width: 200, height: 200 }, settings: {},
    objects: parts.flatMap(([pattern, options, x = 0, y = 0]) => PATTERNS[pattern](options).map((p) => ({ ...p, x, y })))
      .map((p, i) => ({ id: `s${i + 1}`, name: `Shape ${i + 1}`, matrix: [1, 0, 0, 1, p.x, p.y], color: COLORS[colors[(p.slot || 0) % colors.length]], stitch: p.stitch, subpaths: p.subpaths })),
  },
});

const seed = async (api, say) => {
  const post = (url, body = {}) => api("post", url, body), get = (url) => api("get", url);
  const today = dayKey(new Date(), "Asia/Kolkata"), ago = (n) => addDays(today, -n), ahead = (n) => addDays(today, n), notAfterToday = (d) => (d > today ? today : d);
  const weekday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
  const month = (back) => { const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - back); return d.toISOString().slice(0, 7); };
  const historyStart = `${month(2)}-01`;

  say("Accounts, parties and machines");
  const accounts = (await get("/accounts")).items, bank = accounts.find((a) => a.type === "bank")._id, cash = accounts.find((a) => a.type === "cash")._id, upi = accounts.find((a) => a.type === "upi")._id;
  const store = (await get("/inventory/warehouses")).items[0]._id;
  const shifts = (await get("/hr/shifts")).items, dayShift = shifts.find((s) => s.name === "Day")._id, nightShift = shifts.find((s) => s.name === "Night")._id;
  const lib = await get("/library/pick");
  await post("/accounts/entries", { type: "capital", day: historyStart, accountId: bank, amount: rupees(2500000), notes: "Opening capital" });
  await post("/accounts/entries", { type: "transfer", day: historyStart, accountId: bank, toAccountId: cash, amount: rupees(300000), notes: "Cash for daily expenses" });

  const party = (name, kinds, contact, city, stateCode, extra = {}) => post("/parties", { name, kinds, contact, city, stateCode, phone: `+9190000${between(20000, 99999)}`, ...extra });
  const customers = [];
  for (const [name, contact, city, stateCode, terms, language] of [
    ["Shreeji Sarees", "Bhavesh Patel", "Surat", "24", 30, "gu"], ["Radhe Krishna Textiles", "Nilesh Shah", "Surat", "24", 30, "gu"], ["Mahalaxmi Fashion House", "Rakesh Agarwal", "Surat", "24", 45, "hi"],
    ["Om Creation", "Jignesh Desai", "Ahmedabad", "24", 30, "gu"], ["Jaipur Lehenga Studio", "Pooja Sharma", "Jaipur", "08", 30, "hi"], ["Mumbai Boutique Collective", "Farhan Sheikh", "Mumbai", "27", 15, "en"],
    ["Kanha Dress Materials", "Mehul Joshi", "Surat", "24", 20, "gu"], ["Delhi Ethnic Traders", "Sanjay Gupta", "Delhi", "07", 45, "hi"],
  ]) customers.push(await party(name, ["customer"], contact, city, stateCode, { paymentTerms: terms, language }));
  const threadHouse = await party("Gujarat Thread House", ["supplier"], "Hitesh Modi", "Surat", "24", { paymentTerms: 30 });
  const zari = await party("Surat Zari Mart", ["supplier"], "Paresh Jari", "Surat", "24", { paymentTerms: 15 });
  const spares = await party("Stitchline Spares", ["supplier"], "Arvind Rana", "Ahmedabad", "24");
  const jobber = await party("Ambika Hand Work", ["job_worker", "subcontractor"], "Kailash Ben", "Surat", "24", { paymentTerms: 15 });
  await party("Vishwakarma Transport", ["transporter"], "Dinesh", "Surat", "24");

  const machines = [];
  for (const [name, heads, price, model] of [["Multi-head 24 (A)", 24, 2400000, "Flat 924"], ["Multi-head 20 (B)", 20, 1950000, "Flat 920"], ["Multi-head 20 (C)", 20, 1900000, "Flat 920"], ["Sequin 18 (D)", 18, 2100000, "Sequin 918"], ["Multi-head 15 (E)", 15, 1400000, "Flat 915"], ["Cording 12 (F)", 12, 1100000, "Cord 912"]])
    machines.push(await post("/machines", { name, heads, needles: 9, model, maxRpm: 1000, safeRpm: 750, price: rupees(price), purchaseDay: ago(between(400, 1100)), lifeYears: 10, powerKw: 2.2, location: heads >= 20 ? "Ground floor" : "First floor" }));

  say("Staff");
  const employee = (name, designation, wageType, wage, extra = {}) => post("/hr/employees", { name, designation, wageType, wageRate: rupees(wage), joiningDay: ago(between(150, 900)), shiftId: dayShift, phone: `+9190000${between(20000, 99999)}`, ...extra });
  const operators = [];
  for (const [i, name] of ["Ramesh Solanki", "Suresh Vaghela", "Mahesh Parmar", "Kamlesh Rathod", "Dinesh Makwana", "Vikram Chauhan", "Ashok Baraiya", "Manoj Yadav"].entries())
    operators.push(await employee(name, "Machine operator", i < 4 ? "monthly" : "daily", i < 4 ? between(17, 21) * 1000 : between(6, 8) * 100, { machineId: machines[i % 6]._id, shiftId: i < 6 ? dayShift : nightShift }));
  const staff = [...operators];
  staff.push(await employee("Kiran Prajapati", "Floor supervisor", "monthly", 26000));
  staff.push(await employee("Nisha Mehta", "Designer", "monthly", 30000, { costGroup: "office" }));
  staff.push(await employee("Hetal Trivedi", "Accountant", "monthly", 24000, { costGroup: "office" }));
  staff.push(await employee("Gopal Thakor", "Helper", "daily", 450));
  staff.push(await employee("Lalita Ben", "Thread cutting and packing", "daily", 400));

  say("Stock");
  const item = (name, category, unit, minStock, supplierId, extra = {}) => post("/inventory/items", { name, category, unit, minStock, supplierId, ...extra });
  const threads = {};
  for (const [key, color] of Object.entries(COLORS)) threads[key] = await item(`${color.name} ${key === "gold" ? "thread" : "rayon thread"}`, "thread", "cone", 25, key === "gold" ? zari._id : threadHouse._id, { hex: color.hex, shade: color.code });
  const backing = await item("Cut-away backing", "backing", "metre", 200, threadHouse._id);
  const bobbin = await item("Bobbin thread", "bobbin", "cone", 20, threadHouse._id);
  const needles = await item("Needles DBxK5 75/11", "needle", "packet", 15, spares._id);
  const sequins = await item("Sequins 3 mm gold", "sequin", "packet", 30, zari._id);
  const polybag = await item("Packing polybags", "packaging", "piece", 2000, spares._id);
  const hook = await item("Rotary hook", "spare_part", "piece", 6, spares._id);
  const opening = [...Object.entries(threads).map(([k, t]) => [t, k === "pink" ? 300 : 700, k === "gold" ? 260 : 145]), [backing, 22000, 18], [bobbin, 450, 90], [needles, 60, 210], [sequins, 180, 85], [polybag, 3500, 2], [hook, 4, 650]];
  for (const [it, qty, rate] of opening) await post("/inventory/movements", { type: "opening", itemId: it._id, warehouseId: store, qty, rate: rupees(rate), day: historyStart });
  for (const [i, [supplier, lines]] of [
    [threadHouse, [[threads.red, 120, 148], [threads.green, 80, 148], [backing, 3000, 18]]], [zari, [[threads.gold, 90, 265], [sequins, 60, 88]]], [threadHouse, [[threads.blue, 100, 150], [threads.maroon, 80, 150], [bobbin, 80, 92]]],
  ].entries()) {
    const day = ago(70 - i * 25);
    const po = await post("/purchases", { supplierId: supplier._id, day, warehouseId: store, lines: lines.map(([it, qty, rate]) => ({ itemId: it._id, qty, rate: rupees(rate), taxRate: 12 })) });
    await post(`/purchases/${po._id}/receive`, { day: addDays(day, 3), supplierRef: `INV-${between(1000, 9999)}`, lines: lines.map(([it, qty, rate]) => ({ itemId: it._id, qty, rate: rupees(rate) })) });
  }
  await post("/purchases", { supplierId: threadHouse._id, day: ago(2), expectedDay: ahead(4), warehouseId: store, lines: [{ itemId: threads.pink._id, qty: 80, rate: rupees(152), taxRate: 12 }] });

  say("Designs");
  const makeDesign = async (spec, approve = true) => {
    const d = await post("/designs", spec);
    if (approve) { const { url } = await post(`/designs/${d._id}/share`, { days: 7 }); await post(`/public/designs/${url.split("/").pop()}`, { name: "Customer", decision: "approve" }); }
    return d;
  };
  const catalogue = [];
  for (const [spec, repeats, label, product, colors] of [
    [design("Saree butta - flower", [["flower", { size: 46, count: 6 }]], ["red", "gold"]), 12, "Saree flower butta", "Saree body", ["red", "gold"]],
    [design("Paisley border set", [["paisley", { size: 50 }, -35, 0], ["paisley", { size: 50 }, 35, 0]], ["maroon", "gold"]), 6, "Paisley border saree", "Saree border", ["maroon", "gold"]],
    [design("Lehenga mandala", [["mandala", { size: 90, count: 12 }]], ["pink", "gold", "green"]), 3, "Lehenga mandala panel", "Lehenga", ["pink", "green"]],
    [design("Dupatta star scatter", [["star", { size: 34, count: 8 }, -40, -30], ["star", { size: 34, count: 8 }, 40, 30]], ["blue", "gold"]), 10, "Dupatta star work", "Dupatta", ["blue", "gold"]],
    [design("Kurti vine neckline", [["vine", { size: 130, count: 7 }]], ["green", "pink"]), 3, "Kurti neckline vine", "Kurti", ["green", "pink"]],
    [design("Scallop border", [["scallopBorder", { size: 140, count: 9 }]], ["gold", "red"]), 8, "Scallop border work", "Lace", ["gold", "red"]],
    [design("Festive flower and star", [["flower", { size: 60, count: 8 }], ["star", { size: 20, count: 5 }, 50, -45]], ["maroon", "gold"]), 8, "Festive dress material", "Dress material", ["maroon", "gold"]],
  ]) { const d = await makeDesign(spec); catalogue.push({ d, repeats, label, product, colors, stitches: d.stats.stitches * repeats }); }
  await makeDesign(design("New spiral motif (draft)", [["spiral", { size: 60, count: 5 }]], ["blue"]), false);
  await makeDesign(design("Lattice yoke (awaiting approval)", [["lattice", { size: 80, count: 8 }]], ["gold"]), false);

  for (const [name, method, rate] of [["Standard stitch rate", "per_1000_stitches", 4.5], ["Heavy zari work", "per_1000_stitches", 5.5], ["Simple butta per piece", "per_piece", 38]])
    await post("/parties/rate-cards", { name, method, rate: rupees(rate) });

  say("Orders, production, delivery, invoices and payments");
  const reasons = lib.downtime || [], defects = lib.defect || [];
  const ages = [84, 81, 78, 74, 71, 67, 64, 60, 57, 53, 50, 46, 43, 39, 36, 33, 29, 26, 23, 21, 19, 17, 15, 14, 12, 11, 9, 7, 5, 3, 2, 1, 0];
  const types = ["own_fabric", "job_work", "own_fabric", "wholesale", "job_work"];
  for (const [n, age] of ages.entries()) {
    const c = catalogue[n % catalogue.length], customer = customers[(n * 3) % customers.length];
    const type = types[n % types.length], qty = between(10, 17) * 100, rate = rupees(n % 4 === 1 ? 5.5 : 4.5);
    const day = ago(age), dueDay = addDays(day, between(12, 18));
    const o = await post("/orders", {
      partyId: customer._id, day, dueDay, type, priority: n % 9 === 4 ? "urgent" : n % 5 === 2 ? "high" : "normal", customerRef: `PO-${between(100, 999)}`,
      items: [{ designId: c.d._id, description: `${c.label} (${c.repeats} motifs a piece)`, productType: c.product, qty, stitchesPerPiece: c.stitches, billing: { method: "per_1000_stitches", rate }, taxRate: 5 }],
    });
    const line = o.items[0], customerFabric = type === "job_work", metresEach = 2.5;
    if (age <= 3) {
      if (age === 2) await post(`/orders/${o._id}/stage`, { stage: "digitizing" });
      if (age === 3) await post(`/orders/${o._id}/stage`, { stage: "material_prep" });
      continue;
    }
    if (age === 5) { await post(`/orders/${o._id}/stage`, { stage: "on_hold", note: "Customer to confirm the colour" }); continue; }
    if (customerFabric) await post("/challans", { kind: "fabric_in", day: addDays(day, 1), partyId: customer._id, orderId: o._id, partyRef: `CH-${between(100, 999)}`, lines: [{ orderId: o._id, itemId: line._id, description: "Grey georgette", fabric: "Georgette", qty: Math.ceil(qty * metresEach * 1.08), unit: "m" }] });

    // Produce in shift entries. Finished orders make up their rejects; recent ones are only part done.
    const finished = age >= 12;
    const rejected = finished && defects.length && n % 3 === 0 ? between(2, 6) : 0; // found at the quality check
    const target = finished ? qty + rejected : Math.round(qty * (age >= 9 ? 0.7 : 0.4));
    const runs = Math.ceil(target / 400);
    let good = 0;
    for (let r = 0; r < runs; r++) {
      const m = (n + r) % machines.length, night = r % 2 === 1, rejects = between(0, 3), stopped = rnd() < 0.25 ? between(15, 70) : 0;
      const wanted = Math.floor((target - good) / (runs - r)), pieces = wanted + rejects;
      // Work still running ends today; finished work started two days after the order
      const back = Math.floor((runs - 1 - r) / 2), workDay = finished ? notAfterToday(addDays(day, 2 + Math.floor(r / 2))) : ago(Math.min(back, age));
      const perCone = (i) => Math.max(1, Math.round((pieces * c.stitches) / (i ? 2600000 : 1300000)));
      await post("/production", {
        day: workDay, shiftId: night ? nightShift : dayShift, orderId: o._id, itemId: line._id, machineId: machines[m]._id, operatorId: operators[night ? 6 + ((r >> 1) % 2) : m]._id,
        pieces, rejects, downtimeMinutes: stopped, ...(stopped && reasons.length && { downtimeReasonId: pick(reasons)._id }), ...(customerFabric && { fabricUsed: Math.round(pieces * metresEach) }),
        materials: [...c.colors.map((k, i) => ({ itemId: threads[k]._id, warehouseId: store, qty: perCone(i) })), { itemId: backing._id, warehouseId: store, qty: Math.round(pieces * 0.4) }, { itemId: bobbin._id, warehouseId: store, qty: 1 }],
      });
      good += wanted;
    }
    if (!finished) {
      await post("/planning", { orderId: o._id, itemId: line._id, machineId: machines[n % machines.length]._id, qty: qty - good, plannedStart: new Date(Date.now() + (n % 4) * 20 * 3600e3).toISOString(), force: true });
      if (age === 11) await api("patch", `/orders/${o._id}`, { delayReason: "Zari thread arrived late from the supplier" });
      continue;
    }

    const checkDay = notAfterToday(addDays(day, 3 + Math.ceil(runs / 2)));
    await post("/quality", { day: checkDay, orderId: o._id, itemId: line._id, passed: good - rejected, rejected, ...(rejected && { defects: [{ defectId: pick(defects)._id, qty: rejected, responsibility: "operator" }] }) });
    const sentDay = notAfterToday(addDays(checkDay, 1)), passed = good - rejected;
    if (age === 12) continue; // checked and waiting for dispatch
    const challan = await post("/challans", { kind: "delivery", day: sentDay, partyId: customer._id, vehicle: `GJ05 AB ${between(1000, 9999)}`, lines: [{ orderId: o._id, itemId: line._id, qty: passed }] });
    const ready = await get(`/invoices/from-order/${o._id}`);
    const draft = await post("/invoices", { partyId: customer._id, day: sentDay, dueDay: addDays(sentDay, customer.paymentTerms || 30), lines: ready.lines, challanIds: [challan._id] });
    const invoice = await post(`/invoices/${draft._id}/post`);
    const part = age > 45 ? 1 : age > 32 ? (n % 2 ? 1 : 0.5) : age > 24 ? (n % 2 ? 0.4 : 0) : 0;
    if (part) {
      const amount = part === 1 ? invoice.total : Math.round(invoice.total * part), mode = pick(["upi", "bank", "cheque"]);
      await post("/payments", { direction: "in", partyId: customer._id, accountId: mode === "upi" ? upi : bank, day: notAfterToday(addDays(sentDay, between(8, 22))), amount, mode, allocations: [{ invoiceId: invoice._id, amount }] });
    }
    if (n % 7 === 3) {
      const sub = await post("/subcontract", { partyId: jobber._id, orderId: o._id, itemId: line._id, process: "Hand stone work", day: sentDay, qty: 100, rate: rupees(8), countsAsProduction: false });
      await post(`/subcontract/${sub._id}/receive`, { day: notAfterToday(addDays(sentDay, 3)), good: 98, rejected: 2 });
    }
  }

  say("Enquiries, expenses, loan and maintenance");
  for (const [i, [status, qty, rate, what]] of [["sent", 600, 42, "Bridal blouse work"], ["accepted", 900, 36, "Saree butta repeat"], ["rejected", 1500, 22, "School badge"], ["sent", 400, 95, "Heavy lehenga panel"], ["draft", 300, 55, "Kurti yoke"]].entries()) {
    const q = await post("/quotations", { partyId: customers[i]._id, day: ago(20 - i * 4), type: "own_fabric", validTill: ahead(10 + i), items: [{ description: what, qty, stitchesPerPiece: 9000, billing: { method: "per_piece", rate: rupees(rate) }, taxRate: 5 }] });
    if (status !== "draft") await post(`/quotations/${q._id}/status`, { status: "sent" });
    if (status === "accepted" || status === "rejected") await post(`/quotations/${q._id}/status`, { status, ...(status === "rejected" && { reason: "Rate too high" }) });
  }
  const category = (word) => lib.expense_category?.find((c) => c.name.toLowerCase().includes(word))?._id || lib.expense_category?.[0]?._id;
  for (const back of [2, 1, 0]) {
    for (const [dayNo, word, amount, note, from] of [["05", "rent", 65000, "Unit rent", bank], ["10", "electric", between(38, 47) * 1000, "Electricity bill", bank], ["15", "maint", between(6, 12) * 1000, "Machine servicing", cash], ["20", "transport", between(3, 7) * 1000, "Parcel and tempo charges", cash]]) {
      const day = `${month(back)}-${dayNo}`;
      if (day <= today) await post("/expenses", { day, categoryId: category(word), amount: rupees(amount), accountId: from, notes: note });
    }
  }
  const loan = await post("/loans", { name: "Machine loan (24 head)", lender: "Surat Co-operative Bank", principal: rupees(1500000), annualRate: 11.5, months: 48, startDay: `${month(2)}-02`, accountId: bank });
  for (const back of [1, 0]) if (`${month(back)}-02` <= today) await post(`/loans/${loan._id}/pay`, { day: `${month(back)}-02`, accountId: bank });
  for (const [i, m] of machines.entries()) {
    const job = await post("/maintenance", { machineId: m._id, type: "preventive", title: "Oiling and tension check", basis: "date", every: 30, dueDay: i < 2 ? ago(2) : ahead(i * 5), repeats: true });
    if (i >= 4) await post(`/maintenance/${job._id}/complete`, { doneDay: ago(6), minutes: 45, cost: rupees(800), accountId: cash, solution: "Oiled, tension set, test run done", doneBy: "Kiran" });
  }
  await post(`/machines/${machines[3]._id}/faults`, { head: 7, note: "Thread breaks often" });
  for (const [i, status] of ["running", "running", "running", "setup", "idle", "thread_change"].entries()) if (status !== "idle") await post(`/machines/${machines[i]._id}/status`, { status });

  say("Attendance and salaries");
  await post("/hr/holidays", { name: "Diwali", day: "2026-11-08" });
  await post("/hr/advances", { employeeId: operators[1]._id, day: ago(50), amount: rupees(5000), accountId: cash, note: "Family function" });
  await post("/hr/advances", { employeeId: operators[5]._id, day: ago(9), amount: rupees(3000), accountId: cash, note: "Medical" });
  for (let day = `${month(2)}-01`; day < today; day = addDays(day, 1))
    await post("/hr/attendance", { day, marks: staff.map((e) => { const roll = rnd(); const status = weekday(day) === 0 ? "holiday" : roll < 0.04 ? "absent" : roll < 0.06 ? "half_day" : roll < 0.08 ? "leave" : "present"; return { employeeId: e._id, status, ...(status === "present" && rnd() < 0.08 && { overtimeHours: between(1, 3) }) }; }) });
  await post("/hr/leaves", { employeeId: operators[2]._id, from: ahead(6), to: ahead(8), type: "paid", reason: "Village visit" });
  for (const back of [2, 1]) {
    await post("/hr/salaries/run", { month: month(back) });
    const list = (await get(`/hr/salaries?month=${month(back)}&limit=100`)).items;
    const paidOn = `${month(back - 1)}-07`;
    for (const s of list) {
      const posted = await post(`/hr/salaries/${s._id}/post`);
      if (posted.net > 0 && paidOn <= today) await post(`/hr/salaries/${s._id}/pay`, { day: paidOn, accountId: bank, amount: posted.net });
    }
  }
  for (const back of [2, 1]) await post("/accounts/depreciation", { month: month(back) });
};

const run = async () => {
  if (!account.email || !account.password) throw new Error("Set SEED_EMAIL and SEED_PASSWORD first");
  const parsed = registerSchema.parse(account);
  await connectDatabase();
  if (await User.findOne({ $or: [{ email: parsed.email }, { phone: parsed.phone }] })) throw new Error("An account with this email or phone already exists. Nothing was changed.");

  const { businessName, ...person } = parsed;
  await mongoose.connection.transaction(async () => {
    const { business } = await createBusiness({ name: businessName, stateCode: "24", city: "Surat" });
    await new User({ ...person, role: "owner", businessId: business._id, isEmailVerified: true }).save();
  });
  const owner = await User.findOne({ email: parsed.email });

  const server = app.listen(0);
  let token = signAccessToken(owner), signed = Date.now();
  const api = async (method, url, body) => {
    if (Date.now() - signed > 5 * 60000) { token = signAccessToken(owner); signed = Date.now(); } // tokens are short lived
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/v1${url}`, { method: method.toUpperCase(), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) throw new Error(`${method.toUpperCase()} ${url}: ${JSON.stringify(json).slice(0, 500)}`);
    return json.data;
  };
  const log = console.log;
  console.log = () => {}; // hide the request log of the in-process API
  try {
    await seed(api, (step) => process.stdout.write(`- ${step}\n`));
    process.stdout.write(`Done. Sign in as ${parsed.email} with the password you gave.\n`);
  } catch (error) {
    process.stdout.write(`Stopped: ${error.message}\nRemoving the half-made account...\n`);
    await remove(owner.businessId);
    process.exitCode = 1;
  } finally {
    console.log = log;
    server.closeAllConnections();
    server.close();
  }
};

try { await run(); } catch (error) { console.error("Seed failed:", error.message); process.exitCode = 1; } finally { await mongoose.disconnect(); }
process.exit();
