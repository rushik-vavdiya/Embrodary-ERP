import { defineModel, day, money, ref, text } from "../../core/model.js";

export const PARTY_KINDS = ["customer", "trader", "garment_manufacturer", "contractor", "job_worker", "subcontractor", "supplier", "transporter"];
export const Party = defineModel("Party", {
  code: text, name: { type: String, required: true, trim: true }, kinds: { type: [{ type: String, enum: PARTY_KINDS }], default: ["customer"] },
  contact: text, phone: text, email: text, gstin: text, address: text, city: text, state: text, stateCode: text, pincode: text,
  paymentTerms: { type: Number, default: 30 }, creditLimit: money,
  openingBalance: { type: Number, default: 0 }, // paise; plus = they owe us, minus = we owe them
  language: { type: String, enum: ["en", "gu", "hi"], default: "en" }, notes: text,
}, { indexes: [[{ code: 1 }, { unique: true }], [{ name: 1 }]] });

export const RateCard = defineModel("RateCard", {
  name: { type: String, required: true }, partyId: ref("Party"), direction: { type: String, enum: ["charge", "pay"], default: "charge" }, productType: text, workType: text,
  method: { type: String, required: true }, rate: money, extras: [{ _id: false, label: String, basis: String, rate: money }], validFrom: day, validTo: day, active: { type: Boolean, default: true },
}, { indexes: [[{ partyId: 1 }]] });
