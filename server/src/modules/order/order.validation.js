import { dayField, objectId, optDay, optId, paise, percent, positive, qty, str, z } from "../../core/validation.js";
import { BILLING_METHODS } from "../../../../shared/billing.js";
import { extra } from "../party/party.validation.js";
import { ORDER_TYPES, STAGES } from "./order.model.js";

export const billing = z.object({ method: z.enum(BILLING_METHODS), rate: paise, heads: qty.optional(), frames: qty.optional(), extras: z.array(extra).max(20).optional() });
const item = z.object({ _id: optId, designId: optId, productType: str().optional(), workType: str().optional(), fabricType: str().optional(), description: str(300).optional(), qty: positive, unit: str(20).optional(), metres: qty.optional(), stitchesPerPiece: qty.optional(), billing, hsn: str(12).optional(), taxRate: percent.optional() });
const items = z.array(item).min(1, "Add at least one line").max(100);
const common = { day: dayField, type: z.enum(ORDER_TYPES), branchId: optId, notes: str(2000).optional(), items };
export const quotation = z.object({ ...common, status: z.enum(["enquiry", "draft"]).optional(), partyId: optId, prospect: z.object({ name: str(120).optional(), phone: str(20).optional() }).optional(), validTill: optDay, terms: str(2000).optional(), items: z.array(item).max(100) });
export const quotationStatus = z.object({ status: z.enum(["draft", "sent", "accepted", "rejected"]), reason: str(300).optional() });
export const convert = z.object({ partyId: optId, dueDay: optDay });
export const order = z.object({ ...common, partyId: objectId, dueDay: optDay, priority: z.enum(["low", "normal", "high", "urgent"]).optional(), customerRef: str(60).optional(), delayReason: str(300).optional() });
export const stage = z.object({ stage: z.enum([...STAGES, "on_hold", "cancelled", "resume"]), note: str(300).optional() });
