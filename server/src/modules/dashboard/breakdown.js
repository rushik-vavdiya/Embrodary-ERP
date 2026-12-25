import { oid } from "../../core/model.js";
import { FinancialTransaction, Expense, Invoice, Loan } from "../finance/finance.model.js";
import * as ledger from "../finance/ledger.service.js";
import { Employee, Salary } from "../hr/hr.model.js";
import { Machine } from "../machine/machine.model.js";
import { ProductionRecord } from "../production/production.model.js";

const DATE_ROWS = 500;
const TOTALS = { pieces: { $sum: "$goodPieces" }, rejects: { $sum: "$rejects" }, stitches: { $sum: "$machineStitches" }, minutes: { $sum: "$runMinutes" }, earned: { $sum: "$earned" }, cost: { $sum: "$totalCost" } };
const ids = (list) => [...new Set(list.flat().filter(Boolean).map(String))];

// Who made what, on which machine, on which day. `match` already limits business, branch and dates.
export const work = async (ctx, match) => {
  const run = (group, extra = []) => ProductionRecord.aggregate([{ $match: match }, { $group: { _id: group, ...TOTALS, operators: { $addToSet: "$operatorId" }, machines: { $addToSet: "$machineId" }, days: { $addToSet: "$day" } } }, ...extra]);
  const [machines, people, dates] = [
    await run("$machineId"),
    await run("$operatorId"),
    await run({ day: "$day", machineId: "$machineId" }, [{ $sort: { "_id.day": -1, pieces: -1 } }, { $limit: DATE_ROWS + 1 }]),
  ];
  const codes = new Map((await Machine.find(ctx.where({ _id: { $in: ids(machines.map((m) => m._id)) } })).select("code name").lean()).map((m) => [String(m._id), m]));
  const names = ctx.can("employees") ? new Map((await Employee.find(ctx.where({ _id: { $in: ids(machines.map((m) => m.operators)) } })).select("name").lean()).map((e) => [String(e._id), e.name])) : null;
  const who = (list) => (names ? ids(list).map((id) => names.get(id)).filter(Boolean).sort() : []);
  const machine = (id) => codes.get(String(id))?.code || "";
  const figures = (r) => ({ pieces: r.pieces, rejects: r.rejects, stitches: r.stitches, hours: Math.round((r.minutes / 60) * 10) / 10, ...(ctx.seesMoney && { earned: r.earned, cost: r.cost }) });
  return {
    showNames: !!names,
    machines: machines.map((r) => ({ _id: r._id, code: machine(r._id), name: codes.get(String(r._id))?.name || "", workers: ids(r.operators).length, people: who(r.operators), days: r.days.length, ...figures(r) })).sort((a, b) => b.pieces - a.pieces),
    employees: names ? people.filter((r) => r._id).map((r) => ({ _id: r._id, name: names.get(String(r._id)) || "", machines: ids(r.machines).map(machine).sort(), days: r.days.length, ...figures(r) })).sort((a, b) => b.pieces - a.pieces) : [],
    dates: dates.slice(0, DATE_ROWS).map((r) => ({ _id: `${r._id.day}-${r._id.machineId}`, day: r._id.day, machine: machine(r._id.machineId), workers: ids(r.operators).length, people: who(r.operators), ...figures(r) })),
    moreDates: dates.length > DATE_ROWS,
  };
};

// Money that really moved in cash, bank and UPI. Cancelled entries and their reversals are left out,
// and a transfer between own accounts nets to nothing.
export const cashFlow = async (ctx, { from, to, branchId }) => {
  const entries = await FinancialTransaction.aggregate([
    { $match: { ...ctx.where({ reversedBy: null, reversalOf: null, "lines.code": "bank", refType: { $ne: "Opening" } }, "branchId"), day: { $gte: from, $lte: to }, ...(branchId && { branchId: oid(branchId) }) } },
    { $project: { refType: 1, codes: "$lines.code", net: { $sum: { $map: { input: { $filter: { input: "$lines", cond: { $eq: ["$$this.code", "bank"] } } }, in: { $subtract: ["$$this.debit", "$$this.credit"] } } } } } },
  ]);
  const kind = ({ refType, codes, net }) => {
    if (refType === "Payment") return net > 0 ? "from_customers" : "to_suppliers";
    if (refType === "Expense") return codes.includes("fixed_asset") ? "machines_bought" : "expenses_paid";
    if (refType === "Entry") return codes.includes("equity") ? "owner_put_in" : codes.includes("drawings") ? "owner_took_out" : "other_income";
    return { SalaryPayment: "salaries_paid", Advance: "staff_advances", Loan: "loans_received", LoanEmi: "loan_emi" }[refType] || "other";
  };
  const by = new Map();
  for (const e of entries) if (e.net) {
    const key = kind(e), row = by.get(key) || { key, in: 0, out: 0 };
    if (e.net > 0) row.in += e.net; else row.out -= e.net;
    by.set(key, row);
  }
  const rows = [...by.values()].sort((a, b) => b.in + b.out - a.in - a.out), total = (k) => rows.reduce((s, r) => s + r[k], 0);
  const balance = [...(await ledger.accountBalances(ctx)).values()].reduce((s, v) => s + v, 0);
  return { rows, in: total("in"), out: total("out"), balance };
};

// Money put into the business from the start up to `to`. It is for the whole business, not one branch.
export const investment = async (ctx, to) => {
  const rows = await ledger.sums(ctx, { to, by: "$lines.code", match: { "lines.code": { $in: ["equity", "drawings", "fixed_asset"] } } });
  const net = (code) => { const r = rows.find((x) => x._id === code); return r ? r.debit - r.credit : 0; };
  const loans = await Loan.find(ctx.where({ startDay: { $lte: to } })).select("principal outstanding").lean(), sum = (k) => loans.reduce((s, l) => s + l[k], 0);
  const ownerIn = -net("equity"), ownerOut = net("drawings"), loanTaken = sum("principal");
  const { netProfit } = await ledger.profitAndLoss(ctx, { to });
  return { ownerIn, ownerOut, loanTaken, loanLeft: sum("outstanding"), total: ownerIn - ownerOut + loanTaken, machinesBought: net("fixed_asset"), profitSoFar: netProfit };
};

// Things that are recorded but not yet in the profit figure, or have no proof
export const pending = async (ctx, { from, to, branchId }) => {
  const scope = { ...(branchId && { branchId: oid(branchId) }) };
  const one = async (Model, match, field) => { const [r] = await Model.aggregate([{ $match: match }, { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: field } } }]); return { count: r?.count || 0, amount: r?.amount || 0 }; };
  const where = (extra) => ({ ...ctx.where(extra, !branchId && "branchId"), ...scope });
  return {
    ...(ctx.can("invoices") && { draftInvoices: await one(Invoice, where({ kind: "sale", status: "draft", day: { $gte: from, $lte: to } }), "$total") }),
    ...(ctx.can("payroll") && { draftSalaries: await one(Salary, ctx.where({ status: "draft", month: { $gte: from.slice(0, 7), $lte: to.slice(0, 7) } }), "$net") }),
    ...(ctx.can("expenses") && { noBill: await one(Expense, where({ status: "posted", day: { $gte: from, $lte: to }, "bills.0": { $exists: false } }), "$total") }),
  };
};
