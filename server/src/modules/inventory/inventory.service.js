import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { ObjectId } from "../../core/model.js";
import * as ledger from "../finance/ledger.service.js";
import { createBill } from "../finance/invoice.service.js";
import * as stock from "./stock.service.js";
import { InventoryItem, InventoryTransaction, PurchaseOrder, StockLevel, Warehouse } from "./inventory.model.js";

export const items = crudService(InventoryItem, { sort: "name", search: ["name", "code", "shade"], filters: ["category", "supplierId"], populate: ["supplierId"], codePrefix: "ITM", hooks: {
  beforeArchive: async (ctx, doc) => { if (((await stock.totals(ctx, [doc._id])).get(String(doc._id))?.qty || 0) > 0) throw new ApiError(409, "This item still has stock"); },
} });
const baseList = items.list;
items.list = async (ctx, query) => {
  if (query.low === "true") {
    const have = await stock.totals(ctx);
    const all = await InventoryItem.find(items.filterFor(ctx, query)).sort("name").lean();
    const rows = all.filter((i) => i.minStock > 0 && (have.get(String(i._id))?.qty || 0) <= i.minStock).map((i) => withStock(ctx, i, have));
    return { items: rows, total: rows.length, page: 1, limit: rows.length, pages: 1 };
  }
  const page = await baseList(ctx, query);
  const have = await stock.totals(ctx, page.items.map((i) => i._id));
  page.items = page.items.map((i) => withStock(ctx, i, have));
  return page;
};
const withStock = (ctx, i, have) => {
  const s = have.get(String(i._id)) || { qty: 0, value: 0, avg: 0 };
  return { ...i, qty: s.qty, low: i.minStock > 0 && s.qty <= i.minStock, ...(ctx.can("costing") || ctx.can("purchases") ? { value: s.value, avg: s.avg } : {}) };
};
export const warehouses = crudService(Warehouse, { sort: "name", search: ["name"], populate: ["branchId"], hooks: {
  beforeArchive: async (ctx, doc) => { if (doc.isDefault || (await StockLevel.exists({ businessId: ctx.businessId, warehouseId: doc._id, qty: { $gt: 0 } }))) throw new ApiError(409, "Move the stock out of this warehouse first"); },
} });
export const movements = crudService(InventoryTransaction, { search: ["reason"], filters: ["type", "itemId", "warehouseId", "orderId"], populate: [["itemId", "name code unit"], "warehouseId", ["orderId", "number"]], dateField: "day" });
export const levels = (ctx, itemId) => StockLevel.find(ctx.where({ itemId })).populate({ path: "warehouseId", select: "name", match: { businessId: ctx.businessId } }).lean();

export const moveStock = (ctx, d) => inTransaction(async () => {
  await assertRefs(ctx, InventoryTransaction, { ...d, warehouseId: d.warehouseId });
  if (d.toWarehouseId) await warehouses.find(ctx, d.toWarehouseId);
  if (d.type === "adjustment" && !ctx.can("inventory", "approve")) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
  ledger.assertPeriod(d.day, ctx);
  const refId = new ObjectId();
  const common = { itemId: d.itemId, warehouseId: d.warehouseId, day: d.day, refType: "Stock", refId, reason: d.reason, orderId: d.orderId };
  const journal = (lines, narration) => ledger.post(ctx, { day: d.day, refType: "Stock", refId, narration, lines });
  let doc;
  if (d.type === "opening") {
    doc = await stock.move(ctx, { ...common, type: "opening", qty: d.qty, value: Math.round(d.qty * d.rate) });
    await journal([{ code: "stock", debit: doc.value }, { code: "equity", credit: doc.value }], "Opening stock");
  } else if (d.type === "adjustment") {
    const avg = (await stock.totals(ctx, [d.itemId])).get(String(d.itemId))?.avg || 0;
    doc = await stock.move(ctx, { ...common, type: "adjustment", qty: d.qty, ...(d.qty > 0 && { value: Math.round(d.qty * (d.rate ?? avg)) }) });
    await journal(doc.value > 0 ? [{ code: "stock", debit: doc.value }, { code: "wastage", credit: doc.value }] : [{ code: "wastage", debit: -doc.value }, { code: "stock", credit: -doc.value }], `Stock adjustment: ${d.reason}`);
    await stock.checkLow(ctx, [d.itemId]);
  } else if (d.type === "issue") {
    await stock.issueForJob(ctx, { items: [d], day: d.day, refType: "Stock", refId, orderId: d.orderId, reason: d.reason || "Issued to job" });
    doc = await InventoryTransaction.findOne({ businessId: ctx.businessId, refId });
  } else if (d.type === "return") {
    // Cannot give back more than the job received, and it comes back at the cost it left with
    const [used] = await InventoryTransaction.aggregate([{ $match: { businessId: ctx.businessId, orderId: new ObjectId(d.orderId), itemId: new ObjectId(d.itemId) } }, { $group: { _id: null, qty: { $sum: "$qty" }, value: { $sum: "$value" } } }]);
    if (!used || -used.qty + 1e-6 < d.qty) throw new ApiError(409, "This is more than the job received");
    doc = await stock.move(ctx, { ...common, type: "return", qty: d.qty, value: Math.round((-used.value * d.qty) / -used.qty) });
    await journal([{ code: "stock", debit: doc.value }, { code: "material", orderId: d.orderId, credit: doc.value }], "Returned from job");
  } else {
    if (d.toWarehouseId === d.warehouseId) throw new ApiError(400, "Choose two different warehouses");
    const out = await stock.move(ctx, { ...common, type: "transfer_out", qty: -d.qty });
    doc = await stock.move(ctx, { ...common, type: "transfer_in", warehouseId: d.toWarehouseId, qty: d.qty, value: -out.value });
  }
  await audit(ctx, d.type, "InventoryTransaction", null, doc);
  return doc;
});

