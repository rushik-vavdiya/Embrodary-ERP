import mongoose from "mongoose";
import { defineModel, text } from "../../core/model.js";
import { DEFAULT_COMPONENTS, DEFAULT_COST_INPUT } from "../../../../shared/costing.js";
import { ROLE_LIST } from "../../config/roles.js";

// The tenant itself. Not a tenant model: it has no businessId, its _id IS the businessId.
const businessSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  legalName: text, phone: text, email: text, address: text, city: text, state: text, stateCode: text, pincode: text, country: { type: String, default: "IN" },
  gstin: text, pan: text, currency: { type: String, default: "INR" }, timeZone: { type: String, default: "Asia/Kolkata" },
  bankDetails: text, upiId: text,
  isActive: { type: Boolean, default: true }, isDemo: { type: Boolean, default: false },
}, { timestamps: true });
export const Business = mongoose.model("Business", businessSchema);

export const Branch = defineModel("Branch", { name: { type: String, required: true }, code: text, address: text, phone: text, isDefault: Boolean }, { indexes: [[{ name: 1 }, { unique: true }]] });

const rule = (prefix) => ({ prefix, pattern: "{prefix}/{fy}/{no}", pad: 4 });
export const DEFAULT_NUMBERING = {
  quotation: rule("QT"), order: rule("ORD"), challan: rule("DC"), invoice: rule("INV"), credit_note: rule("CN"), receipt: rule("RC"),
  payment: rule("PV"), purchase_order: rule("PO"), bill: rule("BILL"), subcontract: rule("SUB"), expense: rule("EXP"), production: rule("PR"), quality: rule("QC"),
};
export const BusinessSettings = defineModel("BusinessSettings", {
  fyStartMonth: { type: Number, default: 4 },
  numbering: { type: Object, default: () => DEFAULT_NUMBERING },
  costComponents: { type: [Object], default: () => DEFAULT_COMPONENTS },
  costDefaults: { type: Object, default: () => DEFAULT_COST_INPUT },
  production: {
    type: Object,
    default: () => ({ defaultEfficiency: 0.7, setupMinutes: 30, workMinutesPerDay: 1200, overProductionPercent: 5, idleAlertMinutes: 60, requireQcBeforeDelivery: true, colorChangeSec: 12, trimSec: 6, monthlyStitchTarget: 0, dailyPieceTarget: 0 }),
  },
  finance: { type: Object, default: () => ({ roundOffInvoices: true, defaultTaxRate: 5, defaultHsn: "", defaultPaymentTerms: 30, enforceCreditLimit: false, invoiceTerms: "", quotationTerms: "" }) },
  payroll: { type: Object, default: () => ({ workDaysPerMonth: 26, hoursPerDay: 12, overtimeMultiplier: 1.5, payDay: 7, paidLeave: true }) },
}, { minimize: false, indexes: [[{ archived: 1 }, { unique: true }]] });

export const RolePermission = defineModel("RolePermission", { role: { type: String, enum: ROLE_LIST, required: true }, permissions: { type: Object, required: true } }, { indexes: [[{ role: 1 }, { unique: true }]] });
