import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { Challan } from "../challan/challan.model.js";
import { writeChallan } from "../challan/challan.service.js";
import { cancelBill, createBill } from "../finance/invoice.service.js";
import { assertPeriod } from "../finance/ledger.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { syncStage } from "../order/order.stage.js";
import { Subcontract } from "./subcontract.model.js";

export const jobs = crudService(Subcontract, { search: ["number", "process", "notes"], filters: ["status", "partyId", "orderId"], populate: ["partyId", ["orderId", "number"], ["receipts.invoiceId", "number balance"], ["receipts.challanId", "number"]], dateField: "day", sort: "-day -createdAt",
  view: (ctx, d) => ({ ...d, pending: Math.max(0, d.qty - d.receivedQty - d.rejectedQty), ...(!ctx.seesMoney && { rate: undefined, billed: undefined }) }) });
const load = async (ctx, d) => {
  const order = await ProductionOrder.findOne(ctx.where({ _id: d.orderId }, "branchId")), item = order?.items.id(d.itemId);
  if (!item) throw new ApiError(400, "Choose an order and a line");
  return { order, item };
};
export const issue = (ctx, { vehicle, ...d }) => inTransaction(async () => {
  await assertRefs(ctx, Subcontract, d);
  assertPeriod(d.day, ctx);
  const { order, item } = await load(ctx, d);
  if (["cancelled", "closed", "on_hold"].includes(order.stage)) throw new ApiError(409, "This order is closed or on hold");
  if (d.qty > item.qty * (1 + (ctx.settings.production.overProductionPercent || 0) / 100)) throw new ApiError(409, "This is more than the order needs. {{left}} pieces are left.", { params: { left: item.qty } });
  const doc = new Subcontract({ ...d, number: await nextNumber(ctx, "subcontract", d.day), businessId: ctx.businessId, createdBy: ctx.userId });
  const challan = await writeChallan(ctx, { kind: "subcontract_out", day: d.day, partyId: d.partyId, orderId: d.orderId, branchId: order.branchId, vehicle, subcontractId: doc._id, lines: [{ orderId: d.orderId, itemId: d.itemId, description: `${d.process} — ${item.description}`, qty: d.qty, unit: d.unit || "pcs" }] });
  doc.issueChallanId = challan._id;
  await doc.save();
  await audit(ctx, "create", "Subcontract", null, doc);
  return doc;
});
export const receive = (ctx, id, d) => inTransaction(async () => {
  const doc = await jobs.find(ctx, id);
  if (["done", "cancelled"].includes(doc.status)) throw new ApiError(409, "This job is finished");
  assertPeriod(d.day, ctx);
  if (doc.receivedQty + doc.rejectedQty + d.good + d.rejected > doc.qty + 1e-6) throw new ApiError(409, "More was received than was sent");
  const { order, item } = await load(ctx, doc), before = doc.toObject();
  const challan = await writeChallan(ctx, { kind: "subcontract_in", day: d.day, partyId: doc.partyId, partyRef: d.partyRef, orderId: doc.orderId, branchId: order.branchId, subcontractId: doc._id, lines: [{ orderId: doc.orderId, itemId: doc.itemId, description: `${doc.process} — ${item.description}`, qty: d.good + d.rejected, unit: doc.unit, note: d.note }] });
  const amount = Math.round(d.good * doc.rate); // rejected pieces are not paid
  const bill = amount ? await createBill(ctx, { kind: "subcontract", partyId: doc.partyId, day: d.day, supplierRef: d.partyRef, branchId: order.branchId, debit: { code: "subcontract", orderId: doc.orderId }, lines: [{ orderId: doc.orderId, description: `${doc.process} — ${order.number}`, qty: d.good, unit: doc.unit, rate: doc.rate, amount, taxRate: doc.taxRate }] }) : null;
  if (doc.countsAsProduction) { item.producedQty += d.good; syncStage(order); await order.save(); }
  doc.receivedQty += d.good; doc.rejectedQty += d.rejected; doc.billed += amount;
  doc.receipts.push({ day: d.day, good: d.good, rejected: d.rejected, note: d.note, invoiceId: bill?._id, challanId: challan._id });
  doc.status = doc.receivedQty + doc.rejectedQty >= doc.qty - 1e-6 ? "done" : "partial";
  await doc.save();
  await audit(ctx, "receive", "Subcontract", before, doc);
  return doc;
});
export const cancelReceipt = (ctx, id, receiptId, reason) => inTransaction(async () => {
  const doc = await jobs.find(ctx, id), r = doc.receipts.id(receiptId);
  if (!r || r.cancelled) throw new ApiError(409, "This record is already cancelled");
  const { order, item } = await load(ctx, doc), before = doc.toObject();
  if (doc.countsAsProduction) {
    if (item.producedQty - r.good < item.passedQty + item.rejectedQty + item.reworkQty) throw new ApiError(409, "These pieces were already checked. Cancel the quality check first.");
    item.producedQty -= r.good; syncStage(order); await order.save();
  }
  if (r.invoiceId) await cancelBill(ctx, r.invoiceId, reason);
  await Challan.updateOne(ctx.where({ _id: r.challanId }), { status: "cancelled", cancelReason: reason });
  r.cancelled = true;
  doc.receivedQty -= r.good; doc.rejectedQty -= r.rejected; doc.billed -= Math.round(r.good * doc.rate);
  doc.status = doc.receipts.some((x) => !x.cancelled) ? "partial" : "issued";
  await doc.save();
  await audit(ctx, "cancel_receipt", "Subcontract", before, doc);
  return doc;
});
export const cancel = (ctx, id, reason) => inTransaction(async () => {
  const doc = await jobs.find(ctx, id);
  if (doc.status !== "issued") throw new ApiError(409, "Goods were already received on this order");
  await Challan.updateOne(ctx.where({ _id: doc.issueChallanId }), { status: "cancelled", cancelReason: reason });
  doc.set({ status: "cancelled", notes: [doc.notes, reason].filter(Boolean).join(" — ") });
  await doc.save();
  await audit(ctx, "cancel", "Subcontract", { status: "issued" }, doc);
  return doc;
});
