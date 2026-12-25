import { count, dayField, objectId, optId, positive, qty, reason, str, z } from "../../core/validation.js";

const time = z.preprocess((v) => v || undefined, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 08:00").optional());
export const record = z.object({
  kind: z.enum(["production", "rework", "sample"]).default("production"), day: dayField, shiftId: optId, startAt: time, endAt: time, totalMinutes: qty.max(1440, "A shift entry can be at most 24 hours").optional(), orderId: objectId, itemId: objectId, assignmentId: optId, machineId: objectId, operatorId: optId,
  pieces: count, rejects: count.default(0), fabricUsed: qty.default(0), fabricDamage: qty.default(0), headsUsed: count.optional(), stitchesPerPiece: count.optional(), downtimeMinutes: qty.max(1440).default(0), downtimeReasonId: optId,
  headRejects: z.array(z.object({ head: count.min(1), qty: count })).max(200).optional(), materials: z.array(z.object({ itemId: objectId, warehouseId: objectId, qty: positive })).max(60).default([]), notes: str(500).optional(),
}).refine((v) => v.rejects <= v.pieces, { path: ["rejects"], message: "Rejects cannot be more than the pieces made" });
const at = z.coerce.date("Enter a valid date");
export const assignment = z.object({ orderId: objectId, itemId: objectId, machineId: objectId, qty: positive, plannedStart: at, plannedEnd: at.optional(), operatorIds: z.array(objectId).max(10).optional(), notes: str(300).optional(), force: z.boolean().optional() });
export const moveAssignment = z.object({ machineId: objectId, plannedStart: at, plannedEnd: at, qty: positive, operatorIds: z.array(objectId).max(10), delayReason: str(200), notes: str(300), force: z.boolean() }).partial();
export const assignmentStatus = z.object({ status: z.enum(["running", "paused", "done", "cancelled", "planned"]), delayReason: str(200).optional() });
export { reason };
