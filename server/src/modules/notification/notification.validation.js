import { objectId, z } from "../../core/validation.js";
import { ALERTS } from "./notification.service.js";

export const read = z.object({ ids: z.array(objectId).max(200).optional() });
export const preferences = z.object({ muted: z.array(z.enum(Object.keys(ALERTS))).max(50) });
