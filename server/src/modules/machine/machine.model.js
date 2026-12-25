import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const MACHINE_STATUSES = ["running", "idle", "setup", "thread_change", "design_change", "maintenance", "breakdown", "offline"];
export const Machine = defineModel("Machine", {
  code: text, name: { type: String, required: true, trim: true }, manufacturer: text, model: text, serial: text, typeId: ref("LibraryItem"), heads: { type: Number, default: 1 }, needles: { type: Number, default: 9 }, headSpacing: num,
  areaWidth: num, areaHeight: num, maxRpm: { type: Number, default: 1000 }, safeRpm: { type: Number, default: 750 }, attachments: [String], price: money, purchaseDay: day, installDay: day, lifeYears: { type: Number, default: 10 }, powerKw: num,
  branchId: ref("Branch"), location: text, operators: [{ _id: false, shiftId: ref("Shift"), employeeId: ref("Employee") }], status: { type: String, enum: MACHINE_STATUSES, default: "idle" }, statusSince: { type: Date, default: Date.now }, statusReason: text,
  totalStitches: num, runMinutes: num, headFaults: [{ head: Number, note: text, since: { type: Date, default: Date.now }, fixedAt: Date }], notes: text,
}, { indexes: [[{ code: 1 }, { unique: true }], [{ status: 1 }]] });
export const MachineStatusLog = defineModel("MachineStatusLog", {
  machineId: ref("Machine", { required: true }), status: { type: String, enum: MACHINE_STATUSES, required: true }, reasonId: ref("LibraryItem"), reason: text, planned: Boolean, startedAt: { type: Date, required: true }, endedAt: Date, minutes: num, note: text, orderId: ref("ProductionOrder"), source: { type: String, default: "manual" },
}, { indexes: [[{ machineId: 1, startedAt: -1 }], [{ startedAt: 1 }]] });
export const MachineMaintenance = defineModel("MachineMaintenance", {
  machineId: ref("Machine", { required: true }), type: { type: String, enum: ["preventive", "breakdown", "needle", "spare_part"], required: true }, title: { type: String, required: true }, status: { type: String, enum: ["scheduled", "open", "done"], default: "scheduled" },
  basis: { type: String, enum: ["date", "hours", "stitches"], default: "date" }, every: num, dueDay: day, dueAt: num, repeats: { type: Boolean, default: false },
  startedAt: Date, doneDay: day, minutes: num, cost: money, partsCost: money, parts: [{ _id: false, itemId: ref("InventoryItem"), warehouseId: ref("Warehouse"), qty: num }], expenseId: ref("Expense"), notes: text, solution: text, doneBy: text,
}, { indexes: [[{ machineId: 1, status: 1 }], [{ status: 1, dueDay: 1 }]] });
