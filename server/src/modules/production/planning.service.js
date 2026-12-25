import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { addDays, dayKey, zonedStart } from "../../../../shared/format.js";
import { machineTime } from "../../../../shared/billing.js";
import { Design } from "../design/design.model.js";
import { Machine, MachineMaintenance } from "../machine/machine.model.js";
import { ProductionOrder, STAGES } from "../order/order.model.js";
import { setStage } from "../order/order.stage.js";
import { ProductionAssignment, ProductionRecord } from "./production.model.js";

const DONE = ["dispatched", "invoiced", "closed", "cancelled"];
export const assignments = crudService(ProductionAssignment, { filters: ["machineId", "orderId", "status"], search: ["title"], populate: [["orderId", "number priority dueDay partyId"], ["machineId", "code name heads"], "operatorIds"], sort: "plannedStart",
  hooks: { filter: (ctx, where, q) => { if (/^\d{4}-\d{2}-\d{2}$/.test(q.start || "") && /^\d{4}-\d{2}-\d{2}$/.test(q.end || "")) { where.plannedStart = { $lt: zonedStart(addDays(q.end, 1), ctx.tz) }; where.plannedEnd = { $gt: zonedStart(q.start, ctx.tz) }; } } } });

// Real efficiency of each machine over the last 30 days; the owner's default until there is history
export const efficiencies = async (ctx) => {
  const rows = await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, status: "active", day: { $gte: addDays(ctx.today(), -30) } } }, { $group: { _id: "$machineId", stitches: { $sum: "$machineStitches" }, minutes: { $sum: "$totalMinutes" } } }]);
  return new Map(rows.filter((r) => r.minutes > 120).map((r) => [String(r._id), r.stitches / r.minutes])); // machine stitches per minute, stops included
};
const minutesFor = (ctx, machine, item, qty, pace) => {
  const p = ctx.settings.production, real = pace.get(String(machine._id));
  const t = machineTime({ qty, stitchesPerPiece: item.stitchesPerPiece || 0, heads: machine.heads, rpm: machine.safeRpm, efficiency: real ? Math.min(1, Math.max(0.1, real / machine.safeRpm)) : p.defaultEfficiency, setupMinutes: p.setupMinutes });
  return { ...t, fromHistory: !!real };
};
// Work minutes are spread over the business's working minutes per day
const calendarEnd = (ctx, start, minutes) => new Date(+start + (minutes / ctx.settings.production.workMinutesPerDay) * 86400000);

const findConflicts = async (ctx, { machine, item, start, end, skipId, order }) => {
  const list = [];
  const clash = await ProductionAssignment.find(ctx.where({ machineId: machine._id, status: { $in: ["planned", "running", "paused"] }, plannedStart: { $lt: end }, plannedEnd: { $gt: start }, ...(skipId && { _id: { $ne: skipId } }) })).lean();
  clash.forEach((c) => list.push({ code: "OVERLAP", message: "Overlaps with {{name}}", params: { name: c.title } }));
  if (machine.status === "breakdown") list.push({ code: "BREAKDOWN", message: "This machine is broken down", params: {} });
  const upkeep = await MachineMaintenance.findOne(ctx.where({ machineId: machine._id, status: "scheduled", basis: "date", dueDay: { $gte: dayKey(start, ctx.tz), $lte: dayKey(end, ctx.tz) } })).lean();
  if (upkeep) list.push({ code: "MAINTENANCE", message: "Maintenance is planned in this time: {{name}}", params: { name: upkeep.title } });
  const design = item.designId ? await Design.findOne(ctx.where({ _id: item.designId })).select("stats").lean() : null;
  if (design?.stats?.colors > machine.needles) list.push({ code: "NEEDLES", message: "The design needs {{need}} colours but the machine has {{have}} needles", params: { need: design.stats.colors, have: machine.needles } });
  if (design?.stats && machine.areaWidth && machine.areaHeight && (design.stats.width > machine.areaWidth || design.stats.height > machine.areaHeight)) list.push({ code: "AREA", message: "The design is larger than the embroidery area", params: {} });
  if (order.dueDay && dayKey(end, ctx.tz) > order.dueDay) list.push({ code: "LATE", message: "This finishes after the due date", params: {} });
  return list;
};
const load = async (ctx, d) => {
  const order = await ProductionOrder.findOne(ctx.where({ _id: d.orderId }, "branchId")), item = order?.items.id(d.itemId), machine = await Machine.findOne(ctx.where({ _id: d.machineId, archived: false }, "branchId")).lean();
  if (!item || !machine) throw new ApiError(400, "Choose an order, a line and a machine");
  return { order, item, machine };
};
const refuse = (conflicts) => { throw new ApiError(409, "This plan has conflicts. Check them, or save anyway.", { code: "PLAN_CONFLICT", details: { conflicts } }); };

