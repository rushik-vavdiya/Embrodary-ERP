import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextNumber } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { assertRefs } from "../../core/refs.js";
import { addDays } from "../../../../shared/format.js";
import { calcLine, invoiceTotals } from "../../../../shared/billing.js";
import { Challan } from "../challan/challan.model.js";
import { ProductionOrder } from "../order/order.model.js";
import { syncStage } from "../order/order.stage.js";
import { Party } from "../party/party.model.js";
import { notify } from "../notification/notification.service.js";
import * as ledger from "./ledger.service.js";
import { Invoice } from "./finance.model.js";

export const invoices = crudService(Invoice, { search: ["number", "party.name", "supplierRef"], filters: ["kind", "status", "partyId", "branchId", "orderIds"], populate: ["partyId", ["orderIds", "number"], ["againstId", "number"]], dateField: "day", sort: "-day -createdAt", branch: true,
  hooks: { filter: (ctx, where, q) => { if (q.due === "open") Object.assign(where, { status: "posted", balance: { $gt: 0 } }); if (q.due === "overdue") Object.assign(where, { status: "posted", balance: { $gt: 0 }, dueDay: { $lt: ctx.today() } }); if (q.type === "receivable") where.kind = "sale"; if (q.type === "payable") where.kind = { $in: ["purchase", "subcontract", "expense"] }; } } });

const partyCopy = (p) => ({ name: p.name, gstin: p.gstin, address: p.address, city: p.city, state: p.state, stateCode: p.stateCode, phone: p.phone });
const isInterstate = (ctx, party) => !!(ctx.business.stateCode && party.stateCode && ctx.business.stateCode !== party.stateCode);
const loadParty = async (ctx, id) => { const p = await Party.findOne(ctx.where({ _id: id })); if (!p) throw new ApiError(400, "Choose a party"); return p; };

const compose = async (ctx, data) => {
  const party = await loadParty(ctx, data.partyId);
  await assertRefs(ctx, Invoice, data);
  const interstate = data.interstate ?? isInterstate(ctx, party);
  const lines = data.lines.map((l) => ({ ...l, amount: l.amount ?? Math.round(l.qty * l.rate) }));
  const totals = invoiceTotals(lines, { interstate, roundOff: ctx.settings.finance.roundOffInvoices !== false, discount: data.discountInput || 0 });
  if (totals.total <= 0) throw new ApiError(400, "The total must be more than zero");
  return { ...data, party: partyCopy(party), interstate, dueDay: data.dueDay || addDays(data.day, party.paymentTerms ?? 30), ...totals, balance: totals.total, orderIds: [...new Set(lines.map((l) => l.orderId).filter(Boolean).map(String))] };
};

