import QRCode from "qrcode";
import { ApiError } from "../../utils/ApiError.js";
import { env } from "../../config/env.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { crudService } from "../../core/crud.js";
import { oid } from "../../core/model.js";
import { assertRefs } from "../../core/refs.js";
import { addDays, zonedStart } from "../../../../shared/format.js";
import { createExpense } from "../finance/account.service.js";
import { issueForJob } from "../inventory/stock.service.js";
import { LibraryItem } from "../library/library.model.js";
import { notify } from "../notification/notification.service.js";
import { ProductionAssignment, ProductionRecord } from "../production/production.model.js";
import { Machine, MachineMaintenance, MachineStatusLog } from "./machine.model.js";

const checkSpeed = (max, safe) => { if (safe > max) throw new ApiError(400, "The safe speed cannot be more than the maximum speed", { errors: [{ field: "safeRpm", message: "The safe speed cannot be more than the maximum speed" }] }); };
export const machines = crudService(Machine, { sort: "code", search: ["name", "code", "manufacturer", "model", "location"], filters: ["status", "branchId", "typeId"], populate: ["typeId", "branchId", "operators.employeeId", "operators.shiftId"], branch: true, codePrefix: "M",
  view: (ctx, d) => { if (!ctx.seesMoney) delete d.price; return d; },
  hooks: {
    beforeCreate: (ctx, d) => checkSpeed(d.maxRpm ?? 1000, d.safeRpm ?? 750),
    beforeUpdate: (ctx, doc, d) => checkSpeed(d.maxRpm ?? doc.maxRpm, d.safeRpm ?? doc.safeRpm),
    afterCreate: (ctx, doc) => new MachineStatusLog({ businessId: ctx.businessId, machineId: doc._id, status: doc.status, startedAt: doc.statusSince }).save(),
    beforeArchive: async (ctx, doc) => { if (await ProductionAssignment.exists(ctx.where({ machineId: doc._id, status: { $in: ["planned", "running", "paused"] } }))) throw new ApiError(409, "This machine still has planned jobs"); },
  } });

export const setStatus = async (ctx, id, { status, reasonId, note, orderId }, source = "manual") => {
  const { doc, before } = await inTransaction(async () => {
    const doc = await machines.find(ctx, id);
    const reason = reasonId ? await LibraryItem.findOne(ctx.where({ _id: reasonId, type: "downtime" })).lean() : null;
    if (reasonId && !reason) throw new ApiError(400, "A linked record was not found");
    await assertRefs(ctx, MachineStatusLog, { orderId });
    if (["breakdown", "maintenance", "idle"].includes(status) && !reason && !note && source === "manual") throw new ApiError(400, "Choose a reason");
    const now = new Date(), before = doc.status;
    const open = await MachineStatusLog.findOne(ctx.where({ machineId: doc._id, endedAt: null })).sort("-startedAt");
    if (open) { open.endedAt = now; open.minutes = Math.round((now - open.startedAt) / 6000) / 10; await open.save(); }
    await new MachineStatusLog({ businessId: ctx.businessId, createdBy: ctx.userId, machineId: doc._id, status, reasonId: reasonId || undefined, reason: reason?.name || "", planned: reason?.attrs?.planned, note, orderId: orderId || undefined, startedAt: now, source }).save();
    doc.set({ status, statusSince: now, statusReason: reason?.name || note || "" });
    await doc.save();
    if (status === "breakdown" && !(await MachineMaintenance.exists(ctx.where({ machineId: doc._id, type: "breakdown", status: "open" })))) await new MachineMaintenance({ businessId: ctx.businessId, createdBy: ctx.userId, machineId: doc._id, type: "breakdown", title: reason?.name || "Breakdown", status: "open", startedAt: now, notes: note }).save();
    await audit(ctx, "status", "Machine", { status: before }, { _id: doc._id, code: doc.code, status });
    return { doc, before };
  });
  if (status === "breakdown" && before !== "breakdown") await notify(ctx, { type: "breakdown", key: "{{name}} has broken down", params: { name: `${doc.code} ${doc.name}` }, link: `/machines/${doc._id}`, severity: "error" });
  return doc;
};
export const addFault = (ctx, id, d) => inTransaction(async () => {
  const doc = await machines.find(ctx, id);
  if (d.head > doc.heads) throw new ApiError(400, "This machine does not have that head");
  if (doc.headFaults.some((f) => f.head === d.head && !f.fixedAt)) throw new ApiError(409, "This head is already marked as faulty");
  doc.headFaults.push(d);
  await doc.save();
  await audit(ctx, "head_fault", "Machine", null, { _id: doc._id, code: doc.code, head: d.head, note: d.note });
  return doc;
});
export const fixFault = (ctx, id, head) => inTransaction(async () => {
  const doc = await machines.find(ctx, id);
  const f = doc.headFaults.find((x) => x.head === head && !x.fixedAt);
  if (!f) throw new ApiError(404, "Record not found");
  f.fixedAt = new Date();
  await doc.save();
  await audit(ctx, "head_fixed", "Machine", null, { _id: doc._id, code: doc.code, head });
  return doc;
});

