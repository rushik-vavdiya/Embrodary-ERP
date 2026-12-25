import { count, name, objectId, str, z } from "../../core/validation.js";
import { MACHINE_STATUSES } from "../machine/machine.model.js";

export const apiKey = z.object({ name, applyStatus: z.boolean().default(false), machineIds: z.array(objectId).max(500).default([]) });
const base = { eventId: str(80).min(1), machine: str(30).min(1), at: z.iso.datetime({ offset: true }) };
export const events = z.object({ events: z.array(z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("status"), status: z.enum(MACHINE_STATUSES) }), z.object({ ...base, type: z.literal("count"), stitches: count, pieces: count.optional(), rpm: count.max(5000).optional() }),
], "Invalid data")).min(1).max(500) });
