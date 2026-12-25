import { defineModel, day, money, num, ref, text } from "../../core/model.js";

const time = { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, required: true };
export const Shift = defineModel("Shift", { name: { type: String, required: true }, start: time, end: time }, { indexes: [[{ name: 1 }, { unique: true }]] });
export const WAGE_TYPES = ["monthly", "daily", "per_shift", "per_piece", "per_1000_stitches"];
export const Employee = defineModel("Employee", {
  code: text, name: { type: String, required: true, trim: true }, phone: text, address: text, designation: text, joiningDay: day, leavingDay: day, wageType: { type: String, enum: WAGE_TYPES, default: "monthly" }, wageRate: money,
  shiftId: ref("Shift"), machineId: ref("Machine"), branchId: ref("Branch"), userId: ref("User"), skills: [String], costGroup: { type: String, enum: ["production", "office"], default: "production" },
  incentiveBasis: { type: String, enum: ["none", "pieces", "stitches"], default: "none" }, incentiveTarget: num, incentiveRate: money, bankDetails: text, emergencyContact: text, notes: text,
  documents: [{ _id: false, fileId: ref("Attachment"), name: String }],
}, { indexes: [[{ code: 1 }, { unique: true }]] });
export const Attendance = defineModel("Attendance", {
  employeeId: ref("Employee", { required: true }), day: { ...day, required: true }, status: { type: String, enum: ["present", "absent", "half_day", "leave", "holiday"], required: true }, shiftId: ref("Shift"), overtimeHours: num, note: text,
}, { indexes: [[{ employeeId: 1, day: 1 }, { unique: true }], [{ day: 1 }]] });
export const Leave = defineModel("Leave", { employeeId: ref("Employee", { required: true }), from: { ...day, required: true }, to: { ...day, required: true }, type: { type: String, enum: ["paid", "unpaid", "sick"], default: "paid" }, reason: text, status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" } });
export const Holiday = defineModel("Holiday", { name: { type: String, required: true }, day: { ...day, required: true } }, { indexes: [[{ day: 1 }, { unique: true }]] });
export const Advance = defineModel("Advance", { employeeId: ref("Employee", { required: true }), day: { ...day, required: true }, amount: money, recovered: money, accountId: ref("Account"), note: text, status: { type: String, enum: ["open", "recovered", "reversed"], default: "open" } });
export const Salary = defineModel("Salary", {
  employeeId: ref("Employee", { required: true }), month: { type: String, required: true, match: /^\d{4}-\d{2}$/ }, employee: Object,
  days: { present: num, half: num, leave: num, holiday: num, absent: num, payable: num }, pieces: num, stitches: num, overtimeHours: num,
  basic: money, overtime: money, incentive: money, bonus: money, deductions: money, deductionNote: text, advanceRecovery: money, recovered: [{ _id: false, advanceId: ref("Advance"), amount: money }], gross: money, net: money, paid: money,
  notes: [{ _id: false, label: String, value: String }], status: { type: String, enum: ["draft", "posted", "paid", "reversed"], default: "draft" }, payments: [{ _id: false, day, amount: money, accountId: ref("Account"), reference: text }],
}, { indexes: [[{ employeeId: 1, month: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["draft", "posted", "paid"] } } }], [{ month: 1 }]] });