// Time in each status, clipped to the period. Utilisation = running / (all logged time - offline).
export const statusMinutes = async (ctx, { from, to, machineId, branchId }) => {
  const start = zonedStart(from, ctx.tz), end = new Date(Math.min(+zonedStart(addDays(to, 1), ctx.tz), Date.now()));
  const ids = branchId || ctx.branchIds.length ? (await Machine.find(ctx.where({ ...(branchId && { branchId }) }, !branchId && "branchId")).select("_id").lean()).map((m) => m._id) : null;
  const logs = await MachineStatusLog.find(ctx.where({ startedAt: { $lt: end }, $or: [{ endedAt: null }, { endedAt: { $gt: start } }], ...(machineId ? { machineId } : ids && { machineId: { $in: ids } }) })).lean();
  const by = new Map(), reasons = new Map();
  for (const l of logs) {
    const minutes = Math.max(0, (Math.min(+(l.endedAt || end), +end) - Math.max(+l.startedAt, +start)) / 60000);
    const m = by.get(String(l.machineId)) || { total: 0 };
    m[l.status] = (m[l.status] || 0) + minutes; m.total += minutes;
    by.set(String(l.machineId), m);
    if (!["running"].includes(l.status) && minutes > 0) {
      const key = l.reason || l.status, r = reasons.get(key) || { reason: key, status: l.status, planned: !!l.planned, minutes: 0, count: 0 };
      r.minutes += minutes; r.count++;
      reasons.set(key, r);
    }
  }
  return { by, reasons: [...reasons.values()].map((r) => ({ ...r, minutes: Math.round(r.minutes) })).sort((a, b) => b.minutes - a.minutes) };
};
export const performance = async (ctx, { from, to, branchId, machineId }) => {
  const list = await Machine.find(ctx.where({ archived: false, ...(branchId && { branchId }), ...(machineId && { _id: machineId }) }, !branchId && "branchId")).select("code name heads safeRpm status price").sort("code").lean();
  const [{ by, reasons }, made] = [await statusMinutes(ctx, { from, to, branchId, machineId }), await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, status: "active", day: { $gte: from, $lte: to }, ...(machineId && { machineId: oid(machineId) }) } }, { $group: { _id: "$machineId", pieces: { $sum: "$goodPieces" }, rejects: { $sum: "$rejects" }, stitches: { $sum: "$stitches" }, machineStitches: { $sum: "$machineStitches" }, runMinutes: { $sum: "$runMinutes" }, downMinutes: { $sum: "$downtimeMinutes" }, earned: { $sum: "$earned" }, cost: { $sum: "$totalCost" } } }])];
  const rows = list.map((m) => {
    const t = by.get(String(m._id)) || { total: 0 }, p = made.find((x) => String(x._id) === String(m._id)) || { pieces: 0, rejects: 0, stitches: 0, machineStitches: 0, runMinutes: 0, downMinutes: 0, earned: 0, cost: 0 };
    const open = t.total - (t.offline || 0), rated = p.runMinutes * m.safeRpm;
    return { _id: m._id, code: m.code, name: m.name, status: m.status, heads: m.heads, pieces: p.pieces, rejects: p.rejects, stitches: p.stitches, machineStitches: p.machineStitches, runMinutes: Math.round(p.runMinutes), downMinutes: Math.round(p.downMinutes),
      loggedMinutes: Math.round(open), runningMinutes: Math.round(t.running || 0), utilisation: open > 0 ? ((t.running || 0) / open) * 100 : 0, efficiency: rated ? (p.machineStitches / rated) * 100 : 0, ...(ctx.seesMoney && { earned: p.earned, cost: p.cost, contribution: p.earned - p.cost }) };
  });
  return { rows, reasons };
};
export const detail = async (ctx, id) => {
  const machine = await machines.get(ctx, id);
  const to = ctx.today(), from = addDays(to, -29);
  const [history, upkeep, perf] = [await MachineStatusLog.find(ctx.where({ machineId: id })).sort("-startedAt").limit(50).lean(), await MachineMaintenance.find(ctx.where({ machineId: id, archived: false })).sort("-createdAt").limit(50).lean(), await performance(ctx, { from, to, machineId: id })];
  const heads = await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, machineId: oid(id), status: "active" } }, { $unwind: "$headRejects" }, { $group: { _id: "$headRejects.head", rejects: { $sum: "$headRejects.qty" } } }, { $sort: { _id: 1 } }]);
  return { machine, history, maintenance: upkeep, performance: perf.rows[0], downtime: perf.reasons, headRejects: heads.map((h) => ({ head: h._id, rejects: h.rejects })), from, to };
};
export const floor = async (ctx, branchId) => {
  const list = await Machine.find(ctx.where({ archived: false, ...(branchId && { branchId }) }, !branchId && "branchId")).select("code name status statusSince statusReason heads headFaults location branchId safeRpm").sort("code").lean();
  const jobs = await ProductionAssignment.find(ctx.where({ status: { $in: ["running", "planned", "paused"] }, machineId: { $in: list.map((m) => m._id) } })).sort("plannedStart").populate([{ path: "orderId", select: "number priority dueDay", match: { businessId: ctx.businessId } }]).lean();
  const today = await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, day: ctx.today(), status: "active" } }, { $group: { _id: "$machineId", pieces: { $sum: "$goodPieces" }, stitches: { $sum: "$stitches" } } }]);
  return list.map((m) => {
    const mine = jobs.filter((j) => String(j.machineId) === String(m._id)), job = mine.find((j) => j.status === "running") || mine[0], t = today.find((x) => String(x._id) === String(m._id));
    return { ...m, faults: m.headFaults.filter((f) => !f.fixedAt).length, headFaults: undefined, job: job && { _id: job._id, order: job.orderId?.number, item: job.title, qty: job.qty, doneQty: job.doneQty, status: job.status, plannedEnd: job.plannedEnd }, pieces: t?.pieces || 0, stitches: t?.stitches || 0 };
  });
};
export const qr = async (ctx, id) => {
  const m = await machines.find(ctx, id);
  const url = `${env.FRONTEND_URL}/operator?machine=${m._id}`;
  return { url, code: m.code, name: m.name, svg: await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) };
};

