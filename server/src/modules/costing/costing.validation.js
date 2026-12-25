import { count, name, optDay, optId, paise, percent, qty, str, z } from "../../core/validation.js";
import { component } from "../business/business.validation.js";
import { billing } from "../order/order.validation.js";

const input = z.object({ qty: count.min(1, "Must be more than zero"), stitchesPerPiece: qty, heads: count.min(1, "Must be more than zero"), rpm: count.min(1, "Must be more than zero"), efficiency: z.number().min(0.05).max(1), setupMinutes: qty, metresPerPiece: qty, metres: qty.optional(), sequinsPerPiece: qty, topMPer1000: qty, bobbinMPer1000: qty, powerKw: qty, machinePrice: paise, machineLifeHours: qty, needleLife: qty, shiftHours: qty, targetMargin: percent, billing: billing.nullish() }).partial().required({ qty: true, stitchesPerPiece: true });
export const compute = z.object({ input, components: z.array(component).min(1).max(60).optional() });
export const sheet = compute.extend({ name, day: optDay, partyId: optId, designId: optId, orderId: optId, notes: str(1000).optional() });
