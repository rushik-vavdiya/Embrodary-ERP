import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { oid } from "../../core/model.js";
import { assertRefs, pop } from "../../core/refs.js";
import { Attachment } from "../file/file.model.js";
import { LibraryItem } from "../library/library.model.js";
import { Machine } from "../machine/machine.model.js";
import * as ledger from "./ledger.service.js";
import { cancelBill, createBill } from "./invoice.service.js";
import { Account, Expense, FinancialTransaction, Loan } from "./finance.model.js";

// ---- Cash, bank and UPI ----
export const accounts = crudService(Account, { sort: "name", search: ["name"], hooks: {
  afterCreate: async (ctx, doc) => {
    const v = doc.openingBalance;
    if (v) await ledger.post(ctx, { day: ctx.today(), refType: "Opening", refId: doc._id, narration: `Opening balance — ${doc.name}`, lines: [{ code: "bank", accountId: doc._id, [v > 0 ? "debit" : "credit"]: Math.abs(v) }, { code: "equity", [v > 0 ? "credit" : "debit"]: Math.abs(v) }] });
  },
  beforeArchive: async (ctx, doc) => { if ((await ledger.accountBalances(ctx)).get(String(doc._id))) throw new ApiError(409, "Move the balance out before archiving this account"); },
} });
export const listAccounts = async (ctx, query) => {
  const [page, balances] = await Promise.all([accounts.list(ctx, query), ctx.can("accounts") ? ledger.accountBalances(ctx) : null]);
  // People who take payments need the account names, not the balances
  page.items = page.items.map(({ openingBalance, ...a }) => (balances ? { ...a, balance: balances.get(String(a._id)) || 0 } : a));
  return page;
};
const ENTRY = {
  transfer: (d) => [{ code: "bank", accountId: d.toAccountId, debit: d.amount }, { code: "bank", accountId: d.accountId, credit: d.amount }],
  capital: (d) => [{ code: "bank", accountId: d.accountId, debit: d.amount }, { code: "equity", credit: d.amount }],
  drawing: (d) => [{ code: "drawings", debit: d.amount }, { code: "bank", accountId: d.accountId, credit: d.amount }],
  other_income: (d) => [{ code: "bank", accountId: d.accountId, debit: d.amount }, { code: "other_income", category: d.notes, credit: d.amount }],
};
export const addEntry = (ctx, d) => inTransaction(async () => {
  for (const id of [d.accountId, d.toAccountId].filter(Boolean)) await accounts.find(ctx, id);
  if (d.type === "transfer" && (!d.toAccountId || d.toAccountId === d.accountId)) throw new ApiError(400, "Choose two different accounts");
  ledger.assertPeriod(d.day, ctx);
  const doc = await ledger.post(ctx, { day: d.day, refType: "Entry", narration: d.notes || d.type, lines: ENTRY[d.type](d) });
  doc.refId = doc._id;
  await doc.save();
  await audit(ctx, "create", "FinancialTransaction", null, doc);
  return doc;
});
export const reverseEntry = (ctx, id, reason) => inTransaction(async () => {
  const doc = await FinancialTransaction.findOne(ctx.where({ _id: id }));
  if (!doc) throw new ApiError(404, "Record not found");
  if (!["Entry", "Depreciation"].includes(doc.refType) || doc.reversedBy || doc.reversalOf) throw new ApiError(409, "Reverse this from the page that created it");
  await ledger.reverse(ctx, doc.refType, doc.refId, reason);
  if (doc.refKey) await FinancialTransaction.updateOne(ctx.where({ _id: id }), { $unset: { refKey: 1 } });
  await audit(ctx, "reverse", "FinancialTransaction", null, doc);
  return doc;
});
export const dayBook = async (ctx, { from, to, page = 1 }) => {
  const where = ctx.where({ day: { $gte: from || ctx.today(), $lte: to || ctx.today() } }, "branchId");
  const [items, total] = await Promise.all([FinancialTransaction.find(where).sort("day createdAt").skip((page - 1) * 100).limit(100).populate(pop(ctx, "lines.partyId", "lines.accountId")).lean(), FinancialTransaction.countDocuments(where)]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / 100)) };
};
// Straight-line depreciation, once per month
export const depreciate = (ctx, month) => inTransaction(async () => {
  if (month > ctx.today().slice(0, 7)) throw new ApiError(400, "The date cannot be in the future");
  if (await FinancialTransaction.exists(ctx.where({ refType: "Depreciation", refKey: month }))) throw new ApiError(409, "Depreciation for this month is already posted");
  const machines = await Machine.find(ctx.where({ archived: false, price: { $gt: 0 }, lifeYears: { $gt: 0 } })).lean();
  const lines = machines.filter((m) => !m.purchaseDay || m.purchaseDay.slice(0, 7) <= month).map((m) => ({ code: "depreciation", machineId: m._id, debit: Math.round(m.price / (m.lifeYears * 12)) }));
  const total = lines.reduce((s, l) => s + l.debit, 0);
  if (!total) throw new ApiError(400, "No machine has a price and a life in years");
  const last = `${month}-${String(new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate()).padStart(2, "0")}`;
  const doc = await ledger.post(ctx, { day: last > ctx.today() ? ctx.today() : last, refType: "Depreciation", refKey: month, narration: `Depreciation ${month}`, lines: [...lines, { code: "accumulated_depreciation", credit: total }] });
  doc.refId = doc._id;
  await doc.save();
  await audit(ctx, "create", "FinancialTransaction", null, doc);
  return doc;
});

