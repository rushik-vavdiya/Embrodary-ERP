import { count, dayField, objectId, optDay, paise, percent, positive, str, z } from "../../core/validation.js";

export const subcontract = z.object({ partyId: objectId, orderId: objectId, itemId: objectId, process: str(120).min(1, "This field is required"), day: dayField, dueDay: optDay, qty: positive, unit: str(20).optional(), rate: paise, taxRate: percent.default(0), countsAsProduction: z.boolean().default(true), notes: str(1000).optional(), vehicle: str(30).optional() });
export const receipt = z.object({ day: dayField, good: count, rejected: count.default(0), partyRef: str(60).optional(), note: str(300).optional() }).refine((v) => v.good + v.rejected > 0, { path: ["good"], message: "Must be more than zero" });
