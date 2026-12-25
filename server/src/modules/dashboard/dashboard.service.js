import { cashFlow, investment, pending, work } from "./breakdown.js";
import { ROLES } from "../../config/roles.js";
import { oid } from "../../core/model.js";
import { AuditLog } from "../../core/audit.model.js";
import { addDays } from "../../../../shared/format.js";
import { ageing } from "../finance/invoice.service.js";
import * as ledger from "../finance/ledger.service.js";
import { Attendance, Employee } from "../hr/hr.model.js";
import { Machine } from "../machine/machine.model.js";
import { performance } from "../machine/machine.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { Party } from "../party/party.model.js";
import { ProductionRecord } from "../production/production.model.js";
import { Invoice } from "../finance/finance.model.js";
import { monthly } from "../report/report.service.js";
import { items } from "../inventory/inventory.service.js";

const DONE = ["dispatched", "invoiced", "closed"];
const SUM = { pieces: { $sum: "$goodPieces" }, rejects: { $sum: "$rejects" }, stitches: { $sum: "$stitches" }, machineStitches: { $sum: "$machineStitches" } };
// Every figure is counted from the records. A section is present only when the caller may see it.
export const dashboard = async (ctx, { from, to, branchId }) => {
  const today = ctx.today();
  to ||= today; from ||= `${today.slice(0, 7)}-01`;
  if (branchId) ctx.checkBranch(branchId);
  const scope = (extra) => ({ ...ctx.where(extra, !branchId && "branchId"), ...(branchId && { branchId: oid(branchId) }) });
  const mine = ctx.role === ROLES.OPERATOR, own = mine ? { operatorId: ctx.user.employeeId || null } : {};
  const out = { from, to, today };
  if (ctx.can("production")) {
    const match = (day) => ({ ...scope({ status: "active", ...own }), day });
    const [[t], [p], daily] = [await ProductionRecord.aggregate([{ $match: match(today) }, { $group: { _id: null, ...SUM } }]), await ProductionRecord.aggregate([{ $match: match({ $gte: from, $lte: to }) }, { $group: { _id: null, ...SUM } }]), await ProductionRecord.aggregate([{ $match: match({ $gte: from, $lte: to }) }, { $group: { _id: "$day", ...SUM } }, { $sort: { _id: 1 } }])];
    const zero = { pieces: 0, rejects: 0, stitches: 0, machineStitches: 0 }, days = [];
    for (let d = from, i = 0; d <= to && d <= today && i < 400; d = addDays(d, 1), i++) days.push({ day: d, ...zero, ...daily.find((x) => x._id === d), _id: undefined });
    const breakdown = await work(ctx, match({ $gte: from, $lte: to }));
    out.production = { work: breakdown, today: t || zero, period: p || zero, daily: days, targets: { dailyPieces: ctx.settings.production.dailyPieceTarget || 0, monthlyStitches: ctx.settings.production.monthlyStitchTarget || 0 } };
    if (!mine) {
      const [thisMonth] = await ProductionRecord.aggregate([{ $match: match({ $gte: `${today.slice(0, 7)}-01`, $lte: today }) }, { $group: { _id: null, ...SUM } }]);
      out.production.month = thisMonth || zero;
      if (ctx.can("employees")) {
        const top = await ProductionRecord.aggregate([{ $match: { ...match({ $gte: from, $lte: to }), operatorId: { $ne: null } } }, { $group: { _id: "$operatorId", ...SUM } }, { $sort: { machineStitches: -1 } }, { $limit: 5 }]);
        const people = new Map((await Employee.find(ctx.where({ _id: { $in: top.map((x) => x._id) } })).select("name").lean()).map((e) => [String(e._id), e.name]));
        out.topOperators = top.map((x) => ({ name: people.get(String(x._id)), pieces: x.pieces, stitches: x.machineStitches }));
      }
    }
  }
  if (ctx.can("machines")) {
    const by = await Machine.aggregate([{ $match: scope({ archived: false }) }, { $group: { _id: "$status", n: { $sum: 1 } } }]);
    out.machines = { total: by.reduce((s, x) => s + x.n, 0), by: Object.fromEntries(by.map((x) => [x._id, x.n])) };
    if (!mine) {
      const { rows, reasons } = await performance(ctx, { from, to, branchId }), sum = (k) => rows.reduce((s, r) => s + r[k], 0), rated = rows.reduce((s, r) => s + (r.efficiency ? r.machineStitches / (r.efficiency / 100) : 0), 0);
      Object.assign(out.machines, { utilisation: sum("loggedMinutes") ? (sum("runningMinutes") / sum("loggedMinutes")) * 100 : 0, efficiency: rated ? (sum("machineStitches") / rated) * 100 : 0, top: [...rows].sort((a, b) => b.machineStitches - a.machineStitches).slice(0, 5).map((r) => ({ name: r.code, pieces: r.pieces, stitches: r.machineStitches, utilisation: r.utilisation, efficiency: r.efficiency })), downtime: reasons.slice(0, 6) });
    }
  }
  if (ctx.can("orders")) {
    const [stages, delayed, done, list] = [await ProductionOrder.aggregate([{ $match: scope({ stage: { $nin: [...DONE, "cancelled"] } }) }, { $group: { _id: "$stage", n: { $sum: 1 } } }]), await ProductionOrder.countDocuments(scope({ stage: { $nin: [...DONE, "cancelled"] }, dueDay: { $lt: today, $ne: null } })), await ProductionOrder.countDocuments(scope({ stage: { $in: DONE }, day: { $gte: from, $lte: to } })), await ProductionOrder.find(scope({ stage: { $nin: [...DONE, "cancelled"] }, dueDay: { $ne: null } })).select("number dueDay stage priority partyId").sort("dueDay").limit(6).lean()];
    const names = new Map((await Party.find(ctx.where({ _id: { $in: list.map((o) => o.partyId) } })).select("name").lean()).map((p) => [String(p._id), p.name]));
    out.orders = { pending: stages.reduce((s, x) => s + x.n, 0), delayed, done, stages: stages.map((s) => ({ stage: s._id, count: s.n })), due: list.map((o) => ({ ...o, party: names.get(String(o.partyId)) })) };
  }
  if (ctx.can("employees")) {
    const people = await Employee.find(scope({ archived: false })).select("_id").lean();
    out.staff = { total: people.length, present: await Attendance.countDocuments(ctx.where({ day: today, status: { $in: ["present", "half_day"] }, employeeId: { $in: people.map((p) => p._id) } })) };
  }
  if (ctx.can("accounts")) {
    const { lines, ...pl } = await ledger.profitAndLoss(ctx, { from, to, branchId });
    const costs = lines.filter((l) => !["revenue", "other_income"].includes(l.group)).map((l) => ({ name: l.category || l.code, group: l.group, amount: l.amount })).sort((a, b) => b.amount - a.amount);
    out.money = { ...pl, costs, cash: await cashFlow(ctx, { from, to, branchId }), investment: await investment(ctx, to), pending: await pending(ctx, { from, to, branchId }), months: await monthly(ctx, { from: addDays(`${today.slice(0, 7)}-01`, -330).slice(0, 8) + "01", to: today, branchId }) };
  }
  if (ctx.can("invoices")) {
    const [a, b] = [await ageing(ctx, "receivable", branchId), await ageing(ctx, "payable", branchId)], total = (x) => x.reduce((s, r) => s + r.total, 0);
    out.dues = { receivable: total(a), overdue: total(a) - a.reduce((s, r) => s + r.current, 0), payable: total(b), top: a.slice(0, 5).map((r) => ({ partyId: r.partyId, name: r.name, total: r.total })) };
    out.topCustomers = await Invoice.aggregate([{ $match: { ...scope({ kind: "sale", status: "posted" }), day: { $gte: from, $lte: to } } }, { $group: { _id: "$partyId", name: { $last: "$party.name" }, total: { $sum: "$taxable" } } }, { $sort: { total: -1 } }, { $limit: 5 }]);
  }
  if (ctx.can("inventory")) out.lowStock = (await items.list(ctx, { low: "true" })).items.slice(0, 6).map((i) => ({ _id: i._id, name: i.name, qty: i.qty, unit: i.unit, minStock: i.minStock }));
  if (ctx.can("audit")) out.activity = await AuditLog.find(ctx.where({})).select("userName action entity label createdAt").sort("-createdAt").limit(10).lean();
  return out;
};
