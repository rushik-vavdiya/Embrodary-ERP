import { FileText } from "lucide-react";
import { calcLine } from "../../../shared/billing.js";
import { BILLING_METHODS, EXTRA_BASIS, LANGUAGE_OPTIONS, ORDER_TYPES, PARTY_KINDS, PRIORITIES, QUOTE_STATUSES, STAGES } from "../config/enums.js";
import { Badge } from "../components/ui/index.jsx";
import { openPdf } from "../lib/download.js";

const branchField = { key: "branchId", label: "Branch", type: "select", options: (row, ctx) => ctx.branches.map((b) => ({ value: b._id, label: b.name, plain: true })), show: (row, ctx) => ctx.branches.length > 1 };
export const branch = branchField;
export const branchFilter = { key: "branchId", label: "Branch", options: (ctx) => ctx.branches.map((b) => ({ value: b._id, label: b.name, plain: true })), show: (ctx) => ctx.branches.length > 1 };
export const print = (type, id, run, lang) => () => run(async () => { await openPdf(`/documents/${type}/${id}`, lang && { lang }); });
const id = (v) => v?._id || v;

export const parties = {
  title: "Parties", subtitle: "Customers, contractors, suppliers and transporters", url: "/parties", module: "parties", importType: "parties", archive: true, add: "Add party", link: (r) => `/parties/${r._id}`, size: "lg",
  columns: [{ key: "name", label: "Name", sort: true }, { key: "code", label: "Code", sort: true }, { key: "kinds", label: "Type", type: "code" }, { key: "phone", label: "Phone" }, { key: "city", label: "City", sort: true }, { key: "gstin", label: "GSTIN" }, { key: "paymentTerms", label: "Payment terms (days)", type: "number" }],
  filters: [{ key: "kinds", label: "Type", options: PARTY_KINDS }], defaults: { kinds: ["customer"], paymentTerms: 30, language: "en" },
  form: [
    { key: "name", label: "Name", required: true }, { key: "code", label: "Code", hint: "Left empty, it is given automatically" }, { key: "kinds", label: "Type", type: "multi", options: PARTY_KINDS, required: true },
    { key: "contact", label: "Contact person" }, { key: "phone", label: "Phone", type: "phone" }, { key: "email", label: "Email", type: "email" }, { key: "gstin", label: "GSTIN", hint: "15 characters. The state code is read from it." },
    { key: "address", label: "Address", type: "textarea", rows: 2 }, { key: "city", label: "City", span: 2 }, { key: "state", label: "State", span: 2 }, { key: "stateCode", label: "State code", span: 1 }, { key: "pincode", label: "PIN code", span: 1 },
    { key: "paymentTerms", label: "Payment terms", unit: "days", type: "number", span: 2 }, { key: "creditLimit", label: "Credit limit", unit: "₹", type: "money", span: 2 }, { key: "language", label: "Language for documents", type: "select", options: LANGUAGE_OPTIONS, span: 2 },
    { key: "openingBalance", label: "Opening balance", unit: "₹", type: "money", hint: "Plus if they owe you, minus if you owe them. It cannot be changed later.", show: (r) => !r._id, span: 6 }, { key: "notes", label: "Notes", type: "textarea" },
  ],
};

