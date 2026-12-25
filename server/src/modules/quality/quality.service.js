import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { assertPeriod } from "../finance/ledger.service.js";
import { LibraryItem } from "../library/library.model.js";
import { notify } from "../notification/notification.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { syncStage } from "../order/order.stage.js";
import { ProductionRecord } from "../production/production.model.js";
import { QualityInspection } from "./quality.model.js";

export const inspections = crudService(QualityInspection, { search: ["number", "notes", "defects.name"], filters: ["orderId", "machineId", "operatorId", "status", "branchId"], populate: [["orderId", "number"], ["machineId", "code name"], "operatorId"], dateField: "day", sort: "-day -createdAt", branch: true });
// Pieces made but not checked yet
export const waiting = (i) => i.producedQty - i.passedQty - i.rejectedQty - i.reworkQty;
export const queue = async (ctx) => {
  const orders = await ProductionOrder.find(ctx.where({ stage: { $nin: ["closed", "cancelled"] }, "items.producedQty": { $gt: 0 } }, "branchId")).select("number items dueDay priority").sort("dueDay").lean();
  return orders.flatMap((o) => o.items.map((i) => ({ orderId: o._id, itemId: i._id, number: o.number, dueDay: o.dueDay, description: i.description, waiting: waiting(i), rework: i.reworkQty }))).filter((x) => x.waiting > 0 || x.rework > 0);
};
export const createInspection = async (ctx, d) => {
  const doc = await inTransaction(async () => {
    await assertRefs(ctx, QualityInspection, d);
    assertPeriod(d.day, ctx);
    const order = await ProductionOrder.findOne(ctx.where({ _id: d.orderId }, "branchId")), item = order?.items.id(d.itemId);
    if (!item) throw new ApiError(400, "Choose an order and a line");
    if (["cancelled", "closed"].includes(order.stage)) throw new ApiError(409, "This order is closed");
    const checked = d.passed + d.rework + d.rejected;
    if (checked > waiting(item)) throw new ApiError(409, "Only {{left}} pieces are waiting to be checked", { params: { left: waiting(item) } });
    const source = d.recordId ? await ProductionRecord.findOne(ctx.where({ _id: d.recordId })).lean() : null;
    const names = new Map((await LibraryItem.find(ctx.where({ _id: { $in: d.defects.map((x) => x.defectId) }, type: "defect" })).lean()).map((l) => [String(l._id), l]));
    if (d.defects.some((x) => !names.has(x.defectId))) throw new ApiError(400, "A linked record was not found");
    item.passedQty += d.passed; item.reworkQty += d.rework; item.rejectedQty += d.rejected;
    syncStage(order);
    await order.save();
    const doc = await new QualityInspection({
      ...d, checked, number: await nextNumber(ctx, "quality", d.day), branchId: order.branchId, inspector: ctx.user.name, machineId: d.machineId || source?.machineId, operatorId: d.operatorId || source?.operatorId,
      defects: d.defects.map((x) => { const l = names.get(x.defectId); return { ...x, name: l.name, responsibility: x.responsibility || l.attrs?.responsibility }; }), businessId: ctx.businessId, createdBy: ctx.userId,
    }).save();
    await audit(ctx, "create", "QualityInspection", null, doc);
    return Object.assign(doc, { orderNumber: order.number });
  });
  if (d.rejected) await notify(ctx, { type: "quality_reject", key: "{{qty}} pieces were rejected on order {{number}}", params: { qty: d.rejected, number: doc.orderNumber }, link: `/orders/${d.orderId}`, severity: "warning" });
  return doc;
};
export const cancelInspection = (ctx, id, reason) => inTransaction(async () => {
  const doc = await inspections.find(ctx, id);
  if (doc.status !== "active") throw new ApiError(409, "This record is already cancelled");
  const order = await ProductionOrder.findOne(ctx.where({ _id: doc.orderId })), item = order.items.id(doc.itemId);
  if (item.passedQty - doc.passed < item.deliveredQty && ctx.settings.production.requireQcBeforeDelivery) throw new ApiError(409, "These pieces were already delivered. Cancel the challan first.");
  if (item.reworkQty < doc.rework) throw new ApiError(409, "Rework was already done on these pieces");
  item.passedQty -= doc.passed; item.reworkQty -= doc.rework; item.rejectedQty -= doc.rejected;
  syncStage(order);
  await order.save();
  const before = doc.toObject();
  doc.set({ status: "cancelled", cancelReason: reason });
  await doc.save();
  await audit(ctx, "cancel", "QualityInspection", before, doc);
  return doc;
});