export const createAssignment = (ctx, d) => inTransaction(async () => {
  await assertRefs(ctx, ProductionAssignment, d);
  const { order, item, machine } = await load(ctx, d);
  if ([...DONE, "on_hold"].includes(order.stage)) throw new ApiError(409, "This order is closed or on hold");
  const end = d.plannedEnd || calendarEnd(ctx, d.plannedStart, minutesFor(ctx, machine, item, d.qty, await efficiencies(ctx)).totalMinutes);
  if (end <= d.plannedStart) throw new ApiError(400, "The end must be after the start");
  const conflicts = await findConflicts(ctx, { machine, item, start: d.plannedStart, end, order });
  if (conflicts.length && !d.force) refuse(conflicts);
  const doc = await new ProductionAssignment({ ...d, plannedEnd: end, title: `${order.number} · ${item.description || item.productType}`, businessId: ctx.businessId, createdBy: ctx.userId }).save();
  if (STAGES.indexOf(order.stage) < STAGES.indexOf("assigned") && order.stage !== "on_hold") { setStage(order, "assigned", ctx.user.name); await order.save(); }
  await audit(ctx, "create", "ProductionAssignment", null, doc);
  return doc;
});
export const updateAssignment = (ctx, id, { force, ...d }) => inTransaction(async () => {
  const doc = await assignments.find(ctx, id);
  if (["done", "cancelled"].includes(doc.status)) throw new ApiError(409, "This job is finished");
  await assertRefs(ctx, ProductionAssignment, d);
  const before = doc.toObject(), length = doc.plannedEnd - doc.plannedStart;
  doc.set(d);
  const { order, item, machine } = await load(ctx, doc);
  // Dropped on another machine: the time is worked out again for its heads and speed
  if (d.machineId && String(before.machineId) !== d.machineId && !d.plannedEnd) doc.plannedEnd = calendarEnd(ctx, doc.plannedStart, minutesFor(ctx, machine, item, Math.max(1, doc.qty - doc.doneQty), await efficiencies(ctx)).totalMinutes);
  else if (d.plannedStart && !d.plannedEnd) doc.plannedEnd = new Date(+doc.plannedStart + length);
  if (doc.plannedEnd <= doc.plannedStart) throw new ApiError(400, "The end must be after the start");
  const conflicts = await findConflicts(ctx, { machine, item, start: doc.plannedStart, end: doc.plannedEnd, skipId: doc._id, order });
  if (conflicts.length && !force) refuse(conflicts);
  await doc.save();
  await audit(ctx, "update", "ProductionAssignment", before, doc);
  return doc;
});
export const setAssignmentStatus = (ctx, id, { status, delayReason }) => inTransaction(async () => {
  const doc = await assignments.find(ctx, id);
  if (doc.status === "cancelled") throw new ApiError(409, "This job is finished");
  const before = doc.toObject();
  doc.status = status;
  if (delayReason) doc.delayReason = delayReason;
  if (status === "running") { doc.actualStart ||= new Date(); doc.actualEnd = undefined; }
  if (status === "done") doc.actualEnd = new Date();
  await doc.save();
  await audit(ctx, "status", "ProductionAssignment", before, doc);
  return doc;
});