// ---- Expenses and machine purchases ----
// A bill is the proof of an expense: a photo or PDF uploaded for this module
const checkBills = async (ctx, bills = []) => {
  const ids = [...new Set(bills.map((b) => String(b.fileId)))];
  if (ids.length && (await Attachment.countDocuments(ctx.where({ _id: { $in: ids }, module: "expenses" }))) !== ids.length) throw new ApiError(400, "A linked record was not found", { code: "BAD_REFERENCE" });
};
const proofFilter = { hooks: { filter: (ctx, where, query) => { if (["missing", "added"].includes(query.proof)) where["bills.0"] = { $exists: query.proof === "added" }; } } };
export const expenses = crudService(Expense, { ...proofFilter, search: ["number", "category", "reference", "notes"], filters: ["categoryId", "kind", "status", "machineId", "branchId"], populate: ["partyId", "accountId", "machineId"], dateField: "day", sort: "-day -createdAt", branch: true });
export const createExpense = (ctx, d) => inTransaction(async () => {
  ctx.checkBranch(d.branchId);
  await assertRefs(ctx, Expense, d);
  ledger.assertPeriod(d.day, ctx);
  await checkBills(ctx, d.bills);
  if (!d.accountId === !d.partyId) throw new ApiError(400, "Choose either the account it was paid from, or the supplier it is owed to");
  const cat = d.kind === "asset" ? null : await LibraryItem.findOne(ctx.where({ _id: d.categoryId, type: "expense_category" })).lean();
  if (d.kind !== "asset" && !cat) throw new ApiError(400, "Choose a category");
  const tax = Math.round((d.amount * (d.taxRate || 0)) / 100), total = d.amount + tax;
  const debit = d.kind === "asset" ? { code: "fixed_asset", machineId: d.machineId } : { code: `expense`, group: cat.attrs.group || "operating", category: cat.name, machineId: d.machineId, orderId: d.orderId };
  const doc = new Expense({ ...d, number: await nextNumber(ctx, "expense", d.day), category: cat?.name || "Machine purchase", group: debit.group || "asset", tax, total, businessId: ctx.businessId, createdBy: ctx.userId });
  if (d.partyId) {
    const bill = await createBill(ctx, { kind: "expense", partyId: d.partyId, day: d.day, branchId: d.branchId, supplierRef: d.reference, debit, lines: [{ description: doc.category, qty: 1, rate: d.amount, amount: d.amount, taxRate: d.taxRate || 0, orderId: d.orderId }] });
    doc.invoiceId = bill._id;
    doc.total = bill.total;
    doc.tax = bill.total - d.amount;
  } else await ledger.post(ctx, { day: d.day, refType: "Expense", refId: doc._id, number: doc.number, branchId: d.branchId, narration: `${doc.category}${d.notes ? ` — ${d.notes}` : ""}`, lines: [{ ...debit, debit: d.amount }, { code: "gst_input", debit: tax }, { code: "bank", accountId: d.accountId, credit: total }] });
  await doc.save();
  await audit(ctx, "create", "Expense", null, doc);
  return doc;
});
export const reverseExpense = (ctx, id, reason) => inTransaction(async () => {
  const doc = await expenses.find(ctx, id);
  if (doc.status === "reversed") throw new ApiError(409, "This record is already cancelled");
  const before = doc.toObject();
  if (doc.invoiceId) await cancelBill(ctx, doc.invoiceId, reason); else await ledger.reverse(ctx, "Expense", doc._id, reason);
  doc.set({ status: "reversed", reverseReason: reason });
  await doc.save();
  await audit(ctx, "reverse", "Expense", before, doc);
  return doc;
});

