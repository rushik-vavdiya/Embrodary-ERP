import { dayField, name, objectId, optDay, optId, paise, percent, positive, qty, str, z } from "../../core/validation.js";
import { ITEM_CATEGORIES } from "./inventory.model.js";

export const item = z.object({ name, code: str(40).optional(), category: z.enum(ITEM_CATEGORIES), unit: str(20).min(1, "This field is required").optional(), libraryId: optId, shade: str(40).optional(), hex: z.string().regex(/^$|^#[0-9a-f]{6}$/i, "Choose a colour").optional(), minStock: qty.optional(), reorderQty: qty.optional(), supplierId: optId, hsn: str(12).optional(), taxRate: percent.optional(), notes: str(500).optional() });
export const warehouse = z.object({ name, branchId: optId, address: str(300).optional() });
export const movement = z.discriminatedUnion("type", [
  z.object({ type: z.literal("opening"), itemId: objectId, warehouseId: objectId, qty: positive, rate: paise, day: dayField }),
  z.object({ type: z.literal("adjustment"), itemId: objectId, warehouseId: objectId, qty: z.number("Enter a number").min(-1e9).max(1e9).refine((v) => v !== 0, "Must not be zero"), rate: paise.optional(), reason: str(300).min(3, "Give a reason"), day: dayField }),
  z.object({ type: z.literal("issue"), itemId: objectId, warehouseId: objectId, qty: positive, orderId: objectId, reason: str(300).optional(), day: dayField }),
  z.object({ type: z.literal("return"), itemId: objectId, warehouseId: objectId, qty: positive, orderId: objectId, reason: str(300).optional(), day: dayField }),
  z.object({ type: z.literal("transfer"), itemId: objectId, warehouseId: objectId, toWarehouseId: objectId, qty: positive, reason: str(300).optional(), day: dayField }),
], "Invalid data");
export const purchaseOrder = z.object({ supplierId: objectId, day: dayField, expectedDay: optDay, warehouseId: objectId, notes: str(500).optional(), lines: z.array(z.object({ itemId: objectId, qty: positive, rate: paise, taxRate: percent.default(0) })).min(1, "Add at least one line").max(200) });
export const receive = z.object({ day: dayField, supplierRef: str(60).optional(), dueDay: optDay, lines: z.array(z.object({ itemId: objectId, qty: positive, rate: paise })).min(1, "Add at least one line").max(200) });
