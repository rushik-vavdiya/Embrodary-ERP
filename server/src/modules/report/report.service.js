import { ApiError } from "../../utils/ApiError.js";
import { oid } from "../../core/model.js";

import { orderActuals } from "../costing/costing.service.js";
import { Expense, Invoice, Loan } from "../finance/finance.model.js";
import { ageing } from "../finance/invoice.service.js";
import * as ledger from "../finance/ledger.service.js";
import { productivity } from "../hr/hr.service.js";

import { InventoryItem, InventoryTransaction } from "../inventory/inventory.model.js";
import { totals } from "../inventory/stock.service.js";
import { Machine } from "../machine/machine.model.js";
import { performance } from "../machine/machine.service.js";
import { ProductionOrder } from "../order/order.model.js";
import { Party } from "../party/party.model.js";
import { ProductionRecord } from "../production/production.model.js";
import { QualityInspection } from "../quality/quality.model.js";

const c = (key, label, type, total) => ({ key, label, type, total });
const n = (key, label) => c(key, label, "number", true), m = (key, label) => c(key, label, "money", true);
const range = (r) => ({ $gte: r.from, $lte: r.to });
const scope = (ctx, r, extra = {}) => ({ ...ctx.where(extra, !r.branchId && "branchId"), ...(r.branchId && { branchId: oid(r.branchId) }) });
const names = async (ctx, Model, ids, field = "name") => new Map((await Model.find(ctx.where({ _id: { $in: ids.filter(Boolean) } })).select(`${field} code`).lean()).map((x) => [String(x._id), x[field]]));
const made = (ctx, r, by, sort = { _id: 1 }) => ProductionRecord.aggregate([{ $match: { ...scope(ctx, r, { status: "active" }), day: range(r) } }, { $group: { _id: by, entries: { $sum: 1 }, pieces: { $sum: "$pieces" }, good: { $sum: "$goodPieces" }, rejects: { $sum: "$rejects" }, stitches: { $sum: "$stitches" }, machineStitches: { $sum: "$machineStitches" }, runMinutes: { $sum: "$runMinutes" }, downMinutes: { $sum: "$downtimeMinutes" }, earned: { $sum: "$earned" }, materialCost: { $sum: "$materialCost" }, machineCost: { $sum: "$machineCost" }, wageCost: { $sum: "$wageCost" } } }, { $sort: sort }]);
const pct = (a, b) => (b ? (a / b) * 100 : 0);

