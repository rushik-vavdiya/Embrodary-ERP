import { count, name, objectId, paise, percent, qty, str, z } from "../../core/validation.js";
import { ACTIONS, EDITABLE_ROLES, MODULES } from "../../config/permissions.js";
import { BASIS_LIST, COST_GROUPS } from "../../../../shared/costing.js";
import { DEFAULT_NUMBERING } from "./business.model.js";

const zone = str(60).refine((v) => { try { new Intl.DateTimeFormat("en", { timeZone: v }); return true; } catch { return false; } }, "Unknown time zone");
export const gstin = z.string().trim().toUpperCase().regex(/^$|^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, "Enter a valid GSTIN");
export const businessSchema = z.object({
  name, legalName: str(), phone: str(20), email: z.union([z.literal(""), z.email("Enter a valid email")]), address: str(500), city: str(), state: str(), stateCode: z.string().regex(/^$|^\d{2}$/, "State code has two digits"),
  pincode: str(12), gstin, pan: str(20), currency: z.string().regex(/^[A-Z]{3}$/, "Invalid data"), timeZone: zone, bankDetails: str(500), upiId: str(80),
}).partial();

export const branchSchema = z.object({ name, code: str(20).optional(), address: str(500).optional(), phone: str(20).optional() });

const numbering = z.object({ prefix: z.string().trim().min(1, "This field is required").max(12).regex(/^[\w-]+$/, "Use letters, numbers and - only"), pattern: str(60).refine((v) => v.includes("{no}") && v.includes("{fy}"), "The pattern needs {fy} and {no}"), pad: z.number().int().min(1).max(8) });
export const component = z.object({ key: str(40).min(1), name, group: z.enum(COST_GROUPS), basis: z.enum(BASIS_LIST), rate: z.number().min(0).max(1e11), enabled: z.boolean() });
export const settingsSchema = z.object({
  fyStartMonth: z.number().int().min(1).max(12),
  numbering: z.object(Object.fromEntries(Object.keys(DEFAULT_NUMBERING).map((k) => [k, numbering]))),
  costComponents: z.array(component).min(1).max(60).refine((l) => new Set(l.map((c) => c.key)).size === l.length, "Each cost line needs its own key"),
  costDefaults: z.object({ heads: count, rpm: count, efficiency: z.number().min(0.05).max(1), setupMinutes: qty, topMPer1000: qty, bobbinMPer1000: qty, powerKw: qty, machinePrice: paise, machineLifeHours: qty, needleLife: qty, shiftHours: qty, targetMargin: percent }).partial(),
  production: z.object({ defaultEfficiency: z.number().min(0.05).max(1), setupMinutes: qty, workMinutesPerDay: z.number().min(60).max(1440), overProductionPercent: percent, idleAlertMinutes: count, requireQcBeforeDelivery: z.boolean(), colorChangeSec: qty, trimSec: qty, monthlyStitchTarget: count, dailyPieceTarget: count }).partial(),
  finance: z.object({ roundOffInvoices: z.boolean(), defaultTaxRate: percent, defaultHsn: str(12), defaultPaymentTerms: count, enforceCreditLimit: z.boolean(), invoiceTerms: str(1000), quotationTerms: str(1000) }).partial(),
  payroll: z.object({ workDaysPerMonth: z.number().min(1).max(31), hoursPerDay: z.number().min(1).max(24), overtimeMultiplier: z.number().min(0).max(5), payDay: z.number().int().min(1).max(28), paidLeave: z.boolean() }).partial(),
}).partial();

export const permissionsSchema = z.object({ role: z.enum(EDITABLE_ROLES), permissions: z.partialRecord(z.enum(MODULES), z.array(z.enum(ACTIONS)).max(ACTIONS.length)) });
export { objectId };