// Proof can be added or removed later; the money entry itself never changes
export const addBills = (ctx, id, bills) => inTransaction(async () => {
  const doc = await expenses.find(ctx, id);
  await checkBills(ctx, bills);
  const before = doc.toObject(), have = new Set(doc.bills.map((b) => String(b.fileId)));
  doc.bills.push(...bills.filter((b) => !have.has(String(b.fileId))));
  if (doc.bills.length > 5) throw new ApiError(400, "Only 5 bills can be added to one expense");
  await doc.save();
  await audit(ctx, "update", "Expense", before, doc);
  return doc;
});
export const removeBill = (ctx, id, fileId) => inTransaction(async () => {
  const doc = await expenses.find(ctx, id);
  const before = doc.toObject();
  doc.bills = doc.bills.filter((b) => String(b.fileId) !== String(fileId));
  if (doc.bills.length === before.bills.length) throw new ApiError(404, "Record not found");
  await doc.save();
  await audit(ctx, "update", "Expense", before, doc);
  return doc;
});

// ---- Loans ----
export const loans = crudService(Loan, { search: ["name", "lender"], filters: ["status"], populate: ["accountId"] });
const addMonths = (day, n) => { const [y, m, d] = day.split("-").map(Number); const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10); };
export const loanSchedule = ({ principal, annualRate, months, startDay }) => {
  const r = annualRate / 1200;
  const emi = Math.round(r ? (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1) : principal / months);
  let left = principal;
  const schedule = Array.from({ length: months }, (_, i) => {
    const interest = Math.round(left * r), last = i === months - 1;
    const part = last ? left : Math.min(left, emi - interest);
    left -= part;
    return { no: i + 1, dueDay: addMonths(startDay, i + 1), amount: part + interest, interest, principal: part };
  });
  return { emi, schedule };
};
export const createLoan = (ctx, d) => inTransaction(async () => {
  await accounts.find(ctx, d.accountId);
  ledger.assertPeriod(d.startDay, ctx);
  const doc = await new Loan({ ...d, ...loanSchedule(d), outstanding: d.principal, businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await ledger.post(ctx, { day: d.startDay, refType: "Loan", refId: doc._id, narration: `Loan received — ${doc.name}`, lines: [{ code: "bank", accountId: d.accountId, debit: d.principal }, { code: "loan", credit: d.principal }] });
  await audit(ctx, "create", "Loan", null, doc);
  return doc;
});
export const payEmi = (ctx, id, { day, accountId }) => inTransaction(async () => {
  await accounts.find(ctx, accountId);
  ledger.assertPeriod(day, ctx);
  const doc = await loans.find(ctx, id);
  const due = doc.schedule.find((s) => !s.paidDay);
  if (!due) throw new ApiError(409, "This loan is fully paid");
  due.paidDay = day;
  doc.outstanding -= due.principal;
  if (!doc.schedule.some((s) => !s.paidDay)) doc.status = "closed";
  doc.markModified("schedule");
  await doc.save();
  await ledger.post(ctx, { day, refType: "LoanEmi", refId: doc._id, narration: `EMI ${due.no} — ${doc.name}`, lines: [{ code: "loan", debit: due.principal }, { code: "interest", debit: due.interest }, { code: "bank", accountId, credit: due.amount }] });
  await audit(ctx, "pay", "Loan", null, doc);
  return doc;
});
export { oid };