// ---- Purchase orders and goods receipt ----
export const purchaseOrders = crudService(PurchaseOrder, { search: ["number"], filters: ["status", "supplierId", "warehouseId"], populate: ["supplierId", "warehouseId", ["lines.itemId", "name code unit hsn"]], dateField: "day" });
const poTotal = (lines) => lines.reduce((s, l) => { const a = Math.round(l.qty * l.rate); return s + a + Math.round((a * (l.taxRate || 0)) / 100); }, 0);
export const createPo = (ctx, d) => inTransaction(async () => {
  await assertRefs(ctx, PurchaseOrder, d);
  if (new Set(d.lines.map((l) => l.itemId)).size !== d.lines.length) throw new ApiError(400, "Each item can be listed once");
  const doc = await new PurchaseOrder({ ...d, number: await nextNumber(ctx, "purchase_order", d.day), total: poTotal(d.lines), businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await audit(ctx, "create", "PurchaseOrder", null, doc);
  return doc;
});
export const receive = (ctx, id, d) => inTransaction(async () => {
  const po = await purchaseOrders.find(ctx, id);
  if (["received", "cancelled"].includes(po.status)) throw new ApiError(409, "This purchase order is closed");
  ledger.assertPeriod(d.day, ctx);
  const before = po.toObject();
  const names = new Map((await InventoryItem.find(ctx.where({ _id: { $in: d.lines.map((l) => l.itemId) } })).lean()).map((i) => [String(i._id), i]));
  const billLines = [];
  for (const l of d.lines) {
    const line = po.lines.find((x) => String(x.itemId) === l.itemId);
    if (!line) throw new ApiError(400, "This item is not on the purchase order");
    if (line.receivedQty + l.qty > line.qty + 1e-6) throw new ApiError(409, "More was received than ordered");
    const amount = Math.round(l.qty * l.rate), item = names.get(l.itemId);
    await stock.move(ctx, { type: "receipt", itemId: l.itemId, warehouseId: po.warehouseId, qty: l.qty, value: amount, day: d.day, refType: "PurchaseOrder", refId: po._id });
    line.receivedQty += l.qty;
    billLines.push({ description: item.name, hsn: item.hsn, qty: l.qty, unit: item.unit, rate: l.rate, amount, taxRate: line.taxRate });
  }
  const bill = await createBill(ctx, { kind: "purchase", partyId: po.supplierId, day: d.day, dueDay: d.dueDay, supplierRef: d.supplierRef, debit: { code: "stock" }, lines: billLines });
  po.receipts.push({ day: d.day, supplierRef: d.supplierRef, invoiceId: bill?._id, lines: d.lines });
  po.status = po.lines.every((l) => l.receivedQty >= l.qty - 1e-6) ? "received" : "partial";
  await po.save();
  await audit(ctx, "receive", "PurchaseOrder", before, po);
  return po;
});
export const cancelPo = (ctx, id, reason) => inTransaction(async () => {
  const po = await purchaseOrders.find(ctx, id);
  if (po.status !== "ordered") throw new ApiError(409, "Goods were already received on this order");
  po.status = "cancelled";
  po.notes = [po.notes, reason].filter(Boolean).join(" — ");
  await po.save();
  await audit(ctx, "cancel", "PurchaseOrder", { status: "ordered" }, po);
  return po;
});
