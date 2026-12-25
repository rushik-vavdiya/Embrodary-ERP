import { ApiError } from "../../utils/ApiError.js";
import { ROLES } from "../../config/roles.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { calcLine } from "../../../../shared/billing.js";
import { computeCost } from "../../../../shared/costing.js";
import * as ledger from "../finance/ledger.service.js";
import { FabricLedger } from "../challan/challan.model.js";
import { fabricBalance } from "../challan/fabric.service.js";
import { Employee, Shift } from "../hr/hr.model.js";
import { issueForJob, reverseMoves } from "../inventory/stock.service.js";
import { LibraryItem } from "../library/library.model.js";
import { Machine } from "../machine/machine.model.js";
import { notify } from "../notification/notification.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { assertDesigns } from "../order/order.service.js";
import { syncStage } from "../order/order.stage.js";
import { ProductionAssignment, ProductionRecord } from "./production.model.js";

const isOperator = (ctx) => ctx.role === ROLES.OPERATOR;
export const hide = (ctx, d) => { if (!ctx.seesMoney) for (const k of ["materialCost", "machineCost", "wageCost", "totalCost", "earned"]) delete d[k]; return d; };
export const records = crudService(ProductionRecord, { search: ["number", "notes"], filters: ["orderId", "machineId", "operatorId", "shiftId", "status", "kind", "branchId"], populate: [["orderId", "number"], ["machineId", "code name"], "operatorId", "shiftId", "designId", ["materials.itemId", "name unit"]], dateField: "day", sort: "-day -createdAt", branch: true, view: hide,
  hooks: { filter: (ctx, where) => { if (isOperator(ctx)) where.operatorId = ctx.user.employeeId || null; } } }); // operators see their own work only

// "20:00" -> "08:00" is 720 minutes: a shift may end the next day
export const shiftMinutes = (start, end) => { const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3); const d = m(end) - m(start); return d > 0 ? d : d + 1440; };

const costs = (ctx, order, item, machine, r, employee) => {
  const hours = r.runMinutes / 60, base = order.snapshot.costInput, cfg = ctx.settings.payroll;
  const machineOnly = order.snapshot.costComponents.filter((c) => c.enabled && c.group === "machine" && c.basis !== "fixed");
  const machineCost = computeCost({ ...base, components: machineOnly, qty: Math.max(1, r.pieces), stitchesPerPiece: r.stitchesPerPiece, heads: machine.heads, powerKw: machine.powerKw || base.powerKw, machinePrice: machine.price || base.machinePrice, actualHours: hours }).total;
  const day = employee && { monthly: employee.wageRate / cfg.workDaysPerMonth, daily: employee.wageRate, per_shift: employee.wageRate }[employee.wageType];
  const wageCost = !employee ? 0 : employee.wageType === "per_piece" ? employee.wageRate * r.goodPieces : employee.wageType === "per_1000_stitches" ? (employee.wageRate * r.machineStitches) / 1000 : ((day || 0) / cfg.hoursPerDay) * (r.totalMinutes / 60);
  // Value of the work done, from the order's own rate. It becomes revenue only when invoiced.
  const full = calcLine({ ...item.billing, qty: item.qty, stitchesPerPiece: item.stitchesPerPiece, metres: item.metres }).total;
  return { machineCost, wageCost: Math.round(wageCost), earned: r.kind === "production" ? Math.round((full * r.goodPieces) / item.qty) : 0 };
};

