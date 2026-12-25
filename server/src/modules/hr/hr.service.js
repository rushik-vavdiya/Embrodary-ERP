import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { crudService } from "../../core/crud.js";
import { assertRefs, pop } from "../../core/refs.js";
import { addDays } from "../../../../shared/format.js";
import { oid } from "../../core/model.js";
import * as ledger from "../finance/ledger.service.js";
import { ProductionRecord } from "../production/production.model.js";
import { Advance, Attendance, Employee, Holiday, Leave, Salary, Shift } from "./hr.model.js";

export const shifts = crudService(Shift, { sort: "start" });
export const holidays = crudService(Holiday, { sort: "day", dateField: "day" });
export const employees = crudService(Employee, { sort: "name", search: ["name", "code", "phone", "designation"], filters: ["branchId", "wageType", "designation", "machineId"], populate: ["shiftId", "machineId", "branchId"], branch: true, codePrefix: "E",
  // Pay is private: only people who work with payroll see it
  view: (ctx, d) => { if (!ctx.can("payroll")) for (const k of ["wageRate", "incentiveRate", "bankDetails"]) delete d[k]; return d; } });
export const leaves = crudService(Leave, { populate: ["employeeId"], filters: ["status", "employeeId"], dateField: "from", search: ["reason"] });
export const advances = crudService(Advance, { populate: ["employeeId", "accountId"], filters: ["status", "employeeId"], dateField: "day", search: ["note"] });
export const salaries = crudService(Salary, { populate: ["employeeId"], filters: ["month", "status", "employeeId"], search: ["employee.name", "month"], sort: "-month employee.name" });

// ---- Attendance ----
export const attendanceDay = async (ctx, day) => {
  const people = await Employee.find(ctx.where({ archived: false, $or: [{ leavingDay: null }, { leavingDay: { $gte: day } }] }, "branchId")).select("name code designation shiftId").sort("name").lean();
  const marks = new Map((await Attendance.find(ctx.where({ day })).lean()).map((a) => [String(a.employeeId), a]));
  const holiday = await Holiday.findOne(ctx.where({ day, archived: false })).lean();
  return { day, holiday: holiday?.name || null, rows: people.map((p) => ({ employee: p, mark: marks.get(String(p._id)) || null })) };
};
export const saveAttendance = (ctx, { day, marks }) => inTransaction(async () => {
  ledger.assertPeriod(day, ctx);
  for (const m of marks) await assertRefs(ctx, Attendance, m);
  if (await Salary.exists(ctx.where({ month: day.slice(0, 7), status: { $in: ["posted", "paid"] }, employeeId: { $in: marks.map((m) => m.employeeId) } }))) throw new ApiError(409, "Salary for this month is already posted");
  await Attendance.bulkWrite(marks.map((m) => ({ updateOne: { filter: { businessId: ctx.businessId, employeeId: oid(m.employeeId), day }, update: { $set: { status: m.status, shiftId: m.shiftId ? oid(m.shiftId) : null, overtimeHours: m.overtimeHours || 0, note: m.note || "", createdBy: ctx.userId } }, upsert: true } })));
  await audit(ctx, "attendance", "Attendance", null, { number: day, marks: marks.length });
  return { saved: marks.length };
});
export const attendanceMonth = async (ctx, month) => {
  const rows = await Attendance.aggregate([{ $match: { businessId: ctx.businessId, day: { $regex: `^${month}` } } }, { $group: { _id: { e: "$employeeId", s: "$status" }, n: { $sum: 1 }, ot: { $sum: "$overtimeHours" } } }]);
  const people = await Employee.find(ctx.where({ archived: false }, "branchId")).select("name code").sort("name").lean();
  return people.map((p) => {
    const mine = rows.filter((r) => String(r._id.e) === String(p._id)), n = (s) => mine.find((r) => r._id.s === s)?.n || 0;
    return { _id: p._id, name: p.name, code: p.code, present: n("present"), half_day: n("half_day"), absent: n("absent"), leave: n("leave"), holiday: n("holiday"), overtime: mine.reduce((s, r) => s + r.ot, 0) };
  });
};
export const decideLeave = (ctx, id, status) => inTransaction(async () => {
  const doc = await leaves.find(ctx, id);
  if (doc.status !== "pending") throw new ApiError(409, "This leave was already decided");
  doc.status = status;
  await doc.save();
  if (status === "approved") {
    for (let day = doc.from; day <= doc.to; day = addDays(day, 1)) await Attendance.updateOne({ businessId: ctx.businessId, employeeId: doc.employeeId, day }, { $set: { status: doc.type === "unpaid" ? "absent" : "leave", note: `Leave: ${doc.type}` } }, { upsert: true });
  }
  await audit(ctx, status, "Leave", { status: "pending" }, doc);
  return doc;
});