// Delivery estimate: fill the earliest free machines with the work that is left
export const estimate = async (ctx, orderId) => {
  const order = await ProductionOrder.findOne(ctx.where({ _id: orderId }, "branchId")).lean();
  if (!order) throw new ApiError(404, "Record not found");
  const machines = await Machine.find(ctx.where({ archived: false, status: { $nin: ["breakdown", "offline"] }, ...(order.branchId && { branchId: { $in: [order.branchId, null] } }) })).lean();
  if (!machines.length) return { isEstimate: true, items: [], finish: null, reason: "No machine is available" };
  const pace = await efficiencies(ctx), now = new Date();
  const busy = await ProductionAssignment.aggregate([{ $match: { businessId: ctx.businessId, status: { $in: ["planned", "running", "paused"] }, plannedEnd: { $gt: now } } }, { $group: { _id: "$machineId", until: { $max: "$plannedEnd" } } }]);
  const free = new Map(machines.map((m) => [String(m._id), new Date(Math.max(+now, +(busy.find((b) => String(b._id) === String(m._id))?.until || 0)))]));
  const items = [];
  for (const i of order.items) {
    const planned = await ProductionAssignment.find(ctx.where({ orderId, itemId: i._id, status: { $in: ["planned", "running", "paused"] } })).lean();
    const left = Math.max(0, i.qty - i.producedQty + i.rejectedQty - planned.reduce((s, a) => s + Math.max(0, a.qty - a.doneQty), 0));
    let finish = planned.reduce((m, a) => (a.plannedEnd > m ? a.plannedEnd : m), now), best = null;
    if (left > 0) {
      for (const m of machines) { const t = minutesFor(ctx, m, i, left, pace), end = calendarEnd(ctx, free.get(String(m._id)), t.totalMinutes); if (!best || end < best.end) best = { machine: { _id: m._id, code: m.code, name: m.name }, start: free.get(String(m._id)), end, minutes: Math.round(t.totalMinutes), runs: t.runs, fromHistory: t.fromHistory }; }
      free.set(String(best.machine._id), best.end);
      if (best.end > finish) finish = best.end;
    }
    items.push({ itemId: i._id, description: i.description, left, planned: planned.length, best, finish });
  }
  const finish = items.reduce((m, i) => (i.finish > m ? i.finish : m), now);
  return { isEstimate: true, items, finish, finishDay: dayKey(finish, ctx.tz), late: !!order.dueDay && dayKey(finish, ctx.tz) > order.dueDay };
};
// Where work is piling up
export const bottlenecks = async (ctx) => {
  const open = await ProductionOrder.find(ctx.where({ stage: { $nin: DONE } }, "branchId")).select("number stage stageHistory items dueDay updatedAt").lean();
  const stages = new Map();
  for (const o of open) {
    const since = o.stageHistory.at(-1)?.at || o.updatedAt, s = stages.get(o.stage) || { stage: o.stage, orders: 0, pieces: 0, hours: 0, late: 0 };
    s.orders++; s.pieces += o.items.reduce((t, i) => t + Math.max(0, i.qty - i.producedQty + i.rejectedQty), 0); s.hours += (Date.now() - since) / 3600000; if (o.dueDay && o.dueDay < ctx.today()) s.late++;
    stages.set(o.stage, s);
  }
  const pace = await efficiencies(ctx), machines = await Machine.find(ctx.where({ archived: false }, "branchId")).select("code name heads safeRpm status").sort("code").lean();
  const jobs = await ProductionAssignment.find(ctx.where({ status: { $in: ["planned", "running", "paused"] } })).lean(), byOrder = new Map(open.map((o) => [String(o._id), o]));
  const load = machines.map((m) => {
    const mine = jobs.filter((j) => String(j.machineId) === String(m._id));
    const minutes = mine.reduce((s, j) => { const item = byOrder.get(String(j.orderId))?.items.find((i) => String(i._id) === String(j.itemId)); return s + (item ? minutesFor(ctx, m, item, Math.max(0, j.qty - j.doneQty), pace).totalMinutes : 0); }, 0);
    return { ...m, jobs: mine.length, hours: Math.round(minutes / 6) / 10, days: Math.round((minutes / ctx.settings.production.workMinutesPerDay) * 10) / 10 };
  });
  const unassigned = open.flatMap((o) => o.items.map((i) => { const planned = jobs.filter((j) => String(j.itemId) === String(i._id)).reduce((s, j) => s + Math.max(0, j.qty - j.doneQty), 0); return { orderId: o._id, number: o.number, itemId: i._id, description: i.description, dueDay: o.dueDay, stitchesPerPiece: i.stitchesPerPiece, qty: Math.max(0, i.qty - i.producedQty + i.rejectedQty - planned) }; })).filter((x) => x.qty > 0);
  return { stages: [...stages.values()].map((s) => ({ ...s, hours: Math.round(s.hours / s.orders) })).sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)), machines: load, unassigned };
};
