import { count, dayField, objectId, optId, paise, str, z } from "../../core/validation.js";
import { RESPONSIBLE } from "./quality.model.js";

const defect = z.object({ defectId: objectId, qty: count.min(1, "Must be more than zero"), head: count.optional(), responsibility: z.enum(RESPONSIBLE).optional(), fileId: optId, note: str(300).optional() });
export const inspection = z.object({ day: dayField, orderId: objectId, itemId: objectId, recordId: optId, machineId: optId, operatorId: optId, passed: count, rework: count.default(0), rejected: count.default(0), defects: z.array(defect).max(50).default([]), reworkCost: paise.default(0), notes: str(1000).optional() })
  .refine((v) => v.passed + v.rework + v.rejected > 0, { path: ["passed"], message: "Enter how many pieces were checked" })
  .refine((v) => !(v.rework + v.rejected) || v.defects.length, { path: ["defects"], message: "Add at least one defect" });
