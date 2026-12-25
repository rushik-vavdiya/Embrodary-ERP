import { defineModel, day, num, ref, text } from "../../core/model.js";

export const CHALLAN_KINDS = ["delivery", "fabric_in", "fabric_out", "subcontract_out", "subcontract_in"];
export const Challan = defineModel("Challan", {
  number: String, kind: { type: String, enum: CHALLAN_KINDS, required: true }, day: { ...day, required: true }, partyId: ref("Party", { required: true }), party: Object, partyRef: text, branchId: ref("Branch"), orderId: ref("ProductionOrder"),
  lines: [{ _id: false, orderId: ref("ProductionOrder"), itemId: ref(undefined), description: text, fabric: text, qty: num, unit: text, note: text }],
  transporterId: ref("Party"), vehicle: text, ewayBill: text, receivedBy: text, notes: text, invoiced: { type: Boolean, default: false }, subcontractId: ref("Subcontract"), status: { type: String, enum: ["posted", "cancelled"], default: "posted" }, cancelReason: text,
}, { indexes: [[{ number: 1 }, { unique: true }], [{ kind: 1, day: 1 }], [{ orderId: 1 }]] });
// Every metre of a customer's fabric: + received, - used, damaged, returned
export const FabricLedger = defineModel("FabricLedger", {
  partyId: ref("Party", { required: true }), orderId: ref("ProductionOrder"), type: { type: String, enum: ["received", "used", "damaged", "returned"], required: true }, qty: num, day: { ...day, required: true }, fabric: text, refType: String, refId: ref(undefined), reversed: { type: Boolean, default: false }, note: text,
}, { indexes: [[{ partyId: 1, orderId: 1 }], [{ refType: 1, refId: 1 }]] });
