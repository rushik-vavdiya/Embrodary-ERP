import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const Subcontract = defineModel("Subcontract", {
  number: String, partyId: ref("Party", { required: true }), orderId: ref("ProductionOrder", { required: true }), itemId: ref(undefined, { required: true }), process: text, day: { ...day, required: true }, dueDay: day, qty: num, unit: { type: String, default: "pcs" }, rate: money, taxRate: num,
  countsAsProduction: { type: Boolean, default: true }, receivedQty: num, rejectedQty: num, billed: money, receipts: [{ day, good: num, rejected: num, note: text, invoiceId: ref("Invoice"), challanId: ref("Challan"), cancelled: Boolean }],
  issueChallanId: ref("Challan"), notes: text, status: { type: String, enum: ["issued", "partial", "done", "cancelled"], default: "issued" },
}, { indexes: [[{ number: 1 }, { unique: true }], [{ status: 1 }], [{ partyId: 1 }], [{ orderId: 1 }]] });