const extras = { key: "billing.extras", label: "Extra charges", type: "lines", one: "Charge", add: "Add charge", blank: { basis: "fixed" }, fields: [{ key: "label", label: "Charge name", required: true, span: 2 }, { key: "basis", label: "Charged", type: "select", options: EXTRA_BASIS, required: true, span: 2 }, { key: "rate", label: "Rate", unit: "₹", type: "money", required: true, span: 2 }] };
const lineTotal = (r) => calcLine({ ...r.billing, qty: r.qty, stitchesPerPiece: r.stitchesPerPiece, metres: r.metres });
export const orderLine = [
  { key: "designId", label: "Design", type: "pick", source: "design", onPick: (d, r) => (d ? { stitchesPerPiece: d.stats?.stitches || r.stitchesPerPiece, description: r.description || d.name, fabricType: r.fabricType || d.fabricType, productType: r.productType || d.productType } : {}) },
  { key: "description", label: "Description" },
  { key: "productType", label: "Product type", type: "lib", from: "product_type", span: 2, onPick: (d, r) => (d ? { hsn: r.hsn || d.attrs?.hsn, metres: r.metres || (d.attrs?.metres && r.qty ? d.attrs.metres * r.qty : r.metres) } : {}) }, { key: "fabricType", label: "Fabric", type: "lib", from: "fabric", span: 2 }, { key: "workType", label: "Work type", type: "lib", from: "work_type", span: 2 },
  { key: "qty", label: "Quantity", type: "number", required: true, span: 2 }, { key: "unit", label: "Unit", type: "lib", from: "unit", by: "code", span: 2 }, { key: "metres", label: "Fabric", unit: "m", type: "number", span: 2 },
  { key: "stitchesPerPiece", label: "Stitches per piece", type: "number", span: 3 },
  { key: "_card", label: "Use a rate card", type: "pick", source: "rateCard", virtual: true, params: () => ({ direction: "charge", active: "true" }), onPick: (d) => (d ? { billing: { method: d.method, rate: d.rate, extras: d.extras || [] } } : {}) },
  { key: "billing.method", label: "Charged by", type: "select", options: BILLING_METHODS, required: true }, { key: "billing.rate", label: "Rate", unit: "₹", type: "money", required: true },
  { key: "billing.heads", label: "Heads", type: "number", show: (r) => ["per_head", "per_frame"].includes(r.billing?.method) }, { key: "billing.frames", label: "Frames", type: "number", show: (r) => ["per_head", "per_frame"].includes(r.billing?.method) },
  { key: "hsn", label: "HSN / SAC" }, { key: "taxRate", label: "Tax rate", unit: "%", type: "percent" }, extras,
];
const lines = (required) => ({ key: "items", label: "Work", type: "lines", one: "Line", required, keepId: true, fields: orderLine, blank: (ctx) => ({ unit: "pcs", taxRate: ctx.settings?.finance?.defaultTaxRate ?? 5, hsn: ctx.settings?.finance?.defaultHsn || "", billing: { method: "per_piece", extras: [] } }), summary: (r, ctx) => (r.billing?.rate ? `${lineTotal(r).formula} = ${ctx.money(lineTotal(r).total)}` : "") });
export function OrderTotals({ values, ctx }) {
  const all = (values.items || []).map((r) => ({ t: lineTotal(r), rate: r.taxRate || 0 })), amount = all.reduce((s, x) => s + x.t.total, 0), tax = all.reduce((s, x) => s + Math.round((x.t.total * x.rate) / 100), 0);
  return <div className="ml-auto grid w-64 grid-cols-2 gap-1 text-sm"><span className="text-stone-500">{ctx.t("Amount")}</span><span className="text-right tabular-nums">{ctx.money(amount)}</span><span className="text-stone-500">{ctx.t("Tax")}</span><span className="text-right tabular-nums">{ctx.money(tax)}</span><b>{ctx.t("Total")}</b><b className="text-right tabular-nums">{ctx.money(amount + tax)}</b></div>;
}
const totals = (values, ctx) => <OrderTotals values={values} ctx={ctx} />;
const toForm = (r) => ({ ...r, branchId: id(r.branchId), items: r.items?.map((i) => ({ ...i, billing: { extras: [], ...i.billing } })) });

export const quotations = {
  title: "Enquiries and quotations", url: "/quotations", module: "quotations", add: "New quotation", size: "xl", dates: true, link: (r) => `/quotations/${r._id}`, fetchFull: true, toForm, formExtra: totals,
  editable: (r) => ["enquiry", "draft", "sent"].includes(r.status), afterCreate: (d, { navigate }) => navigate(`/quotations/${d._id}`),
  columns: [{ key: "number", label: "Number", sort: true }, { key: "day", label: "Date", type: "date", sort: true }, { key: "party", label: "Customer", render: (r) => r.partyId?.name || r.prospect?.name }, { key: "items", label: "Work", render: (r) => r.items?.map((i) => i.description).filter(Boolean).join(", ") }, { key: "total", label: "Total", type: "money", sort: true }, { key: "validTill", label: "Valid till", type: "date" }, { key: "status", label: "Status", type: "status" }],
  filters: [{ key: "status", label: "Status", options: QUOTE_STATUSES }, { key: "partyId", label: "Customer", type: "pick", source: "party" }, branchFilter],
  defaults: (ctx) => ({ day: ctx.today, type: "job_work", status: "draft", items: [] }),
  form: (ctx, { isNew }) => [
    isNew && { key: "status", label: "Start as", type: "select", options: ["enquiry", "draft"], required: true, span: 2 }, { key: "day", label: "Date", type: "date", required: true, span: 2 }, { key: "validTill", label: "Valid till", type: "date", span: 2 },
    { key: "partyId", label: "Customer", type: "pick", source: "party" }, { key: "type", label: "Order type", type: "select", options: ORDER_TYPES, required: true },
    { key: "prospect.name", label: "New customer's name", show: (r) => !r.partyId }, { key: "prospect.phone", label: "New customer's phone", type: "phone", show: (r) => !r.partyId }, branchField,
    lines(false), { key: "notes", label: "Notes", type: "textarea", rows: 2 }, { key: "terms", label: "Terms", type: "textarea", rows: 2 },
  ].filter(Boolean),
};