// Applies one entry: order counters, stock, fabric, machine counters, ledger
const applyRecord = async (ctx, doc, input) => {
  await assertRefs(ctx, ProductionRecord, input);
  ledger.assertPeriod(input.day, ctx);
  const order = await ProductionOrder.findOne(ctx.where({ _id: input.orderId }, "branchId"));
  const item = order?.items.id(input.itemId);
  if (!item) throw new ApiError(400, "Choose an order and a line");
  if (["cancelled", "closed", "on_hold"].includes(order.stage)) throw new ApiError(409, "This order is closed or on hold");
  if (input.kind !== "sample") await assertDesigns(ctx, order, item._id);
  const machine = await Machine.findOne(ctx.where({ _id: input.machineId }, "branchId"));
  const operatorId = isOperator(ctx) ? ctx.user.employeeId : input.operatorId;
  if (isOperator(ctx) && !operatorId) throw new ApiError(409, "Your login is not linked to an employee. Ask the owner to link it.");
  const employee = operatorId ? await Employee.findOne(ctx.where({ _id: operatorId })).lean() : null;
  const shift = input.shiftId ? await Shift.findOne(ctx.where({ _id: input.shiftId })).lean() : null;
  const totalMinutes = input.totalMinutes ?? (input.startAt && input.endAt ? shiftMinutes(input.startAt, input.endAt) : shift ? shiftMinutes(shift.start, shift.end) : 0);
  if (!totalMinutes) throw new ApiError(400, "Enter the time worked or choose a shift");
  if (input.downtimeMinutes > totalMinutes) throw new ApiError(400, "Downtime cannot be more than the time worked");
  const reason = input.downtimeReasonId ? await LibraryItem.findOne(ctx.where({ _id: input.downtimeReasonId, type: "downtime" })).lean() : null;
  if (input.downtimeMinutes > 0 && !reason) throw new ApiError(400, "Choose a downtime reason");
  const headsUsed = Math.min(machine.heads, input.headsUsed || machine.heads), stitchesPerPiece = input.stitchesPerPiece || item.stitchesPerPiece || 0;
  const goodPieces = input.pieces - input.rejects, runs = Math.ceil(input.pieces / Math.max(1, headsUsed));
  const r = { ...input, operatorId, branchId: order.branchId || machine.branchId, designId: item.designId, totalMinutes, runMinutes: totalMinutes - input.downtimeMinutes, downtimeReason: reason?.name || "", headsUsed, stitchesPerPiece, goodPieces, runs, stitches: stitchesPerPiece * input.pieces, machineStitches: stitchesPerPiece * runs };

  if (input.kind === "production") {
    const limit = Math.floor(item.qty * (1 + (ctx.settings.production.overProductionPercent || 0) / 100) + 1e-6);
    if (item.producedQty - item.rejectedQty + goodPieces > limit) throw new ApiError(409, "This is more than the order needs. {{left}} pieces are left.", { code: "OVER_PRODUCTION", params: { left: Math.max(0, limit - item.producedQty + item.rejectedQty) } });
    item.producedQty += goodPieces;
  } else if (input.kind === "rework") {
    if (input.pieces > item.reworkQty) throw new ApiError(409, "Only {{left}} pieces are waiting for rework", { params: { left: item.reworkQty } });
    item.reworkQty -= input.pieces; // good pieces go back to the quality check; the rest are lost
    item.producedQty -= input.rejects;
  }
  item.machineStitches += r.machineStitches;
  syncStage(order);
  await order.save();
  machine.totalStitches += r.machineStitches;
  machine.runMinutes += r.runMinutes;
  await machine.save();
  if (input.assignmentId) {
    const a = await ProductionAssignment.findOne(ctx.where({ _id: input.assignmentId }));
    if (String(a.itemId) !== String(item._id)) throw new ApiError(400, "This job card belongs to another order line");
    a.doneQty += goodPieces;
    a.actualStart ||= new Date();
    if (a.doneQty >= a.qty) { a.status = "done"; a.actualEnd = new Date(); } else if (a.status === "planned") a.status = "running";
    await a.save();
  }
  const materialCost = await issueForJob(ctx, { items: input.materials, day: input.day, refType: "Production", refId: doc._id, orderId: order._id, machineId: machine._id, reason: `Production ${doc.number}` });
  const metres = input.fabricUsed + input.fabricDamage;
  if (metres > 0 && order.type !== "own_fabric") {
    const have = await fabricBalance(ctx, order.partyId, order._id);
    if (have + 1e-6 < metres) throw new ApiError(409, "Only {{left}} m of the customer's fabric is left for this order", { code: "NO_FABRIC", params: { left: have } });
    for (const [type, qty] of [["used", input.fabricUsed], ["damaged", input.fabricDamage]]) if (qty > 0) await new FabricLedger({ businessId: ctx.businessId, createdBy: ctx.userId, partyId: order.partyId, orderId: order._id, type, qty: -qty, day: input.day, fabric: item.fabricType || "", refType: "Production", refId: doc._id }).save();
  }
  const c = costs(ctx, order, item, machine, r, employee);
  doc.set({ ...r, ...c, materialCost, totalCost: materialCost + c.machineCost + c.wageCost });
  return { order, item };
};
const undoRecord = async (ctx, doc, reason) => {
  const order = await ProductionOrder.findOne(ctx.where({ _id: doc.orderId }));
  const item = order.items.id(doc.itemId);
  if (doc.kind === "production") {
    if (item.producedQty - doc.goodPieces < item.passedQty + item.rejectedQty + item.reworkQty) throw new ApiError(409, "These pieces were already checked. Cancel the quality check first.");
    item.producedQty -= doc.goodPieces;
  } else if (doc.kind === "rework") {
    if (item.producedQty + doc.rejects - doc.pieces < item.passedQty + item.rejectedQty + item.reworkQty) throw new ApiError(409, "These pieces were already checked. Cancel the quality check first.");
    item.reworkQty += doc.pieces; item.producedQty += doc.rejects;
  }
  item.machineStitches -= doc.machineStitches;
  syncStage(order);
  await order.save();
  await Machine.updateOne(ctx.where({ _id: doc.machineId }), { $inc: { totalStitches: -doc.machineStitches, runMinutes: -doc.runMinutes } });
  if (doc.assignmentId) {
    const a = await ProductionAssignment.findOne(ctx.where({ _id: doc.assignmentId }));
    if (a) { a.doneQty = Math.max(0, a.doneQty - doc.goodPieces); if (a.status === "done" && a.doneQty < a.qty) { a.status = "running"; a.actualEnd = undefined; } await a.save(); }
  }
  await reverseMoves(ctx, "Production", doc._id, reason);
  await ledger.reverse(ctx, "Production", doc._id, reason);
  const fabric = await FabricLedger.find(ctx.where({ refType: "Production", refId: doc._id, reversed: { $ne: true } }));
  for (const f of fabric) { await new FabricLedger({ businessId: ctx.businessId, createdBy: ctx.userId, partyId: f.partyId, orderId: f.orderId, type: f.type, qty: -f.qty, day: ctx.today(), fabric: f.fabric, refType: "Production", refId: doc._id, reversed: true, note: reason }).save(); f.reversed = true; await f.save(); }
};

