import { ApiError } from "../../utils/ApiError.js";
import { oid } from "../../core/model.js";
import { notify } from "../notification/notification.service.js";
import * as ledger from "../finance/ledger.service.js";
import { InventoryItem, InventoryTransaction, StockLevel } from "./inventory.model.js";

const round = (v) => Math.round(v * 1000) / 1000;

// The only place that changes stock. Always call inside a transaction.
// qty > 0 adds (value required), qty < 0 removes at weighted average cost.
export const move = async (ctx, { type, itemId, warehouseId, qty, value, ...rest }) => {
  const key = { businessId: ctx.businessId, itemId, warehouseId };
  const level = await StockLevel.findOneAndUpdate(key, { $setOnInsert: { qty: 0, value: 0 } }, { upsert: true, returnDocument: "after" });
  let change = value;
  if (qty < 0) {
    if (level.qty + qty < -1e-6) {
      const item = await InventoryItem.findOne({ _id: itemId, businessId: ctx.businessId }).lean();
      throw new ApiError(409, "Not enough stock of {{name}}: {{have}} left", { code: "NO_STOCK", params: { name: item?.name || "", have: round(level.qty) } });
    }
    if (change === undefined) change = level.qty + qty < 1e-6 ? -level.value : -Math.round((level.value * -qty) / level.qty);
  }
  if (level.value + change < 0) throw new ApiError(409, "This stock was already used, so it cannot be reversed");
  // The old numbers are part of the filter: a parallel change makes the transaction retry
  const next = await StockLevel.findOneAndUpdate({ ...key, qty: level.qty, value: level.value }, { qty: round(level.qty + qty), value: level.value + change }, { returnDocument: "after" });
  if (!next) throw new ApiError(409, "Stock changed at the same moment. Please try again.");
  return new InventoryTransaction({ type, itemId, warehouseId, qty, value: change, day: rest.day || ctx.today(), ...rest, businessId: ctx.businessId, createdBy: ctx.userId }).save();
};
export const reverseMoves = async (ctx, refType, refId, reason) => {
  const moves = await InventoryTransaction.find({ businessId: ctx.businessId, refType, refId, reversedBy: null, reversalOf: null });
  for (const m of moves) {
    const back = await move(ctx, { type: "reversal", itemId: m.itemId, warehouseId: m.warehouseId, qty: -m.qty, value: -m.value, refType, refId, orderId: m.orderId, reason, reversalOf: m._id });
    m.reversedBy = back._id;
    await m.save();
  }
  return moves.length;
};
// Materials used by a job: stock down, material cost up. Returns the cost in paise.
export const issueForJob = async (ctx, { items, day, refType, refId, orderId, machineId, reason }) => {
  let cost = 0;
  for (const i of items) {
    if (!(i.qty > 0)) continue;
    const t = await move(ctx, { type: "issue", itemId: i.itemId, warehouseId: i.warehouseId, qty: -i.qty, day, refType, refId, orderId, reason });
    cost += -t.value;
  }
  await ledger.post(ctx, { day, refType, refId, narration: reason || "Materials issued", lines: [{ code: "material", orderId, machineId, debit: cost }, { code: "stock", credit: cost }] });
  await checkLow(ctx, items.map((i) => i.itemId));
  return cost;
};
export const totals = async (ctx, itemIds) => {
  const rows = await StockLevel.aggregate([{ $match: { businessId: ctx.businessId, ...(itemIds && { itemId: { $in: itemIds.map(oid) } }) } }, { $group: { _id: "$itemId", qty: { $sum: "$qty" }, value: { $sum: "$value" } } }]);
  return new Map(rows.map((r) => [String(r._id), { qty: round(r.qty), value: r.value, avg: r.qty > 0 ? Math.round(r.value / r.qty) : 0 }]));
};
export const checkLow = async (ctx, ids) => {
  const items = await InventoryItem.find({ businessId: ctx.businessId, _id: { $in: ids }, minStock: { $gt: 0 }, archived: false }).lean();
  if (!items.length) return;
  const have = await totals(ctx, items.map((i) => i._id));
  for (const i of items) {
    const qty = have.get(String(i._id))?.qty || 0;
    if (qty <= i.minStock) await notify(ctx, { type: "low_stock", key: "{{name}} is low: {{qty}} {{unit}} left", params: { name: i.name, qty, unit: i.unit }, link: "/inventory", severity: "warning", dedupe: `low:${i._id}:${ctx.today()}` });
  }
};
