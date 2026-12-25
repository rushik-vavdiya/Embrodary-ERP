import { ApiError } from "../../utils/ApiError.js";
import { crudService } from "../../core/crud.js";
import { oid } from "../../core/model.js";
import { computeCost } from "../../../../shared/costing.js";
import { FinancialTransaction } from "../finance/finance.model.js";
import { ProductionOrder } from "../order/order.model.js";
import { ProductionRecord } from "../production/production.model.js";
import { QualityInspection } from "../quality/quality.model.js";
import { CostSheet } from "./costing.model.js";

export const compute = (ctx, { input, components }) => computeCost({ ...ctx.settings.costDefaults, ...input, components: components || ctx.settings.costComponents });
const fillResult = (ctx, d) => { const r = compute(ctx, d); Object.assign(d, { components: d.components || ctx.settings.costComponents, input: { ...ctx.settings.costDefaults, ...d.input }, result: r, total: r.total, perPiece: r.perPiece }); };
// The result and the rates are saved with the sheet, so later rate changes never alter it
export const sheets = crudService(CostSheet, { populate: ["partyId", "designId", "orderId"], filters: ["partyId", "designId", "orderId"], dateField: "day", listSelect: "-components -result.lines", hooks: { beforeCreate: (ctx, d) => { d.day ||= ctx.today(); fillResult(ctx, d); }, beforeUpdate: (ctx, doc, d) => { if (d.input) fillResult(ctx, d); } } });

// What each order really earned and cost. Used by the order page and by every profit report.
export const orderActuals = async (ctx, orderIds) => {
  const ids = orderIds.map(oid), empty = () => ({ revenue: 0, earned: 0, material: 0, machine: 0, wages: 0, subcontract: 0, expenses: 0, rework: 0, minutes: 0, pieces: 0, machineStitches: 0 });
  const by = new Map(ids.map((i) => [String(i), empty()]));
  const [made, money, checks] = [
    await ProductionRecord.aggregate([{ $match: { businessId: ctx.businessId, status: "active", orderId: { $in: ids } } }, { $group: { _id: "$orderId", machine: { $sum: "$machineCost" }, wages: { $sum: "$wageCost" }, earned: { $sum: "$earned" }, minutes: { $sum: "$totalMinutes" }, pieces: { $sum: "$goodPieces" }, machineStitches: { $sum: "$machineStitches" } } }]),
    await FinancialTransaction.aggregate([{ $match: { businessId: ctx.businessId, "lines.orderId": { $in: ids } } }, { $unwind: "$lines" }, { $match: { "lines.orderId": { $in: ids } } }, { $group: { _id: { o: "$lines.orderId", c: "$lines.code" }, net: { $sum: { $subtract: ["$lines.debit", "$lines.credit"] } } } }]),
    await QualityInspection.aggregate([{ $match: { businessId: ctx.businessId, status: "active", orderId: { $in: ids } } }, { $group: { _id: "$orderId", rework: { $sum: "$reworkCost" } } }]),
  ];
  for (const { _id, ...m } of made) Object.assign(by.get(String(_id)), m);
  const FIELD = { material: "material", subcontract: "subcontract", expense: "expenses" };
  for (const m of money) { const a = by.get(String(m._id.o)); if (["sales", "sales_return"].includes(m._id.c)) a.revenue -= m.net; else if (FIELD[m._id.c]) a[FIELD[m._id.c]] += m.net; }
  for (const c of checks) by.get(String(c._id)).rework = c.rework;
  for (const a of by.values()) { a.cost = a.material + a.machine + a.wages + a.subcontract + a.expenses + a.rework; a.profit = a.revenue - a.cost; }
  return by;
};
export const estimateVsActual = async (ctx, orderId) => {
  const order = await ProductionOrder.findOne(ctx.where({ _id: orderId }, "branchId")).lean();
  if (!order) throw new ApiError(404, "Record not found");
  const s = order.snapshot, a = (await orderActuals(ctx, [orderId])).get(String(orderId)), hours = a.minutes / 60;
  const group = (g) => s.estimates.reduce((t, e) => t + (e.groups?.[g] || 0), 0);
  const estimate = { total: s.estimates.reduce((t, e) => t + e.total, 0), revenue: order.amount, hours: s.estimates.reduce((t, e) => t + e.hours, 0), groups: { material: group("material"), machine: group("machine"), labour: group("labour"), other: group("other") }, lines: s.estimates.map((e, i) => ({ item: order.items[i]?.description, ...e })) };
  const rows = [
    { key: "material", group: "material", label: "Materials used", amount: a.material, source: "Stock issued to this order" }, { key: "machine", group: "machine", label: "Machine running", amount: a.machine, source: "Real hours × the rates saved with this order" },
    { key: "wages", group: "labour", label: "Operator wages", amount: a.wages, source: "Real hours or pieces × each operator's wage" }, { key: "subcontract", group: "other", label: "Subcontracting", amount: a.subcontract, source: "Subcontractor bills" },
    { key: "expenses", group: "other", label: "Expenses on this order", amount: a.expenses, source: "Expenses booked to this order" }, { key: "rework", group: "other", label: "Rejection and rework", amount: a.rework, source: "Rework cost from quality checks" },
  ];
  // Costs nobody records per order (setup, helpers, rent, overhead) use the saved formulas with the real hours
  if (a.minutes) {
    const taken = new Set(["operator", "subcontract", "rework"]), direct = a.material + a.machine + a.wages;
    const shared = s.costComponents.filter((c) => c.enabled && !taken.has(c.key) && (c.group === "labour" || c.group === "other" || (c.group === "machine" && c.basis === "fixed")));
    const r = computeCost({ ...s.costInput, qty: Math.max(1, a.pieces), stitchesPerPiece: order.items[0].stitchesPerPiece, actualHours: hours, revenue: a.revenue || a.earned, components: [{ key: "_direct", name: "", group: "material", basis: "fixed", rate: direct }, ...shared] });
    for (const l of r.lines) if (l.key !== "_direct") rows.push({ key: l.key, group: l.group, label: l.name, amount: l.amount, source: l.formula, shared: true });
  }
  const total = rows.reduce((t, r) => t + r.amount, 0), sum = (g) => rows.filter((r) => r.group === g).reduce((t, r) => t + r.amount, 0);
  const revenue = a.revenue || a.earned;
  return { number: order.number, estimate, actual: { rows, total, groups: { material: sum("material"), machine: sum("machine"), labour: sum("labour"), other: sum("other") }, invoiced: a.revenue, earned: a.earned, revenue, basis: a.revenue ? "invoiced" : "earned", hours, pieces: a.pieces, perPiece: a.pieces ? Math.round(total / a.pieces) : 0, profit: revenue - total, margin: revenue ? ((revenue - total) / revenue) * 100 : 0 } };
};