export const createDraft = (ctx, data) => inTransaction(async () => {
  ctx.checkBranch(data.branchId);
  const doc = await new Invoice({ ...(await compose(ctx, data)), kind: "sale", status: "draft", terms: data.terms ?? ctx.settings.finance.invoiceTerms, businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await audit(ctx, "create", "Invoice", null, doc);
  return doc;
});
export const updateDraft = (ctx, id, data) => inTransaction(async () => {
  const doc = await invoices.find(ctx, id);
  if (doc.status !== "draft") throw new ApiError(409, "A posted record cannot be edited. Cancel it or make a credit note.");
  const before = doc.toObject();
  doc.set(await compose(ctx, { partyId: String(doc.partyId), day: doc.day, lines: before.lines, discountInput: doc.discountInput, ...data }));
  await doc.save();
  await audit(ctx, "update", "Invoice", before, doc);
  return doc;
});

// Lines for delivered (or all finished) work that has not been billed yet
export const linesForOrder = async (ctx, orderId) => {
  const order = await ProductionOrder.findOne(ctx.where({ _id: orderId }, "branchId")).lean();
  if (!order) throw new ApiError(404, "Record not found");
  const byDelivery = ctx.settings.production.requireQcBeforeDelivery !== false;
  const lines = order.items.map((i) => {
    const qty = Math.max(0, (i.deliveredQty || (byDelivery ? 0 : i.producedQty)) - i.invoicedQty);
    if (!qty) return null;
    const share = qty / i.qty;
    const full = calcLine({ ...i.billing, qty, stitchesPerPiece: i.stitchesPerPiece, metres: (i.metres || 0) * share, frames: i.billing.frames ? i.billing.frames * share : undefined });
    // Fixed charges and lump sums are billed in proportion to the quantity invoiced
    const fixed = full.extras.filter((e) => e.basis === "fixed").reduce((s, e) => s + e.amount, 0);
    const base = i.billing.method === "negotiated" ? Math.round(full.base * share) : full.base;
    const amount = base + (full.extraTotal - fixed) + Math.round(fixed * share);
    return { orderId: String(order._id), itemId: String(i._id), description: `${i.description || i.productType} — ${order.number}`, hsn: i.hsn || "", qty, unit: i.unit || "pcs", rate: Math.round(amount / qty), amount, taxRate: i.taxRate || 0, formula: full.formula };
  }).filter(Boolean);
  return { partyId: order.partyId, branchId: order.branchId, orderNumber: order.number, lines };
};

const moveInvoiced = async (ctx, inv, sign) => {
  for (const l of inv.lines) {
    if (!l.orderId || !l.itemId) continue;
    const order = await ProductionOrder.findOne({ _id: l.orderId, businessId: ctx.businessId });
    const item = order?.items.id(l.itemId);
    if (!item) continue;
    if (sign > 0 && item.invoicedQty + l.qty > item.qty * (1 + (ctx.settings.production.overProductionPercent || 0) / 100) + 1e-6) throw new ApiError(409, "This quantity is more than the order has left to invoice");
    item.invoicedQty = Math.max(0, item.invoicedQty + sign * l.qty);
    syncStage(order);
    await order.save();
  }
  if (inv.challanIds?.length) await Challan.updateMany({ businessId: ctx.businessId, _id: { $in: inv.challanIds } }, { invoiced: sign > 0 });
};
const saleLines = (inv, sign) => {
  const [dr, cr] = sign > 0 ? ["debit", "credit"] : ["credit", "debit"];
  return [
    { code: "receivable", partyId: inv.partyId, [dr]: inv.total },
    ...inv.lines.map((l) => ({ code: sign > 0 ? "sales" : "sales_return", partyId: inv.partyId, orderId: l.orderId, [cr]: l.taxable })),
    { code: "gst_output_cgst", [cr]: inv.cgst }, { code: "gst_output_sgst", [cr]: inv.sgst }, { code: "gst_output_igst", [cr]: inv.igst },
    { code: "round_off", [inv.roundOff > 0 ? cr : dr]: Math.abs(inv.roundOff) },
  ];
};

export const postInvoice = (ctx, id) => inTransaction(async () => {
  const doc = await invoices.find(ctx, id);
  if (doc.status !== "draft") throw new ApiError(409, "This record is already posted");
  ledger.assertPeriod(doc.day, ctx);
  const party = await loadParty(ctx, doc.partyId);
  const due = (await ledger.partyBalance(ctx, party._id)).receivable;
  if (ctx.settings.finance.enforceCreditLimit && party.creditLimit && due + doc.total > party.creditLimit) throw new ApiError(409, "This invoice goes over the customer's credit limit", { code: "CREDIT_LIMIT" });
  doc.number = await nextNumber(ctx, "invoice", doc.day);
  doc.status = "posted";
  doc.balance = doc.total;
  await moveInvoiced(ctx, doc, 1);
  await doc.save();
  await ledger.post(ctx, { day: doc.day, refType: "Invoice", refId: doc._id, number: doc.number, branchId: doc.branchId, narration: `Invoice ${doc.number}`, lines: saleLines(doc, 1) });
  await audit(ctx, "post", "Invoice", { status: "draft" }, doc);
  return doc;
});
export const cancelInvoice = (ctx, id, reason) => inTransaction(async () => {
  const doc = await invoices.find(ctx, id);
  if (doc.status === "cancelled") throw new ApiError(409, "This record is already cancelled");
  if (!["sale", "credit_note"].includes(doc.kind)) throw new ApiError(409, "Cancel this bill from the page that created it");
  if (doc.paid || doc.credited) throw new ApiError(409, "Reverse the payments and credit notes of this invoice first");
  const before = doc.toObject();
  if (doc.status === "posted") {
    await ledger.reverse(ctx, "Invoice", doc._id, reason);
    if (doc.kind === "sale") await moveInvoiced(ctx, doc, -1);
    else {
      const original = await Invoice.findOne({ _id: doc.againstId, businessId: ctx.businessId });
      const applied = doc.total - doc.balance;
      original.credited -= applied;
      original.balance += applied;
      await original.save();
    }
  }
  doc.set({ status: "cancelled", cancelReason: reason, balance: 0 });
  await doc.save();
  await audit(ctx, "cancel", "Invoice", before, doc);
  return doc;
});

// Credit note: lowers what the invoice still owes; anything above that is kept as credit
export const creditNote = (ctx, id, { day, lines, reason }) => inTransaction(async () => {
  const inv = await invoices.find(ctx, id);
  if (inv.kind !== "sale" || inv.status !== "posted") throw new ApiError(409, "Credit notes can only be made for posted invoices");
  ledger.assertPeriod(day, ctx);
  const picked = lines.map(({ index, amount }) => {
    const l = inv.lines[index];
    if (!l || amount > l.taxable) throw new ApiError(400, "The credit is more than the invoice line");
    return { orderId: l.orderId, itemId: l.itemId, description: l.description, hsn: l.hsn, qty: 1, unit: "", rate: amount, amount, taxRate: l.taxRate };
  });
  const totals = invoiceTotals(picked, { interstate: inv.interstate });
  const earlier = await Invoice.find({ businessId: ctx.businessId, againstId: inv._id, kind: "credit_note", status: "posted" }).select("total").lean();
  if (earlier.reduce((s, c) => s + c.total, 0) + totals.total > inv.total) throw new ApiError(409, "Credit notes cannot be more than the invoice total");
  const applied = Math.min(inv.balance, totals.total);
  const doc = await new Invoice({
    kind: "credit_note", number: await nextNumber(ctx, "credit_note", day), day, dueDay: day, partyId: inv.partyId, party: inv.party, branchId: inv.branchId, againstId: inv._id, interstate: inv.interstate,
    ...totals, balance: totals.total - applied, status: "posted", notes: reason, orderIds: inv.orderIds, businessId: ctx.businessId, createdBy: ctx.userId,
  }).save();
  inv.credited += applied;
  inv.balance -= applied;
  await inv.save();
  await ledger.post(ctx, { day, refType: "Invoice", refId: doc._id, number: doc.number, branchId: doc.branchId, narration: `Credit note ${doc.number} for ${inv.number}`, lines: saleLines(doc, -1) });
  await audit(ctx, "create", "Invoice", null, doc);
  return doc;
});

// Supplier, subcontract and credit-expense bills. Posted at once by the module that owns them.
export const createBill = async (ctx, { kind, partyId, day, dueDay, lines, supplierRef, branchId, notes, debit }) => {
  const party = await loadParty(ctx, partyId);
  const interstate = isInterstate(ctx, party);
  const totals = invoiceTotals(lines, { interstate });
  if (totals.total <= 0) return null;
  const doc = await new Invoice({ kind, number: await nextNumber(ctx, "bill", day), supplierRef, day, dueDay: dueDay || addDays(day, party.paymentTerms ?? 30), partyId, party: partyCopy(party), interstate, branchId, notes, ...totals, balance: totals.total, status: "posted", orderIds: [...new Set(lines.map((l) => l.orderId).filter(Boolean).map(String))], businessId: ctx.businessId, createdBy: ctx.userId }).save();
  await ledger.post(ctx, { day, refType: "Invoice", refId: doc._id, number: doc.number, branchId, narration: `Bill ${doc.number}${supplierRef ? ` (${supplierRef})` : ""}`, lines: [
    ...totals.lines.map((l) => ({ ...debit, orderId: l.orderId || debit.orderId, debit: l.taxable })), { code: "gst_input", debit: totals.cgst + totals.sgst + totals.igst }, { code: "payable", partyId, credit: totals.total }] });
  return doc;
};
export const cancelBill = async (ctx, id, reason) => {
  const doc = await Invoice.findOne({ _id: id, businessId: ctx.businessId });
  if (!doc || doc.status === "cancelled") return;
  if (doc.paid) throw new ApiError(409, "Reverse the payments of this bill first");
  await ledger.reverse(ctx, "Invoice", doc._id, reason);
  doc.set({ status: "cancelled", cancelReason: reason, balance: 0 });
  await doc.save();
};

const BUCKETS = [["current", 0], ["d30", 30], ["d60", 60], ["d90", 90], ["older", Infinity]];
export const ageing = async (ctx, type = "receivable", branchId) => {
  const kinds = type === "payable" ? ["purchase", "subcontract", "expense"] : ["sale"];
  const open = await Invoice.find(ctx.where({ status: "posted", balance: { $gt: 0 }, kind: { $in: kinds }, ...(branchId && { branchId }) }, !branchId && "branchId")).select("partyId party.name dueDay balance number day kind").lean();
  const today = Date.parse(ctx.today()), by = new Map();
  for (const i of open) {
    const late = Math.round((today - Date.parse(i.dueDay)) / 86400000);
    const bucket = BUCKETS.find(([, max]) => late <= max)[0];
    const row = by.get(String(i.partyId)) || { partyId: i.partyId, name: i.party?.name, current: 0, d30: 0, d60: 0, d90: 0, older: 0, total: 0, bills: 0 };
    row[bucket] += i.balance; row.total += i.balance; row.bills++;
    by.set(String(i.partyId), row);
  }
  return [...by.values()].sort((a, b) => b.total - a.total);
};
// Marks the reminder and gives the text to send; the owner sends it by phone or WhatsApp
export const remind = async (ctx, id) => {
  const doc = await invoices.find(ctx, id);
  if (doc.kind !== "sale" || doc.status !== "posted" || !doc.balance) throw new ApiError(409, "Nothing is due on this invoice");
  doc.lastReminderAt = new Date();
  await doc.save();
  await audit(ctx, "remind", "Invoice", null, doc);
  const party = await loadParty(ctx, doc.partyId);
  return { number: doc.number, balance: doc.balance, dueDay: doc.dueDay, phone: party.phone, partyName: party.name, language: party.language };
};
export { notify };