export const REPORTS = {
  production: { label: "Production", module: "production", columns: [c("day", "Date", "date"), n("entries", "Entries"), n("pieces", "Pieces"), n("good", "Good pieces"), n("rejects", "Rejects"), n("stitches", "Stitches"), n("runMinutes", "Run minutes"), n("downMinutes", "Downtime minutes")], run: async (ctx, r) => (await made(ctx, r, "$day")).map((x) => ({ day: x._id, ...x })) },
  stitches: { label: "Stitches", module: "production", columns: [c("machine", "Machine"), n("pieces", "Pieces"), n("stitches", "Stitches"), n("machineStitches", "Machine stitches"), n("runMinutes", "Run minutes"), c("rpm", "Average RPM", "number")], run: async (ctx, r) => { const rows = await made(ctx, r, "$machineId", { stitches: -1 }), by = await names(ctx, Machine, rows.map((x) => x._id)); return rows.map((x) => ({ ...x, machine: by.get(String(x._id)), rpm: x.runMinutes ? Math.round(x.machineStitches / x.runMinutes) : 0 })); } },
  utilisation: { label: "Machine utilisation", module: "machines", columns: [c("code", "Machine"), c("name", "Name"), n("loggedMinutes", "Logged minutes"), n("runningMinutes", "Running minutes"), c("utilisation", "Utilisation", "percent"), n("pieces", "Pieces")], run: async (ctx, r) => (await performance(ctx, r)).rows },
  efficiency: { label: "Machine efficiency", module: "machines", columns: [c("code", "Machine"), c("name", "Name"), n("machineStitches", "Machine stitches"), n("runMinutes", "Run minutes"), c("efficiency", "Efficiency against rated speed", "percent")], run: async (ctx, r) => (await performance(ctx, r)).rows },
  downtime: { label: "Downtime", module: "machines", columns: [c("reason", "Reason"), c("status", "Status", "status"), n("count", "Times"), n("minutes", "Minutes")], run: async (ctx, r) => {
    const live = (await performance(ctx, r)).reasons.filter((x) => x.status !== "offline" || x.reason !== "offline");
    const entered = await ProductionRecord.aggregate([{ $match: { ...scope(ctx, r, { status: "active", downtimeMinutes: { $gt: 0 } }), day: range(r) } }, { $group: { _id: "$downtimeReason", minutes: { $sum: "$downtimeMinutes" }, count: { $sum: 1 } } }, { $sort: { minutes: -1 } }]);
    return [...entered.map((x) => ({ reason: x._id, status: "production_entry", minutes: x.minutes, count: x.count })), ...live];
  } },
  employee: { label: "Employee productivity", module: "employees", columns: [c("name", "Employee"), n("entries", "Entries"), n("pieces", "Good pieces"), n("rejects", "Rejects"), n("stitches", "Machine stitches"), c("perHour", "Pieces per hour", "number"), m("wage", "Labour cost"), c("costPerPiece", "Labour per piece", "money")], run: (ctx, r) => productivity(ctx, r) },
  material: { label: "Material use", module: "inventory", columns: [c("item", "Item"), c("category", "Category", "status"), c("unit", "Unit"), n("used", "Used"), n("wasted", "Wastage"), m("value", "Value")], run: async (ctx, r) => {
    const rows = await InventoryTransaction.aggregate([{ $match: { businessId: ctx.businessId, day: range(r), type: { $in: ["issue", "return", "adjustment", "reversal"] } } }, { $group: { _id: "$itemId", used: { $sum: { $cond: [{ $eq: ["$type", "adjustment"] }, 0, { $multiply: ["$qty", -1] }] } }, wasted: { $sum: { $cond: [{ $and: [{ $eq: ["$type", "adjustment"] }, { $lt: ["$qty", 0] }] }, { $multiply: ["$qty", -1] }, 0] } }, value: { $sum: { $multiply: ["$value", -1] } } } }, { $sort: { value: -1 } }]);
    const items = new Map((await InventoryItem.find(ctx.where({ _id: { $in: rows.map((x) => x._id) } })).lean()).map((i) => [String(i._id), i]));
    return rows.map((x) => { const i = items.get(String(x._id)); return { ...x, item: i?.name, category: i?.category, unit: i?.unit }; });
  } },
  orders: { label: "Orders", module: "orders", columns: [c("number", "Number"), c("day", "Date", "date"), c("party", "Customer"), c("dueDay", "Due date", "date"), c("stage", "Stage", "status"), n("qty", "Quantity"), n("produced", "Produced"), n("delivered", "Delivered"), c("late", "Days late", "number"), m("amount", "Order value")], run: async (ctx, r) => {
    const list = await ProductionOrder.find({ ...scope(ctx, r), day: range(r) }).select("-snapshot").sort("day").limit(5000).lean(), by = await names(ctx, Party, list.map((o) => o.partyId)), sum = (o, k) => o.items.reduce((s, i) => s + i[k], 0);
    return list.map((o) => ({ _id: o._id, number: o.number, day: o.day, party: by.get(String(o.partyId)), dueDay: o.dueDay, stage: o.stage, qty: sum(o, "qty"), produced: sum(o, "producedQty"), delivered: sum(o, "deliveredQty"), late: o.dueDay && !["dispatched", "invoiced", "closed", "cancelled"].includes(o.stage) && o.dueDay < ctx.today() ? Math.round((Date.parse(ctx.today()) - Date.parse(o.dueDay)) / 86400000) : 0, amount: o.amount }));
  } },
  order_profit: { label: "Job-work profit", module: "costing", note: "Revenue is what was invoiced before tax. Cost is materials issued, machine running, operator wages, subcontracting, expenses booked to the order and rework. Rent and overhead are not included here.", columns: [c("number", "Order"), c("party", "Customer"), n("pieces", "Good pieces"), m("revenue", "Revenue"), m("material", "Materials"), m("machine", "Machine"), m("wages", "Wages"), m("subcontract", "Subcontracting"), m("other", "Other"), m("profit", "Profit"), c("margin", "Margin", "percent")], run: async (ctx, r) => {
    const list = await ProductionOrder.find({ ...scope(ctx, r, { stage: { $ne: "cancelled" } }), day: range(r) }).select("number partyId").sort("day").limit(2000).lean();
    if (!list.length) return [];
    const [by, act] = [await names(ctx, Party, list.map((o) => o.partyId)), await orderActuals(ctx, list.map((o) => o._id))];
    return list.map((o) => { const a = act.get(String(o._id)); return { _id: o._id, number: o.number, party: by.get(String(o.partyId)), ...a, other: a.expenses + a.rework, margin: pct(a.profit, a.revenue) }; });
  } },
  machine_profit: { label: "Profit by machine", module: "costing", note: "Work value is worked out from each order's own rate when pieces are made. It can differ from what is invoiced.", columns: [c("machine", "Machine"), n("good", "Good pieces"), m("earned", "Work value"), m("materialCost", "Materials"), m("machineCost", "Machine"), m("wageCost", "Wages"), m("profit", "Contribution")], run: async (ctx, r) => { const rows = await made(ctx, r, "$machineId", { earned: -1 }), by = await names(ctx, Machine, rows.map((x) => x._id)); return rows.map((x) => ({ ...x, machine: by.get(String(x._id)), profit: x.earned - x.materialCost - x.machineCost - x.wageCost })); } },
  customer_profit: { label: "Profit by customer", module: "costing", columns: [c("party", "Customer"), n("orders", "Orders"), m("revenue", "Revenue"), m("cost", "Cost"), m("profit", "Profit"), c("margin", "Margin", "percent")], run: async (ctx, r) => {
    const by = new Map();
    for (const o of await REPORTS.order_profit.run(ctx, r)) { const x = by.get(o.party) || { party: o.party, orders: 0, revenue: 0, cost: 0, profit: 0 }; x.orders++; x.revenue += o.revenue; x.cost += o.cost; x.profit += o.profit; by.set(o.party, x); }
    return [...by.values()].map((x) => ({ ...x, margin: pct(x.profit, x.revenue) })).sort((a, b) => b.profit - a.profit);
  } },
  revenue: { label: "Revenue", module: "invoices", columns: [c("number", "Number"), c("day", "Date", "date"), c("kind", "Type", "status"), c("party.name", "Customer"), m("taxable", "Taxable value"), m("tax", "Tax"), m("total", "Total"), m("balance", "Balance")], run: async (ctx, r) => (await Invoice.find({ ...scope(ctx, r, { status: "posted", kind: { $in: ["sale", "credit_note"] } }), day: range(r) }).sort("day number").limit(10000).lean()).map((i) => { const s = i.kind === "sale" ? 1 : -1; return { ...i, taxable: s * i.taxable, tax: s * (i.cgst + i.sgst + i.igst), total: s * i.total, balance: s * i.balance }; }) },
  expenses: { label: "Expenses", module: "expenses", columns: [c("day", "Date", "date"), c("number", "Number"), c("category", "Category"), c("notes", "Notes"), m("amount", "Amount"), m("tax", "Tax"), m("total", "Total")], run: async (ctx, r) => Expense.find({ ...scope(ctx, r, { status: "posted", kind: "expense" }), day: range(r) }).sort("day").limit(10000).lean() },
  profit_and_loss: { label: "Profit and loss", module: "accounts", note: "Machine purchases and loan principal are not costs, so they are not here.", columns: [c("label", "Particulars", "status"), c("amount", "Amount", "money")], run: async (ctx, r) => {
    const p = await ledger.profitAndLoss(ctx, r), part = (g) => p.lines.filter((l) => l.group === g).map((l) => ({ label: l.category || l.code, amount: l.amount }));
    return [...part("revenue"), { label: "revenue", amount: p.revenue, bold: true }, ...part("direct"), { label: "gross_profit", amount: p.grossProfit, bold: true }, ...part("operating"), { label: "operating_profit", amount: p.operatingProfit, bold: true }, ...part("other_income"), ...part("finance"), ...part("tax"), { label: "net_profit", amount: p.netProfit, bold: true }];
  } },
  monthly: { label: "Monthly summary", module: "accounts", columns: [c("month", "Month"), m("revenue", "Revenue"), m("direct", "Direct cost"), m("operating", "Operating cost"), m("other", "Interest and tax"), m("net", "Net profit")], run: async (ctx, r) => monthly(ctx, r) },
  cash_flow: { label: "Cash flow", module: "accounts", columns: [c("label", "Particulars", "status"), m("in", "Money in"), m("out", "Money out"), m("net", "Net")], run: async (ctx, r) => (await ledger.sums(ctx, { ...r, by: "$refType", match: { "lines.code": "bank" } })).map((x) => ({ label: CASH[x._id] || x._id, in: x.debit, out: x.credit, net: x.debit - x.credit })).sort((a, b) => b.net - a.net) },
  receivables: { label: "Pending payments", module: "invoices", columns: AGE("Customer"), run: (ctx, r) => ageing(ctx, "receivable", r.branchId) },
  payables: { label: "Payables", module: "invoices", columns: AGE("Supplier"), run: (ctx, r) => ageing(ctx, "payable", r.branchId) },
  gst: { label: "GST summary", module: "invoices", columns: [c("rate", "Rate", "percent"), c("kind", "Type", "status"), m("taxable", "Taxable value"), m("cgst", "CGST"), m("sgst", "SGST"), m("igst", "IGST")], run: async (ctx, r) => (await Invoice.aggregate([{ $match: { ...scope(ctx, r, { status: "posted" }), day: range(r) } }, { $unwind: "$lines" }, { $group: { _id: { kind: "$kind", rate: "$lines.taxRate" }, taxable: { $sum: "$lines.taxable" }, cgst: { $sum: "$lines.cgst" }, sgst: { $sum: "$lines.sgst" }, igst: { $sum: "$lines.igst" } } }, { $sort: { "_id.kind": -1, "_id.rate": 1 } }])).map((x) => ({ ...x, ...x._id, _id: `${x._id.kind}${x._id.rate}` })) },
  inventory: { label: "Inventory value", module: "inventory", columns: [c("code", "Code"), c("name", "Name"), c("category", "Category", "status"), n("qty", "In stock"), c("unit", "Unit"), c("minStock", "Minimum stock", "number"), c("avg", "Average cost", "money"), m("value", "Value")], run: async (ctx) => { const have = await totals(ctx); return (await InventoryItem.find(ctx.where({ archived: false })).sort("category name").lean()).map((i) => ({ ...i, ...(have.get(String(i._id)) || { qty: 0, value: 0, avg: 0 }) })); } },
  rejection: { label: "Rejection and defects", module: "quality", columns: [c("defect", "Defect type"), c("responsibility", "Responsibility", "status"), n("qty", "Pieces"), n("checks", "Quality checks")], run: async (ctx, r) => (await QualityInspection.aggregate([{ $match: { ...scope(ctx, r, { status: "active" }), day: range(r) } }, { $unwind: "$defects" }, { $group: { _id: { d: "$defects.name", r: "$defects.responsibility" }, qty: { $sum: "$defects.qty" }, checks: { $sum: 1 } } }, { $sort: { qty: -1 } }])).map((x) => ({ _id: `${x._id.d}${x._id.r}`, defect: x._id.d, responsibility: x._id.r, qty: x.qty, checks: x.checks })) },
  loans: { label: "Loans", module: "accounts", columns: [c("name", "Name"), c("lender", "Lender"), m("principal", "Loan amount"), m("outstanding", "Outstanding"), c("next", "Next EMI", "date"), c("emi", "EMI", "money")], run: async (ctx) => (await Loan.find(ctx.where({ archived: false })).lean()).map((l) => ({ ...l, next: l.schedule.find((s) => !s.paidDay)?.dueDay })) },
};
function AGE(who) { return [c("name", who), n("bills", "Bills"), m("current", "Not due"), m("d30", "1–30 days"), m("d60", "31–60 days"), m("d90", "61–90 days"), m("older", "Over 90 days"), m("total", "Total")]; }
const CASH = { Payment: "customer_and_supplier_payments", Expense: "expenses", SalaryPayment: "salaries", Advance: "staff_advances", Loan: "loans_received", LoanEmi: "loan_emi", Entry: "transfers_and_owner_money", Opening: "opening_balance" };
export const monthly = async (ctx, r) => {
  const rows = await ledger.sums(ctx, { ...r, by: { month: { $substrBytes: ["$day", 0, 7] }, group: "$lines.group" }, match: { "lines.group": { $in: ["revenue", "direct", "operating", "finance", "tax", "other_income"] } } }), by = new Map();
  for (const x of rows) {
    const k = x._id.month, a = by.get(k) || { month: k, revenue: 0, direct: 0, operating: 0, other: 0, net: 0 }, net = x.credit - x.debit;
    if (x._id.group === "revenue") a.revenue += net; else if (x._id.group === "direct") a.direct -= net; else if (x._id.group === "operating") a.operating -= net; else a.other -= net;
    a.net += net;
    by.set(k, a);
  }
  return [...by.values()].sort((a, b) => a.month.localeCompare(b.month));
};
export const list = (ctx) => Object.entries(REPORTS).filter(([, r]) => ctx.can(r.module)).map(([key, r]) => ({ key, label: r.label }));
export const run = async (ctx, key, q) => {
  const def = Object.hasOwn(REPORTS, key) && REPORTS[key];
  if (!def) throw new ApiError(404, "Record not found");
  if (!ctx.can(def.module)) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
  if (q.branchId) ctx.checkBranch(q.branchId);
  const to = q.to || ctx.today(), from = q.from || `${to.slice(0, 7)}-01`;
  if (from > to) throw new ApiError(400, "The end must be after the start");
  const columns = def.columns.filter((x) => x.type !== "money" || ctx.seesMoney || def.module === "employees" || def.module === "expenses" || def.module === "accounts" || (def.module === "inventory" && ctx.can("purchases")));
  const rows = await def.run(ctx, { from, to, branchId: q.branchId });
  return { key, title: def.label, note: def.note, columns, rows, from, to };
};