const progress = (r, ctx) => { const q = r.items?.reduce((s, i) => s + i.qty, 0) || 0, done = r.items?.reduce((s, i) => s + i.producedQty, 0) || 0, pct = q ? Math.min(100, (done / q) * 100) : 0; return <div className="min-w-24"><div className="h-1.5 rounded-full bg-stone-200"><div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} /></div><span className="text-xs text-stone-500">{ctx.num(done)} / {ctx.num(q)}</span></div>; };
export const orderForm = [
  { key: "partyId", label: "Customer", type: "pick", source: "party", required: true }, { key: "type", label: "Order type", type: "select", options: ORDER_TYPES, required: true },
  { key: "day", label: "Date", type: "date", required: true, span: 2 }, { key: "dueDay", label: "Due date", type: "date", span: 2 }, { key: "priority", label: "Priority", type: "select", options: PRIORITIES, required: true, span: 2 }, { key: "customerRef", label: "Customer's reference" }, branchField,
  { ...lines(true), show: (r, ctx) => ctx.seesMoney }, { key: "notes", label: "Notes", type: "textarea", rows: 2 },
  { key: "delayReason", label: "Reason for delay", show: (v) => !!v._id },
];
export const orders = {
  title: "Orders", url: "/orders", module: "orders", add: "New order", size: "xl", dates: true, link: (r) => `/orders/${r._id}`, fetchFull: true, toForm, form: orderForm, formExtra: (v, ctx) => ctx.seesMoney && totals(v, ctx), editable: (r) => !["invoiced", "closed", "cancelled"].includes(r.stage),
  afterCreate: (d, { navigate }) => navigate(`/orders/${d._id}`), defaults: (ctx) => ({ day: ctx.today, type: "job_work", priority: "normal", items: [] }),
  columns: [{ key: "number", label: "Number", sort: true }, { key: "partyId.name", label: "Customer" }, { key: "items", label: "Work", render: (r) => r.items?.map((i) => i.description).filter(Boolean).join(", ") }, { key: "day", label: "Date", type: "date", sort: true }, { key: "dueDay", label: "Due date", sort: true, render: (r, ctx) => (r.dueDay ? <span className={r.dueDay < ctx.today && !["dispatched", "invoiced", "closed", "cancelled"].includes(r.stage) ? "font-medium text-red-700" : ""}>{ctx.date(r.dueDay)}</span> : "–") }, { key: "progress", label: "Made", render: progress }, { key: "priority", label: "Priority", render: (r) => r.priority !== "normal" && <Badge value={r.priority} /> }, { key: "stage", label: "Stage", type: "status" }, { key: "total", label: "Total", type: "money", cost: true, sort: true }],
  filters: [{ key: "group", label: "Show", options: [{ value: "pending", label: "In work" }, { value: "delayed", label: "Late" }, { value: "done", label: "Finished" }] }, { key: "stage", label: "Stage", options: [...STAGES, "on_hold", "cancelled"] }, { key: "partyId", label: "Customer", type: "pick", source: "party" }, { key: "priority", label: "Priority", options: PRIORITIES }, branchFilter],
  actions: (r, ctx, { run }) => [{ label: "Job card (PDF)", icon: FileText, onClick: print("job-card", r._id, run) }],
};
export const rateCards = {
  title: "Rate cards", subtitle: "Agreed rates per customer or work type, ready to use in quotations and orders", url: "/parties/rate-cards", module: "quotations", archive: true, export: false, add: "Add rate card", size: "lg", toForm: (r) => ({ extras: [], ...r }),
  columns: [{ key: "name", label: "Name", sort: true }, { key: "partyId.name", label: "Party" }, { key: "direction", label: "Direction", type: "code" }, { key: "workType", label: "Work type" }, { key: "method", label: "Charged by", type: "code" }, { key: "rate", label: "Rate", type: "money" }, { key: "validTo", label: "Valid till", type: "date" }, { key: "active", label: "Active", type: "bool" }],
  filters: [{ key: "partyId", label: "Party", type: "pick", source: "party" }, { key: "direction", label: "Direction", options: ["charge", "pay"] }], defaults: { direction: "charge", method: "per_1000_stitches", active: true, extras: [] },
  form: [{ key: "name", label: "Name", required: true }, { key: "partyId", label: "Party", type: "pick", source: "party", hint: "Left empty, it can be used for anyone" }, { key: "direction", label: "Direction", type: "select", options: ["charge", "pay"], required: true, hint: "Charge = you bill this. Pay = you pay this to a subcontractor." }, { key: "method", label: "Charged by", type: "select", options: BILLING_METHODS, required: true },
    { key: "rate", label: "Rate", unit: "₹", type: "money", required: true }, { key: "productType", label: "Product type", type: "lib", from: "product_type" }, { key: "workType", label: "Work type", type: "lib", from: "work_type" }, { key: "validFrom", label: "Valid from", type: "date" }, { key: "validTo", label: "Valid till", type: "date" }, { key: "active", label: "Active", type: "bool" }, { ...extras, key: "extras" }],
};
