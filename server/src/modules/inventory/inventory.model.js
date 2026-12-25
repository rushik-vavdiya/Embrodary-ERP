import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const ITEM_CATEGORIES = ["thread", "needle", "fabric", "bobbin", "backing", "sequin", "cord", "packaging", "spare_part", "other"];
export const Warehouse = defineModel("Warehouse", { name: { type: String, required: true }, branchId: ref("Branch"), address: text, isDefault: Boolean }, { indexes: [[{ name: 1 }, { unique: true }]] });
export const InventoryItem = defineModel("InventoryItem", {
  code: text, name: { type: String, required: true, trim: true }, category: { type: String, enum: ITEM_CATEGORIES, required: true }, unit: { type: String, default: "pcs" }, libraryId: ref("LibraryItem"), shade: text, hex: text,
  minStock: num, reorderQty: num, supplierId: ref("Party"), hsn: text, taxRate: num, notes: text,
}, { indexes: [[{ code: 1 }, { unique: true }], [{ category: 1, name: 1 }]] });
// Quantity and value per item and warehouse. Average cost = value / qty.
export const StockLevel = defineModel("StockLevel", { itemId: ref("InventoryItem", { required: true }), warehouseId: ref("Warehouse", { required: true }), qty: num, value: { type: Number, default: 0 } }, { indexes: [[{ itemId: 1, warehouseId: 1 }, { unique: true }]] });
export const MOVES = ["opening", "receipt", "issue", "return", "transfer_in", "transfer_out", "adjustment", "reversal"];
export const InventoryTransaction = defineModel("InventoryTransaction", {
  type: { type: String, enum: MOVES, required: true }, day, itemId: ref("InventoryItem", { required: true }), warehouseId: ref("Warehouse", { required: true }), qty: { type: Number, required: true }, value: { type: Number, required: true }, // both signed
  refType: String, refId: ref(undefined), orderId: ref("ProductionOrder"), reason: text, reversedBy: ref("InventoryTransaction"), reversalOf: ref("InventoryTransaction"),
}, { indexes: [[{ itemId: 1, createdAt: -1 }], [{ refType: 1, refId: 1 }], [{ orderId: 1 }], [{ day: 1 }]] });
export const PurchaseOrder = defineModel("PurchaseOrder", {
  number: String, supplierId: ref("Party", { required: true }), day: { ...day, required: true }, expectedDay: day, warehouseId: ref("Warehouse", { required: true }),
  lines: [{ _id: false, itemId: ref("InventoryItem", { required: true }), qty: num, rate: money, taxRate: num, receivedQty: num }], total: money, notes: text,
  status: { type: String, enum: ["ordered", "partial", "received", "cancelled"], default: "ordered" }, receipts: [{ _id: false, day, supplierRef: text, invoiceId: ref("Invoice"), lines: [{ _id: false, itemId: ref("InventoryItem"), qty: num, rate: money }] }],
}, { indexes: [[{ number: 1 }, { unique: true }], [{ status: 1 }]] });
