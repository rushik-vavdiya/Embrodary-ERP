import { ApiError } from "../../utils/ApiError.js";
import { oid } from "../../core/model.js";
import { FinancialTransaction } from "./finance.model.js";

// Every code belongs to one group. Machine purchases and loan principal are balance
// sheet groups, so they can never reach the profit report.
export const CODES = {
  bank: "cash", receivable: "receivable", payable: "payable", stock: "stock", fixed_asset: "asset", accumulated_depreciation: "asset", loan: "loan", equity: "equity", drawings: "equity",
  gst_output_cgst: "tax_balance", gst_output_sgst: "tax_balance", gst_output_igst: "tax_balance", gst_input: "tax_balance", salary_payable: "salary_payable", employee_advance: "advance",
  sales: "revenue", sales_return: "revenue", material: "direct", wastage: "direct", production_wages: "direct", subcontract: "direct",
  salaries: "operating", depreciation: "operating", round_off: "operating", interest: "finance", other_income: "other_income",
};
export const post = async (ctx, { lines, ...entry }) => {
  const clean = lines.filter((l) => l.debit || l.credit).map((l) => ({ debit: 0, credit: 0, ...l, group: l.group || CODES[l.code] }));
  const debit = clean.reduce((s, l) => s + l.debit, 0), credit = clean.reduce((s, l) => s + l.credit, 0);
  if (debit !== credit || clean.some((l) => !l.group || l.debit < 0 || l.credit < 0)) throw new Error(`Unbalanced entry ${entry.refType}: ${debit} / ${credit}`);
  if (!clean.length) return null;
  return new FinancialTransaction({ ...entry, lines: clean, businessId: ctx.businessId, createdBy: ctx.userId }).save();
};
export const reverse = async (ctx, refType, refId, reason, day = ctx.today()) => {
  const entries = await FinancialTransaction.find({ businessId: ctx.businessId, refType, refId, reversedBy: null, reversalOf: null });
  for (const e of entries) {
    const back = await post(ctx, {
      day, refType, refId, number: e.number, branchId: e.branchId, narration: `Reversal: ${reason}`, reversalOf: e._id,
      lines: e.toObject().lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
    });
    e.reversedBy = back._id;
    await e.save();
  }
  return entries.length;
};

const between = (from, to) => (from || to ? { day: { ...(from && { $gte: from }), ...(to && { $lte: to }) } } : {});
export const sums = async (ctx, { from, to, branchId, by, match = {} }) =>
  FinancialTransaction.aggregate([
    { $match: { ...ctx.where({}, "branchId"), ...between(from, to), ...(branchId && { branchId: oid(branchId) }) } }, { $unwind: "$lines" }, { $match: match },
    { $group: { _id: by, debit: { $sum: "$lines.debit" }, credit: { $sum: "$lines.credit" } } },
  ]);

export const profitAndLoss = async (ctx, range) => {
  const rows = await sums(ctx, { ...range, by: { group: "$lines.group", code: "$lines.code", category: "$lines.category" }, match: { "lines.group": { $in: ["revenue", "direct", "operating", "finance", "tax", "other_income"] } } });
  const lines = rows.map((r) => ({ ...r._id, amount: ["revenue", "other_income"].includes(r._id.group) ? r.credit - r.debit : r.debit - r.credit })).filter((r) => r.amount);
  const total = (g) => lines.filter((l) => l.group === g).reduce((s, l) => s + l.amount, 0);
  const revenue = total("revenue"), direct = total("direct"), operating = total("operating"), finance = total("finance"), otherIncome = total("other_income"), tax = total("tax");
  const gross = revenue - direct, operatingProfit = gross - operating;
  return { revenue, direct, grossProfit: gross, operating, operatingProfit, otherIncome, finance, tax, netProfit: operatingProfit + otherIncome - finance - tax, totalCost: direct + operating + finance + tax, lines };
};
export const accountBalances = async (ctx) => {
  const rows = await sums(ctx, { by: "$lines.accountId", match: { "lines.code": "bank" } });
  return new Map(rows.map((r) => [String(r._id), r.debit - r.credit]));
};
// plus = they owe us
export const partyBalance = async (ctx, partyId) => {
  const rows = await FinancialTransaction.aggregate([{ $match: { businessId: ctx.businessId, "lines.partyId": oid(partyId) } }, { $unwind: "$lines" }, { $match: { "lines.partyId": oid(partyId), "lines.code": { $in: ["receivable", "payable"] } } }, { $group: { _id: "$lines.code", net: { $sum: { $subtract: ["$lines.debit", "$lines.credit"] } } } }]);
  const by = Object.fromEntries(rows.map((r) => [r._id, r.net]));
  return { receivable: by.receivable || 0, payable: -(by.payable || 0), net: (by.receivable || 0) + (by.payable || 0) };
};
export const statement = async (ctx, { partyId, accountId, from, to }) => {
  const key = partyId ? "partyId" : "accountId", id = oid(partyId || accountId);
  const codes = partyId ? ["receivable", "payable"] : ["bank"];
  const entries = await FinancialTransaction.find({ businessId: ctx.businessId, [`lines.${key}`]: id, ...(to && { day: { $lte: to } }) }).sort("day createdAt").limit(20000).lean();
  let balance = 0, opening = 0;
  const rows = [];
  for (const e of entries) for (const l of e.lines) {
    if (String(l[key]) !== String(id) || !codes.includes(l.code)) continue;
    balance += l.debit - l.credit;
    if (from && e.day < from) opening = balance;
    else rows.push({ day: e.day, refType: e.refType, refId: e.refId, number: e.number, narration: e.narration, debit: l.debit, credit: l.credit, balance, reversed: !!e.reversedBy || !!e.reversalOf });
  }
  return { opening, closing: balance, rows };
};
export const assertPeriod = (day, ctx) => { if (day > ctx.today()) throw new ApiError(400, "The date cannot be in the future"); };