export const createRecord = async (ctx, input) => {
  const { doc, order } = await inTransaction(async () => {
    const doc = new ProductionRecord({ businessId: ctx.businessId, createdBy: ctx.userId, day: input.day, orderId: input.orderId, itemId: input.itemId, machineId: input.machineId, number: await nextNumber(ctx, "production", input.day) });
    const { order } = await applyRecord(ctx, doc, input);
    await doc.save();
    await audit(ctx, "create", "ProductionRecord", null, doc);
    return { doc, order };
  });
  await checkTarget(ctx, doc.day);
  return hide(ctx, { ...doc.toObject(), orderStage: order.stage });
};
// Editing = undo everything the entry did, then apply it again with the new values
export const updateRecord = (ctx, id, input) => inTransaction(async () => {
  const doc = await records.find(ctx, id);
  if (isOperator(ctx) && String(doc.operatorId) !== String(ctx.user.employeeId)) throw new ApiError(404, "Record not found");
  if (doc.status !== "active") throw new ApiError(409, "This record is already cancelled");
  const before = doc.toObject();
  await undoRecord(ctx, doc, "Entry corrected");
  await applyRecord(ctx, doc, input);
  doc.revision += 1;
  await doc.save();
  await audit(ctx, "update", "ProductionRecord", before, doc);
  return hide(ctx, doc.toObject());
});
export const cancelRecord = (ctx, id, reason) => inTransaction(async () => {
  const doc = await records.find(ctx, id);
  if (doc.status !== "active") throw new ApiError(409, "This record is already cancelled");
  const before = doc.toObject();
  await undoRecord(ctx, doc, reason);
  doc.set({ status: "cancelled", cancelReason: reason });
  await doc.save();
  await audit(ctx, "cancel", "ProductionRecord", before, doc);
  return hide(ctx, doc.toObject());
});
const checkTarget = async (ctx, day) => {
  const target = ctx.settings.production.dailyPieceTarget;
  if (!target || day !== ctx.today()) return;
  const [sum] = await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, day, status: "active" } }, { $group: { _id: null, n: { $sum: "$goodPieces" } } }]);
  if (sum?.n >= target) await notify(ctx, { type: "target_reached", key: "Today's target of {{target}} pieces is reached", params: { target }, link: "/production", severity: "success", dedupe: `target:${day}` });
};
export { shiftMinutes as durationOf };