// ---- Advances ----
export const giveAdvance = (ctx, d) => inTransaction(async () => {
  await assertRefs(ctx, Advance, d);
  ledger.assertPeriod(d.day, ctx);
  const doc = await new Advance({ ...d, businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await ledger.post(ctx, { day: d.day, refType: "Advance", refId: doc._id, narration: "Staff advance", lines: [{ code: "employee_advance", employeeId: d.employeeId, debit: d.amount }, { code: "bank", accountId: d.accountId, credit: d.amount }] });
  await audit(ctx, "create", "Advance", null, doc);
  return doc;
});
export const reverseAdvance = (ctx, id, reason) => inTransaction(async () => {
  const doc = await advances.find(ctx, id);
  if (doc.status !== "open" || doc.recovered) throw new ApiError(409, "Part of this advance was already recovered");
  doc.status = "reversed";
  await doc.save();
  await ledger.reverse(ctx, "Advance", doc._id, reason);
  await audit(ctx, "reverse", "Advance", { status: "open" }, doc);
  return doc;
});

// ---- Payroll ----
const rupees = (p) => (p / 100).toFixed(2);
export const computePay = (employee, a, work, cfg) => {
  const payable = a.present + a.half * 0.5 + (cfg.paidLeave !== false ? a.leave : 0) + a.holiday, worked = a.present + a.half * 0.5;
  const rate = employee.wageRate || 0, notes = [];
  let basic = 0, daily = rate;
  if (employee.wageType === "monthly") {
    const days = Math.min(cfg.workDaysPerMonth, payable);
    basic = Math.round((rate * days) / cfg.workDaysPerMonth);
    daily = rate / cfg.workDaysPerMonth;
    notes.push({ label: "Basic pay", value: `${rupees(rate)} × ${days} ÷ ${cfg.workDaysPerMonth}` });
  } else if (employee.wageType === "per_piece") { basic = Math.round(rate * work.pieces); daily = 0; notes.push({ label: "Basic pay", value: `${work.pieces} × ${rupees(rate)}` }); }
  else if (employee.wageType === "per_1000_stitches") { basic = Math.round((rate * work.stitches) / 1000); daily = 0; notes.push({ label: "Basic pay", value: `${work.stitches} ÷ 1000 × ${rupees(rate)}` }); }
  else { basic = Math.round(rate * worked); notes.push({ label: "Basic pay", value: `${worked} × ${rupees(rate)}` }); }
  const overtime = Math.round((daily / cfg.hoursPerDay) * cfg.overtimeMultiplier * a.overtime);
  if (overtime) notes.push({ label: "Overtime", value: `${a.overtime} h × ${rupees(daily / cfg.hoursPerDay)} × ${cfg.overtimeMultiplier}` });
  const extra = employee.incentiveBasis === "pieces" ? Math.max(0, work.pieces - employee.incentiveTarget) : employee.incentiveBasis === "stitches" ? Math.max(0, work.stitches - employee.incentiveTarget) / 1000 : 0;
  const incentive = Math.round(extra * (employee.incentiveRate || 0));
  if (incentive) notes.push({ label: "Incentive", value: `${extra} × ${rupees(employee.incentiveRate)}` });
  return { basic, overtime, incentive, payable, notes };
};
const settle = (s) => { s.gross = s.basic + s.overtime + s.incentive + s.bonus; s.net = s.gross - s.deductions - s.advanceRecovery; };

export const runPayroll = (ctx, { month, employeeIds }) => inTransaction(async () => {
  if (month > ctx.today().slice(0, 7)) throw new ApiError(400, "The date cannot be in the future");
  const people = await Employee.find(ctx.where({ archived: false, ...(employeeIds?.length && { _id: { $in: employeeIds } }), $and: [{ $or: [{ joiningDay: null }, { joiningDay: { $lte: `${month}-31` } }] }, { $or: [{ leavingDay: null }, { leavingDay: { $gte: `${month}-01` } }] }] }, "branchId")).lean();
  const attendance = await Attendance.aggregate([{ $match: { businessId: ctx.businessId, day: { $regex: `^${month}` } } }, { $group: { _id: { e: "$employeeId", s: "$status" }, n: { $sum: 1 }, ot: { $sum: "$overtimeHours" } } }]);
  const production = await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, status: "active", day: { $regex: `^${month}` } } }, { $group: { _id: "$operatorId", pieces: { $sum: "$goodPieces" }, stitches: { $sum: "$machineStitches" } } }]);
  const result = { created: 0, skipped: 0 };
  for (const e of people) {
    const old = await Salary.findOne(ctx.where({ employeeId: e._id, month, status: { $ne: "reversed" } }));
    if (old && old.status !== "draft") { result.skipped++; continue; }
    const mine = attendance.filter((r) => String(r._id.e) === String(e._id)), n = (s) => mine.find((r) => r._id.s === s)?.n || 0;
    const a = { present: n("present"), half: n("half_day"), leave: n("leave"), holiday: n("holiday"), absent: n("absent"), overtime: mine.reduce((s, r) => s + r.ot, 0) };
    const work = production.find((p) => String(p._id) === String(e._id)) || { pieces: 0, stitches: 0 };
    const p = computePay(e, a, work, ctx.settings.payroll);
    const open = await Advance.find(ctx.where({ employeeId: e._id, status: "open" })).lean();
    const s = old || new Salary({ businessId: ctx.businessId, createdBy: ctx.userId, employeeId: e._id, month });
    s.set({ employee: { name: e.name, code: e.code, designation: e.designation, wageType: e.wageType, wageRate: e.wageRate, costGroup: e.costGroup, bankDetails: e.bankDetails }, days: { ...a, payable: p.payable }, pieces: work.pieces, stitches: work.stitches, overtimeHours: a.overtime, basic: p.basic, overtime: p.overtime, incentive: p.incentive, notes: p.notes });
    if (!old) s.advanceRecovery = Math.min(open.reduce((t, x) => t + x.amount - x.recovered, 0), p.basic + p.overtime + p.incentive);
    settle(s);
    if (s.net < 0) { s.advanceRecovery = Math.max(0, s.advanceRecovery + s.net); settle(s); }
    await s.save();
    result.created++;
  }
  await audit(ctx, "payroll", "Salary", null, { number: month, ...result });
  return result;
});
export const editSalary = (ctx, id, d) => inTransaction(async () => {
  const s = await salaries.find(ctx, id);
  if (s.status !== "draft") throw new ApiError(409, "A posted record cannot be edited");
  const before = s.toObject();
  s.set(d);
  settle(s);
  if (s.net < 0) throw new ApiError(400, "Deductions are more than the pay");
  await s.save();
  await audit(ctx, "update", "Salary", before, s);
  return s;
});
export const postSalary = (ctx, id) => inTransaction(async () => {
  const s = await salaries.find(ctx, id);
  if (s.status !== "draft") throw new ApiError(409, "This record is already posted");
  let left = s.advanceRecovery;
  s.recovered = [];
  for (const a of await Advance.find(ctx.where({ employeeId: s.employeeId, status: "open" })).sort("day")) {
    const take = Math.min(left, a.amount - a.recovered);
    if (take <= 0) continue;
    a.recovered += take; left -= take;
    if (a.recovered >= a.amount) a.status = "recovered";
    await a.save();
    s.recovered.push({ advanceId: a._id, amount: take });
  }
  if (left > 0) throw new ApiError(409, "The recovery is more than the open advances");
  s.status = s.net === 0 ? "paid" : "posted";
  await s.save();
  const last = `${s.month}-${String(new Date(Date.UTC(+s.month.slice(0, 4), +s.month.slice(5), 0)).getUTCDate()).padStart(2, "0")}`;
  await ledger.post(ctx, { day: last > ctx.today() ? ctx.today() : last, refType: "Salary", refId: s._id, narration: `Salary ${s.month} — ${s.employee.name}`, lines: [
    { code: s.employee.costGroup === "office" ? "salaries" : "production_wages", employeeId: s.employeeId, debit: s.gross - s.deductions }, { code: "salary_payable", employeeId: s.employeeId, credit: s.net }, { code: "employee_advance", employeeId: s.employeeId, credit: s.advanceRecovery }] });
  await audit(ctx, "post", "Salary", { status: "draft" }, s);
  return s;
});
export const paySalary = (ctx, id, d) => inTransaction(async () => {
  const s = await salaries.find(ctx, id);
  await assertRefs(ctx, Salary, { payments: [d] });
  ledger.assertPeriod(d.day, ctx);
  if (s.status !== "posted") throw new ApiError(409, "Post the salary first");
  if (s.paid + d.amount > s.net) throw new ApiError(409, "This is more than the salary still due");
  s.paid += d.amount;
  s.payments.push(d);
  if (s.paid === s.net) s.status = "paid";
  await s.save();
  await ledger.post(ctx, { day: d.day, refType: "SalaryPayment", refId: s._id, narration: `Salary paid ${s.month} — ${s.employee.name}`, lines: [{ code: "salary_payable", employeeId: s.employeeId, debit: d.amount }, { code: "bank", accountId: d.accountId, credit: d.amount }] });
  await audit(ctx, "pay", "Salary", null, s);
  return s;
});
export const reverseSalary = (ctx, id, reason) => inTransaction(async () => {
  const s = await salaries.find(ctx, id);
  if (!["posted", "paid"].includes(s.status)) throw new ApiError(409, "Only posted salaries can be reversed");
  for (const r of s.recovered) await Advance.updateOne(ctx.where({ _id: r.advanceId }), { $inc: { recovered: -r.amount }, $set: { status: "open" } });
  await ledger.reverse(ctx, "Salary", s._id, reason);
  await ledger.reverse(ctx, "SalaryPayment", s._id, reason);
  const before = s.toObject();
  s.set({ status: "reversed", deductionNote: reason });
  await s.save();
  await audit(ctx, "reverse", "Salary", before, s);
  return s;
});
// Output and labour cost per person
export const productivity = async (ctx, { from, to }) => {
  const rows = await ProductionRecord.aggregate([{ $match: { ...ctx.where({ status: "active", operatorId: { $ne: null } }, "branchId"), day: { $gte: from, $lte: to } } }, { $group: { _id: "$operatorId", pieces: { $sum: "$goodPieces" }, rejects: { $sum: "$rejects" }, stitches: { $sum: "$machineStitches" }, minutes: { $sum: "$runMinutes" }, wage: { $sum: "$wageCost" }, entries: { $sum: 1 } } }, { $sort: { stitches: -1 } }]);
  const people = new Map((await Employee.find(ctx.where({})).select("name code").lean()).map((e) => [String(e._id), e]));
  return rows.map((r) => ({ ...r, name: people.get(String(r._id))?.name || "", code: people.get(String(r._id))?.code || "", perHour: r.minutes ? Math.round((r.pieces / r.minutes) * 60 * 10) / 10 : 0, costPerPiece: r.pieces ? Math.round(r.wage / r.pieces) : 0, ...(ctx.can("payroll") ? {} : { wage: undefined, costPerPiece: undefined }) }));
};
export { pop };
