import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { assertPeriod } from "../finance/ledger.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { announceDone } from "../order/order.service.js";
import { syncStage } from "../order/order.stage.js";
import { Party } from "../party/party.model.js";
import { fabricBalance } from "./fabric.service.js";
import { Challan, FabricLedger } from "./challan.model.js";

export const challans = crudService(Challan, { search: ["number", "partyRef", "party.name", "vehicle"], filters: ["kind", "partyId", "orderId", "status", "invoiced", "branchId"], populate: ["partyId", "transporterId", ["orderId", "number"], ["lines.orderId", "number"]], dateField: "day", sort: "-day -createdAt", branch: true });

export const writeChallan = async (ctx, d) => {
  const party = await Party.findOne(ctx.where({ _id: d.partyId })).lean();
  if (!party) throw new ApiError(400, "Choose a party");
  return new Challan({ ...d, number: await nextNumber(ctx, "challan", d.day), party: { name: party.name, gstin: party.gstin, address: party.address, city: party.city, state: party.state, phone: party.phone }, businessId: ctx.businessId, createdBy: ctx.userId }).save();
};
const deliverable = (ctx, i) => (ctx.settings.production.requireQcBeforeDelivery ? i.passedQty : i.producedQty - i.rejectedQty) - i.deliveredQty;
export const readyToDeliver = async (ctx) => {
  const orders = await ProductionOrder.find(ctx.where({ stage: { $nin: ["closed", "cancelled"] }, "items.producedQty": { $gt: 0 } }, "branchId")).select("number partyId branchId dueDay items").populate({ path: "partyId", select: "name", match: { businessId: ctx.businessId } }).lean();
  return orders.flatMap((o) => o.items.map((i) => ({ orderId: o._id, itemId: i._id, number: o.number, partyId: o.partyId?._id, party: o.partyId?.name, branchId: o.branchId, dueDay: o.dueDay, description: i.description, unit: i.unit, ready: deliverable(ctx, i) }))).filter((x) => x.ready > 0);
};
export const createChallan = async (ctx, d) => {
  const { doc, done } = await inTransaction(async () => {
    ctx.checkBranch(d.branchId);
    await assertRefs(ctx, Challan, d);
    assertPeriod(d.day, ctx);
    const done = [], lines = [];
    if (d.kind === "delivery") {
      for (const l of d.lines) {
        const order = await ProductionOrder.findOne(ctx.where({ _id: l.orderId }, "branchId")), item = order?.items.id(l.itemId);
        if (!item) throw new ApiError(400, "Choose an order and a line");
        if (String(order.partyId) !== d.partyId) throw new ApiError(400, "This order belongs to another customer");
        const left = deliverable(ctx, item);
        if (l.qty > left + 1e-6) throw new ApiError(409, "Only {{left}} pieces are ready to deliver", { code: "NOT_READY", params: { left: Math.max(0, left) } });
        const was = order.stage;
        item.deliveredQty += l.qty;
        syncStage(order);
        await order.save();
        if (order.stage === "dispatched" && was !== "dispatched") done.push(order);
        lines.push({ ...l, description: l.description || item.description, unit: l.unit || item.unit });
        d.branchId ||= order.branchId;
        d.orderId ||= order._id;
      }
    } else lines.push(...d.lines.map((l) => ({ ...l, orderId: l.orderId || d.orderId, unit: "m", description: l.description || l.fabric })));
    const doc = await writeChallan(ctx, { ...d, lines });
    if (d.kind !== "delivery") for (const l of lines) {
      const sign = d.kind === "fabric_in" ? 1 : -1;
      if (sign < 0 && (await fabricBalance(ctx, d.partyId, l.orderId)) + 1e-6 < l.qty) throw new ApiError(409, "This is more fabric than the customer has left here");
      await new FabricLedger({ businessId: ctx.businessId, createdBy: ctx.userId, partyId: d.partyId, orderId: l.orderId || undefined, type: sign > 0 ? "received" : "returned", qty: sign * l.qty, day: d.day, fabric: l.fabric, refType: "Challan", refId: doc._id, note: l.note }).save();
    }
    await audit(ctx, "create", "Challan", null, doc);
    return { doc, done };
  });
  for (const o of done) await announceDone(ctx, o);
  return doc;
};
export const cancelChallan = (ctx, id, reason) => inTransaction(async () => {
  const doc = await challans.find(ctx, id);
  if (doc.status !== "posted") throw new ApiError(409, "This record is already cancelled");
  if (doc.subcontractId) throw new ApiError(409, "Cancel this from the subcontract page");
  if (doc.kind === "delivery") for (const l of doc.lines) {
    const order = await ProductionOrder.findOne(ctx.where({ _id: l.orderId })), item = order.items.id(l.itemId);
    if (item.deliveredQty - l.qty + 1e-6 < item.invoicedQty) throw new ApiError(409, "This delivery is already invoiced. Cancel the invoice first.");
    item.deliveredQty -= l.qty;
    syncStage(order);
    await order.save();
  } else {
    const rows = await FabricLedger.find(ctx.where({ refType: "Challan", refId: doc._id, reversed: false }));
    for (const f of rows) {
      if (f.qty > 0 && (await fabricBalance(ctx, f.partyId, f.orderId)) + 1e-6 < f.qty) throw new ApiError(409, "Some of this fabric was already used");
      await new FabricLedger({ businessId: ctx.businessId, createdBy: ctx.userId, partyId: f.partyId, orderId: f.orderId, type: f.type, qty: -f.qty, day: ctx.today(), fabric: f.fabric, refType: "Challan", refId: doc._id, reversed: true, note: reason }).save();
      f.reversed = true;
      await f.save();
    }
  }
  const before = doc.toObject();
  doc.set({ status: "cancelled", cancelReason: reason });
  await doc.save();
  await audit(ctx, "cancel", "Challan", before, doc);
  return doc;
});
