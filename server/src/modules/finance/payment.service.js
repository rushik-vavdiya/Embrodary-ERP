import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import * as ledger from "./ledger.service.js";
import { Invoice, Payment } from "./finance.model.js";

export const payments = crudService(Payment, { search: ["number", "reference"], filters: ["direction", "partyId", "accountId", "status", "mode", "allocations.invoiceId"], populate: ["partyId", "accountId"], dateField: "day", sort: "-day -createdAt" });

// Money in settles sales. Money out settles bills, and refunds left-over credit notes.
const ALLOWED = { in: ["sale"], out: ["purchase", "subcontract", "expense", "credit_note"] };
const apply = async (ctx, { direction, partyId }, allocations) => {
  const seen = new Set(), done = [];
  for (const a of allocations) {
    if (seen.has(a.invoiceId)) throw new ApiError(400, "The same invoice is listed twice");
    seen.add(a.invoiceId);
    // Balance is checked and lowered in one step, so two payments cannot both use it
    const inv = await Invoice.findOneAndUpdate(
      { _id: a.invoiceId, businessId: ctx.businessId, partyId, status: "posted", kind: { $in: ALLOWED[direction] }, balance: { $gte: a.amount } },
      { $inc: { paid: a.amount, balance: -a.amount } }, { returnDocument: "after" });
    if (!inv) throw new ApiError(409, "The amount is more than this invoice still owes");
    done.push({ invoiceId: inv._id, number: inv.number, amount: a.amount, kind: inv.kind });
  }
  return done;
};
export const create = (ctx, data) => inTransaction(async () => {
  await assertRefs(ctx, Payment, data);
  ledger.assertPeriod(data.day, ctx);
  const allocations = (data.allocations || []).filter((a) => a.amount > 0);
  const used = allocations.reduce((s, a) => s + a.amount, 0);
  if (used > data.amount) throw new ApiError(400, "More is allocated than was paid");
  const applied = await apply(ctx, data, allocations);
  const doc = await new Payment({ ...data, number: await nextNumber(ctx, data.direction === "in" ? "receipt" : "payment", data.day), allocations: applied, unallocated: data.amount - used, businessId: ctx.businessId, createdBy: ctx.userId }).save();
  const refunds = applied.filter((a) => a.kind === "credit_note").reduce((s, a) => s + a.amount, 0);
  const isIn = data.direction === "in";
  await ledger.post(ctx, { day: data.day, refType: "Payment", refId: doc._id, number: doc.number, narration: `${isIn ? "Receipt" : "Payment"} ${doc.number}${data.reference ? ` (${data.reference})` : ""}`, lines: isIn
    ? [{ code: "bank", accountId: data.accountId, debit: data.amount }, { code: "receivable", partyId: data.partyId, credit: data.amount }]
    : [{ code: "payable", partyId: data.partyId, debit: data.amount - refunds }, { code: "receivable", partyId: data.partyId, debit: refunds }, { code: "bank", accountId: data.accountId, credit: data.amount }] });
  await audit(ctx, "create", "Payment", null, doc);
  return doc;
});
// Use an advance against invoices later
export const allocate = (ctx, id, allocations) => inTransaction(async () => {
  const doc = await payments.find(ctx, id);
  if (doc.status !== "posted") throw new ApiError(409, "This payment was reversed");
  if (allocations.reduce((s, a) => s + a.amount, 0) > doc.unallocated) throw new ApiError(400, "More is allocated than was paid");
  if (doc.direction === "out" && await Invoice.exists({ businessId: ctx.businessId, _id: { $in: allocations.map((a) => a.invoiceId) }, kind: "credit_note" })) throw new ApiError(409, "Make a new payment to refund a credit note");
  const before = doc.toObject();
  const applied = await apply(ctx, doc, allocations);
  for (const a of applied) {
    const old = doc.allocations.find((x) => String(x.invoiceId) === String(a.invoiceId));
    if (old) old.amount += a.amount; else doc.allocations.push(a);
    doc.unallocated -= a.amount;
  }
  await doc.save();
  await audit(ctx, "allocate", "Payment", before, doc);
  return doc;
});
export const reversePayment = (ctx, id, reason) => inTransaction(async () => {
  const doc = await payments.find(ctx, id);
  if (doc.status !== "posted") throw new ApiError(409, "This payment was reversed");
  const before = doc.toObject();
  for (const a of doc.allocations) await Invoice.updateOne({ _id: a.invoiceId, businessId: ctx.businessId }, { $inc: { paid: -a.amount, balance: a.amount } });
  await ledger.reverse(ctx, "Payment", doc._id, reason);
  doc.set({ status: "reversed", reverseReason: reason });
  await doc.save();
  await audit(ctx, "reverse", "Payment", before, doc);
  return doc;
});
