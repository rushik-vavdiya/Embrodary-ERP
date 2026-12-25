import { crudService } from "../../core/crud.js";
import { oid } from "../../core/model.js";
import { Party } from "../party/party.model.js";
import { ProductionOrder } from "../order/order.model.js";
import { FabricLedger } from "./challan.model.js";

const round = (v) => Math.round(v * 1000) / 1000;
// Metres this order may still use: its own fabric, plus fabric the customer sent without
// naming an order, minus what other orders already took from that common lot.
export const fabricBalance = async (ctx, partyId, orderId) => {
  const rows = await FabricLedger.aggregate([{ $match: { businessId: ctx.businessId, partyId: oid(partyId) } }, { $group: { _id: "$orderId", qty: { $sum: "$qty" } } }]);
  return round(rows.reduce((s, r) => s + (!r._id || String(r._id) === String(orderId) ? r.qty : Math.min(0, r.qty)), 0));
};
export const register = async (ctx, { partyId, from, to }) => {
  const match = { businessId: ctx.businessId, ...(partyId && { partyId: oid(partyId) }), ...((from || to) && { day: { ...(from && { $gte: from }), ...(to && { $lte: to }) } }) };
  const rows = await FabricLedger.aggregate([{ $match: match }, { $group: { _id: { p: "$partyId", o: "$orderId", t: "$type" }, qty: { $sum: "$qty" } } }]);
  const by = new Map();
  for (const r of rows) {
    const key = `${r._id.p}:${r._id.o || ""}`, row = by.get(key) || { partyId: r._id.p, orderId: r._id.o || null, received: 0, used: 0, damaged: 0, returned: 0, balance: 0 };
    row[r._id.t] = round(Math.abs(r.qty)); row.balance = round(row.balance + r.qty);
    by.set(key, row);
  }
  const list = [...by.values()];
  const parties = new Map((await Party.find(ctx.where({ _id: { $in: list.map((r) => r.partyId) } })).select("name").lean()).map((p) => [String(p._id), p.name]));
  const orders = new Map((await ProductionOrder.find(ctx.where({ _id: { $in: list.map((r) => r.orderId).filter(Boolean) } })).select("number stage").lean()).map((o) => [String(o._id), o]));
  return list.map((r) => ({ ...r, _id: `${r.partyId}${r.orderId || ""}`, party: parties.get(String(r.partyId)) || "", order: orders.get(String(r.orderId))?.number || "", stage: orders.get(String(r.orderId))?.stage || "" })).sort((a, b) => a.party.localeCompare(b.party) || a.order.localeCompare(b.order));
};
export const entries = crudService(FabricLedger, { search: ["fabric", "note"], filters: ["partyId", "orderId", "type"], populate: ["partyId", ["orderId", "number"]], dateField: "day", sort: "-day -createdAt" });
