import { count, dayField, name, objectId, optDay, optId, paise, qty, str, z } from "../../core/validation.js";
import { MACHINE_STATUSES } from "./machine.model.js";

export const machine = z.object({
  name, code: str(30).optional(), manufacturer: str().optional(), model: str().optional(), serial: str().optional(), typeId: optId, heads: count.min(1, "Must be more than zero").max(1024).optional(), needles: count.min(1, "Must be more than zero").max(1024).optional(), headSpacing: qty.optional(),
  areaWidth: qty.optional(), areaHeight: qty.optional(), maxRpm: count.max(5000).optional(), safeRpm: count.min(1, "Must be more than zero").max(5000).optional(), attachments: z.array(str(60)).max(30).optional(), price: paise.optional(), purchaseDay: optDay, installDay: optDay, lifeYears: qty.max(60).optional(), powerKw: qty.max(1000).optional(),
  branchId: optId, location: str().optional(), operators: z.array(z.object({ shiftId: objectId, employeeId: objectId })).max(20).optional(), notes: str(1000).optional(),
});
export const speeds = (v) => !v.maxRpm || !v.safeRpm || v.safeRpm <= v.maxRpm;
export const status = z.object({ status: z.enum(MACHINE_STATUSES), reasonId: optId, note: str(300).optional(), orderId: optId });
export const fault = z.object({ head: count.min(1), note: str(300).optional() });
const part = z.object({ itemId: objectId, warehouseId: objectId, qty: qty });
export const maintenance = z.object({ machineId: objectId, type: z.enum(["preventive", "breakdown", "needle", "spare_part"]), title: name, basis: z.enum(["date", "hours", "stitches"]).optional(), every: qty.optional(), dueDay: optDay, dueAt: qty.optional(), repeats: z.boolean().optional(), notes: str(1000).optional() });
export const complete = z.object({ doneDay: dayField, minutes: qty.optional(), cost: paise.optional(), accountId: optId, parts: z.array(part).max(50).optional(), solution: str(1000).optional(), doneBy: str().optional() });
