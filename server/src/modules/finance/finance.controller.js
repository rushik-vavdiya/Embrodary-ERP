import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import { ApiError } from "../../utils/ApiError.js";
import { objectId, parse, rangeQuery, z } from "../../core/validation.js";
import * as inv from "./invoice.service.js";
import * as pay from "./payment.service.js";
import * as acc from "./account.service.js";
import * as ledger from "./ledger.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (ctx, req) => { const d = await fn(ctx, req); changed(ctx); return d; }, message, status);

const invoiceTable = crudController(inv.invoices, { title: "Invoices", columns: [col("number", "Number"), col("day", "Date", "date"), col("dueDay", "Due date", "date"), col("kind", "Type", "status"), col("party.name", "Party"), col("taxable", "Taxable value", "money", true), col("cgst", "CGST", "money", true), col("sgst", "SGST", "money", true), col("igst", "IGST", "money", true), col("total", "Total", "money", true), col("balance", "Balance", "money", true), col("status", "Status", "status")] });
export const invoices = {
  ...invoiceTable,
  create: live((c, r) => inv.createDraft(c, r.body), "Draft saved", 201), update: live((c, r) => inv.updateDraft(c, r.params.id, r.body), "Saved"),
  post: live((c, r) => inv.postInvoice(c, r.params.id), "Invoice posted"), cancel: live((c, r) => inv.cancelInvoice(c, r.params.id, r.body.reason), "Cancelled"), creditNote: live((c, r) => inv.creditNote(c, r.params.id, r.body), "Credit note created", 201),
  fromOrder: handle((c, r) => inv.linesForOrder(c, r.params.id)), ageing: handle((c, r) => inv.ageing(c, r.query.type)), remind: handle((c, r) => inv.remind(c, r.params.id), "Reminder noted"),
};
const paymentTable = crudController(pay.payments, { title: "Payments", columns: [col("number", "Number"), col("day", "Date", "date"), col("direction", "Type", "status"), col("partyId.name", "Party"), col("accountId.name", "Account"), col("mode", "Mode", "status"), col("reference", "Reference"), col("amount", "Amount", "money", true), col("unallocated", "Advance left", "money", true), col("status", "Status", "status")] });
export const payments = { ...paymentTable, create: live((c, r) => pay.create(c, r.body), "Payment saved", 201), allocate: live((c, r) => pay.allocate(c, r.params.id, r.body.allocations), "Saved"), reverse: live((c, r) => pay.reversePayment(c, r.params.id, r.body.reason), "Payment reversed") };

export const accounts = { ...crudController(acc.accounts, { title: "Accounts", columns: [col("name", "Name"), col("type", "Type", "status")] }), list: handle((c, r) => acc.listAccounts(c, r.query)) };
export const entry = live((c, r) => acc.addEntry(c, r.body), "Saved", 201);
export const reverseEntry = live((c, r) => acc.reverseEntry(c, r.params.id, r.body.reason), "Entry reversed");
export const depreciate = live((c, r) => acc.depreciate(c, r.body.month), "Depreciation posted", 201);
export const dayBook = handle((c, r) => { const q = parse(rangeQuery.extend({ page: z.coerce.number().int().min(1).catch(1) }), r.query); return acc.dayBook(c, q); });
export const statement = handle((c, r) => {
  const q = parse(z.object({ partyId: objectId.optional(), accountId: objectId.optional() }).loose().and(rangeQuery), r.query);
  if (!q.partyId === !q.accountId) throw new ApiError(400, "Choose a party or an account");
  return ledger.statement(c, q);
});
export const profitAndLoss = handle((c, r) => ledger.profitAndLoss(c, parse(rangeQuery, r.query)));

export const expenses = { ...crudController(acc.expenses, { title: "Expenses", columns: [col("number", "Number"), col("day", "Date", "date"), col("category", "Category"), col("notes", "Notes"), col("machineId.name", "Machine"), col("partyId.name", "Supplier"), col("accountId.name", "Paid from"), col("amount", "Amount", "money", true), col("tax", "Tax", "money", true), col("total", "Total", "money", true), col("status", "Status", "status")] }), create: live((c, r) => acc.createExpense(c, r.body), "Expense saved", 201), reverse: live((c, r) => acc.reverseExpense(c, r.params.id, r.body.reason), "Expense reversed"), addBills: live((c, r) => acc.addBills(c, r.params.id, r.body.bills), "Bill added"), removeBill: live((c, r) => acc.removeBill(c, r.params.id, r.params.fileId), "Bill removed") };
export const loans = { ...crudController(acc.loans, { title: "Loans", columns: [col("name", "Name"), col("lender", "Lender"), col("principal", "Loan amount", "money"), col("emi", "EMI", "money"), col("outstanding", "Outstanding", "money")] }), create: live((c, r) => acc.createLoan(c, r.body), "Loan saved", 201), pay: live((c, r) => acc.payEmi(c, r.params.id, r.body), "EMI paid") };
