import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const ORDER_TYPES = ["direct", "job_work", "contractor", "wholesale", "customer_fabric", "own_fabric", "subcontracted"];
export const STAGES = ["order", "design_approval", "digitizing", "sample_approval", "material_prep", "assigned", "production", "quality", "rework", "packing", "dispatched", "invoiced", "closed"];
const billing = { method: { type: String, default: "per_piece" }, rate: money, heads: num, frames: num, extras: [{ _id: false, label: String, basis: String, rate: money }] };
const item = { designId: ref("Design"), productType: text, workType: text, fabricType: text, description: text, qty: { type: Number, required: true, min: 0.001 }, unit: { type: String, default: "pcs" }, metres: num, stitchesPerPiece: num, billing, amount: money, hsn: text, taxRate: num };
export const Quotation = defineModel("Quotation", {
  number: String, status: { type: String, enum: ["enquiry", "draft", "sent", "accepted", "rejected", "converted"], default: "draft" }, day: { ...day, required: true }, validTill: day, partyId: ref("Party"), prospect: { name: text, phone: text }, type: { type: String, enum: ORDER_TYPES, default: "job_work" }, branchId: ref("Branch"),
  items: [item], amount: money, tax: money, total: money, notes: text, terms: text, orderId: ref("ProductionOrder"), rejectReason: text,
}, { indexes: [[{ number: 1 }, { unique: true }], [{ status: 1 }]] });
export const ProductionOrder = defineModel("ProductionOrder", {
  number: String, type: { type: String, enum: ORDER_TYPES, default: "job_work" }, partyId: ref("Party", { required: true }), branchId: ref("Branch"), quotationId: ref("Quotation"), day: { ...day, required: true }, dueDay: day, priority: { type: String, enum: ["low", "normal", "high", "urgent"], default: "normal" }, customerRef: text,
  items: [{ ...item, producedQty: num, rejectedQty: num, reworkQty: num, passedQty: num, deliveredQty: num, invoicedQty: num, machineStitches: num }],
  amount: money, tax: money, total: money, stage: { type: String, enum: [...STAGES, "on_hold", "cancelled"], default: "order" }, heldFrom: String, stageHistory: [{ _id: false, stage: String, at: Date, by: String, note: String }], delayReason: text, notes: text,
  // Values and rates frozen when the order was made. Later preset or price changes never touch them.
  snapshot: { library: [Object], costComponents: [Object], costInput: Object, estimates: [Object], designs: [Object], takenAt: Date },
}, { minimize: false, indexes: [[{ number: 1 }, { unique: true }], [{ stage: 1, dueDay: 1 }], [{ partyId: 1 }]] });