// ---- Maintenance ----
export const maintenance = crudService(MachineMaintenance, { search: ["title", "notes"], filters: ["machineId", "status", "type"], populate: [["machineId", "code name totalStitches runMinutes"]], sort: "status dueDay",
  hooks: { beforeCreate: async (ctx, d) => {
    d.status = d.type === "breakdown" ? "open" : "scheduled";
    if (d.status === "open") d.startedAt = new Date();
    if (d.type !== "breakdown" && (d.basis || "date") === "date" && !d.dueDay) throw new ApiError(400, "Choose the due date");
    if (["hours", "stitches"].includes(d.basis)) { const m = await machines.find(ctx, d.machineId); if (!d.dueAt) { if (!d.every) throw new ApiError(400, "Enter how often this is needed"); d.dueAt = (d.basis === "hours" ? m.runMinutes / 60 : m.totalStitches) + d.every; } }
  } } });
export const isDue = (x, machine, today) => x.status === "scheduled" && (x.basis === "date" ? x.dueDay && x.dueDay <= today : (x.basis === "hours" ? (machine?.runMinutes || 0) / 60 : machine?.totalStitches || 0) >= x.dueAt);
export const completeMaintenance = (ctx, id, d) => inTransaction(async () => {
  const doc = await maintenance.find(ctx, id);
  if (doc.status === "done") throw new ApiError(409, "This work is already finished");
  await assertRefs(ctx, MachineMaintenance, d);
  const machine = await machines.find(ctx, doc.machineId), before = doc.toObject();
  const partsCost = d.parts?.length ? await issueForJob(ctx, { items: d.parts, day: d.doneDay, refType: "Maintenance", refId: doc._id, machineId: machine._id, reason: `Parts for ${machine.code}` }) : 0;
  if (d.cost) {
    if (!d.accountId) throw new ApiError(400, "Choose the account the repair was paid from");
    const cat = await LibraryItem.findOne(ctx.where({ type: "expense_category", code: "repairs_and_maintenance" })) || await LibraryItem.findOne(ctx.where({ type: "expense_category", "attrs.group": "direct" }));
    const e = await createExpense(ctx, { kind: "expense", day: d.doneDay, categoryId: cat?._id, amount: d.cost, accountId: d.accountId, machineId: machine._id, branchId: machine.branchId, notes: `${machine.code}: ${doc.title}` });
    doc.expenseId = e._id;
  }
  doc.set({ ...d, partsCost, status: "done", minutes: d.minutes ?? (doc.startedAt ? Math.round((Date.now() - doc.startedAt) / 60000) : 0) });
  await doc.save();
  if (doc.repeats && doc.every) await new MachineMaintenance({ businessId: ctx.businessId, createdBy: ctx.userId, machineId: doc.machineId, type: doc.type, title: doc.title, basis: doc.basis, every: doc.every, repeats: true, status: "scheduled", dueDay: doc.basis === "date" ? addDays(d.doneDay, doc.every) : undefined, dueAt: doc.basis === "hours" ? machine.runMinutes / 60 + doc.every : doc.basis === "stitches" ? machine.totalStitches + doc.every : undefined }).save();
  await audit(ctx, "complete", "MachineMaintenance", before, doc);
  return doc;
});
