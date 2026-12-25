import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const RESPONSIBLE = ["operator", "machine", "material", "design", "customer", "subcontractor"];
export const QualityInspection = defineModel("QualityInspection", {
  number: String, day: { ...day, required: true }, orderId: ref("ProductionOrder", { required: true }), itemId: ref(undefined, { required: true }), recordId: ref("ProductionRecord"), branchId: ref("Branch"), machineId: ref("Machine"), operatorId: ref("Employee"),
  checked: num, passed: num, rework: num, rejected: num, defects: [{ _id: false, defectId: ref("LibraryItem"), name: text, qty: num, head: Number, responsibility: { type: String, enum: RESPONSIBLE }, fileId: ref("Attachment"), note: text }],
  reworkCost: money, inspector: text, notes: text, status: { type: String, enum: ["active", "cancelled"], default: "active" }, cancelReason: text,
}, { indexes: [[{ number: 1 }, { unique: true }], [{ orderId: 1 }], [{ day: 1, status: 1 }]] });
