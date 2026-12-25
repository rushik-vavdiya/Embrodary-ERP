import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const ProductionAssignment = defineModel("ProductionAssignment", {
  orderId: ref("ProductionOrder", { required: true }), itemId: ref(undefined, { required: true }), title: text, machineId: ref("Machine", { required: true }), operatorIds: [ref("Employee")], qty: num, doneQty: num, plannedStart: { type: Date, required: true }, plannedEnd: { type: Date, required: true }, actualStart: Date, actualEnd: Date,
  status: { type: String, enum: ["planned", "running", "paused", "done", "cancelled"], default: "planned" }, delayReason: text, notes: text,
}, { indexes: [[{ machineId: 1, plannedStart: 1 }], [{ orderId: 1 }], [{ status: 1 }]] });
export const ProductionRecord = defineModel("ProductionRecord", {
  number: String, kind: { type: String, enum: ["production", "rework", "sample"], default: "production" }, day: { ...day, required: true }, shiftId: ref("Shift"), startAt: String, endAt: String, orderId: ref("ProductionOrder", { required: true }), itemId: ref(undefined, { required: true }), assignmentId: ref("ProductionAssignment"),
  machineId: ref("Machine", { required: true }), operatorId: ref("Employee"), designId: ref("Design"), branchId: ref("Branch"), pieces: num, rejects: num, goodPieces: num, fabricUsed: num, fabricDamage: num, headsUsed: num, runs: num, stitchesPerPiece: num, stitches: num, machineStitches: num,
  totalMinutes: num, downtimeMinutes: num, runMinutes: num, downtimeReasonId: ref("LibraryItem"), downtimeReason: text, headRejects: [{ _id: false, head: Number, qty: Number }], materials: [{ _id: false, itemId: ref("InventoryItem"), warehouseId: ref("Warehouse"), qty: num }],
  materialCost: money, machineCost: money, wageCost: money, totalCost: money, earned: money, notes: text, status: { type: String, enum: ["active", "cancelled"], default: "active" }, cancelReason: text, revision: { type: Number, default: 1 },
}, { indexes: [[{ number: 1 }, { unique: true }], [{ day: 1, status: 1 }], [{ orderId: 1 }], [{ machineId: 1, day: 1 }], [{ operatorId: 1, day: 1 }]] });
