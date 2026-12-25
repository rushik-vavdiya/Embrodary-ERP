import { useState } from "react";
import { FileText, Undo2, Upload } from "lucide-react";
import Button from "../components/Button.jsx";
import { PAY_MODES } from "../config/enums.js";
import { Action, Badge, Panel, Table } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { openPdf } from "../lib/download.js";
import { useApi } from "../store/index.js";
import { FormDrawer, NumberInput } from "../components/ui/Form.jsx";
import { branch, branchFilter, print } from "./sales.jsx";
import { cancel } from "./production.jsx";

const lineFields = [{ key: "description", label: "Description", required: true, span: 3 }, { key: "qty", label: "Quantity", type: "number", required: true, span: 1 }, { key: "unit", label: "Unit", span: 1 }, { key: "rate", label: "Rate", unit: "₹", type: "money", required: true, span: 1 }, { key: "hsn", label: "HSN / SAC", span: 2 }, { key: "taxRate", label: "Tax rate", unit: "%", type: "percent", span: 2 }];
export const invoiceForm = [
  { key: "partyId", label: "Customer", type: "pick", source: "party", required: true }, { key: "day", label: "Invoice date", type: "date", required: true }, { key: "dueDay", label: "Due date", type: "date", hint: "Left empty, the customer's payment terms are used" }, branch,
  { key: "lines", label: "Lines", type: "lines", required: true, blank: (ctx) => ({ qty: 1, unit: "pcs", taxRate: ctx.settings?.finance?.defaultTaxRate ?? 5, hsn: ctx.settings?.finance?.defaultHsn || "" }), summary: (r, ctx) => ctx.money(r.amount ?? Math.round((r.qty || 0) * (r.rate || 0))), fields: lineFields },
  { key: "discountInput", label: "Discount", unit: "₹", type: "money" }, { key: "notes", label: "Notes", type: "textarea", rows: 2 }, { key: "terms", label: "Terms", type: "textarea", rows: 2 },
];
// Lines made from an order keep their link and exact amount, unless the quantity or rate was changed
export const invoiceBody = (body, values) => ({ ...body, challanIds: values.challanIds, lines: body.lines.map((l, i) => { const v = values.lines[i], same = v._from && v._from.qty === v.qty && v._from.rate === v.rate; return { ...l, ...(v.orderId && { orderId: v.orderId?._id || v.orderId, itemId: v.itemId, formula: v.formula }), ...(same && { amount: v.amount }) }; }) });
export const invoiceLines = (list) => list.map((l) => ({ ...l, _from: { qty: l.qty, rate: l.rate } }));
export const invoiceTo = (r) => ({ ...r, branchId: r.branchId?._id || r.branchId, lines: invoiceLines(r.lines || []) });
const invoiceColumns = [{ key: "number", label: "Number", sort: true, render: (r, ctx) => r.number || ctx.t("Draft") }, { key: "day", label: "Date", type: "date", sort: true }, { key: "party.name", label: "Party" }, { key: "taxable", label: "Taxable value", type: "money" }, { key: "total", label: "Total", type: "money", sort: true }, { key: "balance", label: "Balance", type: "money", sort: true }, { key: "dueDay", label: "Due date", sort: true, render: (r, ctx) => <span className={r.balance > 0 && r.status === "posted" && r.dueDay < ctx.today ? "font-medium text-red-700" : ""}>{ctx.date(r.dueDay)}</span> }];
const due = { key: "due", label: "Payment", options: [{ value: "open", label: "Unpaid" }, { value: "overdue", label: "Overdue" }] };
export const invoices = {
  title: "Invoices", url: "/invoices", params: { kind: "sale,credit_note" }, module: "invoices", dates: true, add: "New invoice", size: "xl", link: (r) => `/invoices/${r._id}`, fetchFull: true, form: invoiceForm, toForm: invoiceTo, transform: invoiceBody, editable: (r) => r.status === "draft", defaults: (ctx) => ({ day: ctx.today, lines: [] }), afterCreate: (d, { navigate }) => navigate(`/invoices/${d._id}`),
  columns: [...invoiceColumns, { key: "kind", label: "Type", type: "code" }, { key: "status", label: "Status", type: "status" }],
  filters: [{ key: "status", label: "Status", options: ["draft", "posted", "cancelled"] }, due, { key: "partyId", label: "Customer", type: "pick", source: "party" }, branchFilter], actions: (r, ctx, { run }) => [{ label: "Print (PDF)", icon: FileText, onClick: print("invoice", r._id, run) }],
};
export const bills = { title: "Bills to pay", subtitle: "Made automatically from goods received, subcontract work and expenses on credit", url: "/invoices", params: { kind: "purchase,subcontract,expense" }, module: "invoices", dates: true, link: (r) => `/invoices/${r._id}`, columns: [...invoiceColumns, { key: "supplierRef", label: "Supplier's number" }, { key: "kind", label: "Type", type: "code" }, { key: "status", label: "Status", type: "status" }], filters: [due, { key: "kind", label: "Type", options: ["purchase", "subcontract", "expense"] }, { key: "partyId", label: "Supplier", type: "pick", source: "party" }, branchFilter] };

// Open invoices of the chosen party, with a box for how much goes to each
function Allocations({ values, ctx, setRow }) {
  const party = values.partyId?._id || values.partyId, { data } = useApi(party ? "/invoices" : null, { partyId: party, due: "open", type: values.direction === "out" ? "payable" : "receivable", sort: "dueDay", limit: 100 });
  if (!data) return null;
  const list = data.items, chosen = values._to || {}, used = Object.values(chosen).reduce((s, v) => s + (v || 0), 0), left = (values.amount || 0) - used, set = (next) => setRow((r) => ({ ...r, _to: next }));
  const spread = () => { let rest = values.amount || 0; const next = {}; for (const i of list) { const v = Math.min(rest, i.balance); if (v > 0) next[i._id] = v; rest -= v; } set(next); };
  return (
    <div className="rounded-lg border border-stone-200">
      <div className="flex items-center justify-between px-3 py-2 text-sm"><b className="font-medium">{ctx.t("Pay against")}</b>{!!list.length && <button type="button" className="text-teal-800 hover:underline" onClick={spread}>{ctx.t("Oldest first")}</button>}</div>
      <Table empty="No open invoices. The whole amount is kept as an advance." rows={list} columns={[{ key: "number", label: "Number" }, { key: "dueDay", label: "Due date", render: (i) => ctx.date(i.dueDay) }, { key: "balance", label: "Balance", right: true, render: (i) => ctx.money(i.balance) }, { key: "pay", label: "Amount", right: true, render: (i) => <NumberInput aria-label={`${ctx.t("Amount")} ${i.number}`} className="ml-auto h-8 w-28 text-right" factor={100} value={chosen[i._id]} onChange={(v) => set({ ...chosen, [i._id]: v })} /> }]} />
      <p className={`border-t border-stone-200 px-3 py-2 text-right text-sm ${left < 0 ? "text-red-700" : "text-stone-600"}`}>{ctx.t("Kept as advance")}: <b>{ctx.money(left)}</b></p>
    </div>
  );
}
export const allocationExtra = (values, ctx, setRow) => <Allocations key={`${values.partyId?._id || values.partyId}${values.direction}`} values={values} ctx={ctx} setRow={setRow} />;
export const allocationBody = (body, values) => ({ ...body, allocations: Object.entries(values._to || {}).filter(([, v]) => v > 0).map(([invoiceId, amount]) => ({ invoiceId, amount })) });
const clearOnChange = () => ({ _to: {} });
export const paymentForm = [{ key: "direction", label: "Direction", type: "select", options: [{ value: "in", label: "Money received" }, { value: "out", label: "Money paid" }], required: true, onPick: clearOnChange }, { key: "partyId", label: "Party", type: "pick", source: "party", required: true, onPick: clearOnChange }, { key: "amount", label: "Amount", unit: "₹", type: "money", required: true, span: 2 }, { key: "day", label: "Date", type: "date", required: true, span: 2 }, { key: "mode", label: "Mode", type: "select", options: PAY_MODES, required: true, span: 2 }, { key: "accountId", label: "Account", type: "pick", source: "account", required: true }, { key: "reference", label: "Reference", hint: "Cheque, UTR or UPI number" }, { key: "notes", label: "Notes", span: 6 }];
export const payments = {
  title: "Payments", url: "/payments", module: "payments", dates: true, add: "Record payment", size: "lg", edit: false, form: paymentForm, defaults: (ctx) => ({ direction: "in", mode: "bank", day: ctx.today }), formExtra: allocationExtra, transform: allocationBody,
  columns: [{ key: "number", label: "Number", sort: true }, { key: "day", label: "Date", type: "date", sort: true }, { key: "direction", label: "Direction", render: (r, ctx) => ctx.t(r.direction === "in" ? "Received" : "Paid") }, { key: "partyId.name", label: "Party" }, { key: "accountId.name", label: "Account" }, { key: "mode", label: "Mode", type: "code" }, { key: "reference", label: "Reference" }, { key: "amount", label: "Amount", type: "money", sort: true }, { key: "unallocated", label: "Advance left", type: "money" }, { key: "status", label: "Status", type: "status" }],
  more: [{ key: "notes", label: "Notes" }, { key: "reverseReason", label: "Reason for reversing" }], detail: (r, ctx) => !!r.allocations?.length && <Table columns={[{ key: "number", label: "Invoice" }, { key: "amount", label: "Amount", right: true, render: (a) => ctx.money(a.amount) }]} rows={r.allocations} />,
  filters: [{ key: "direction", label: "Direction", options: [{ value: "in", label: "Received" }, { value: "out", label: "Paid" }] }, { key: "status", label: "Status", options: ["posted", "reversed"] }, { key: "partyId", label: "Party", type: "pick", source: "party" }, { key: "accountId", label: "Account", type: "pick", source: "account" }],
  actions: (r, ctx, tools) => [{ label: "Print (PDF)", icon: FileText, onClick: print("payment", r._id, tools.run) }, r.status === "posted" && r.unallocated > 0 && ctx.can("payments", "edit") && { label: "Use the advance", icon: FileText, onClick: () => tools.setForm({ title: "Use the advance", size: "lg", isNew: true, url: `/payments/${r._id}/allocate`, method: "post", initial: { partyId: r.partyId, direction: r.direction, amount: r.unallocated }, fields: [{ type: "note", key: "note", render: (v, c) => `${c.t("Advance left")}: ${c.money(r.unallocated)}` }], extra: allocationExtra, transform: allocationBody }) }, r.status === "posted" && ctx.can("payments", "approve") && { label: "Reverse", icon: Undo2, danger: true, onClick: () => cancel(`/payments/${r._id}/reverse`, "Reverse this payment?", "The invoices it paid become due again. The first entry stays in the books.")(tools) }],
};
const billField = { key: "bills", label: "Bill photo or PDF", type: "files", module: "expenses" };
const COMMON = ["rent", "electricity", "repairs_and_maintenance", "freight_and_transport", "consumables"];
// One button for each kind of cost: it opens the expense form with that category chosen and asks for the bill
export function BillBox() {
  const { t, can, today, language } = useErp(), { data } = useApi("/library/pick"), [preset, setPreset] = useState(null);
  if (!can("expenses", "create")) return null;
  const rank = (c) => (COMMON.includes(c.code) ? COMMON.indexOf(c.code) : COMMON.length);
  const list = [...(data?.expense_category || [])].sort((a, b) => rank(a) - rank(b)), name = (c) => (language === "gu" && c.nameGu) || (language === "hi" && c.nameHi) || t(c.name);
  const open = (values) => setPreset({ ...expenses.defaults({ today }), ...values });
  return (
    <Panel className="mb-5" title={t("Upload a bill")} note={t("Choose what the bill is for, then add its photo or PDF as proof.")}>
      <div className="flex flex-wrap gap-2">
        {list.map((c) => <Button key={c._id} size="sm" variant="secondary" onClick={() => open({ categoryId: c._id })}><Upload className="size-4" />{name(c)}</Button>)}
        <Button size="sm" variant="secondary" onClick={() => open({ kind: "asset" })}><Upload className="size-4" />{t("Machine or equipment purchase")}</Button>
      </div>
      {preset && <FormDrawer title="Add bill" size="lg" url="/expenses" initial={preset} fields={billForm()} onClose={() => setPreset(null)} />}
    </Panel>
  );
}
function BillList({ row, ctx, onClose }) {
  const { t } = ctx;
  return (
    <div>
      <p className="mb-2 text-xs text-stone-500">{t("Bill proof")}</p>
      {!row.bills?.length ? <p className="text-sm text-amber-800">{t("No bill added yet")}</p> : <ul className="space-y-2">{row.bills.map((b) => <li key={b.fileId} className="flex flex-wrap items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{b.name}</span><Action icon={FileText} run={() => openPdf(`/files/${b.fileId}`).then(() => null)}>{t("View")}</Action>{ctx.can("expenses", "approve") && <Action method="delete" url={`/expenses/${row._id}/bills/${b.fileId}`} ask={{ title: "Remove this bill?", text: "The expense stays in the books.", action: "Remove" }} onDone={onClose}>{t("Remove")}</Action>}</li>)}</ul>}
    </div>
  );
}
export const expenses = {
  above: () => <BillBox />, detail: (r, ctx, onClose) => <BillList row={r} ctx={ctx} onClose={onClose} />,
  title: "Expenses", url: "/expenses", module: "expenses", dates: true, add: "Add expense", size: "lg", edit: false, defaults: (ctx) => ({ kind: "expense", day: ctx.today, _paid: "now" }),
  columns: [{ key: "number", label: "Number", sort: true }, { key: "day", label: "Date", type: "date", sort: true }, { key: "category", label: "Category", render: (r, ctx) => ctx.t(r.category) }, { key: "notes", label: "Notes" }, { key: "machineId.name", label: "Machine" }, { key: "accountId.name", label: "Paid from" }, { key: "partyId.name", label: "Supplier" }, { key: "amount", label: "Amount", type: "money", sort: true }, { key: "total", label: "Total", type: "money" }, { key: "bills", label: "Bill proof", render: (r, ctx) => <Badge tone={r.bills?.length ? "green" : "amber"}>{ctx.t(r.bills?.length ? "Added" : "Missing")}</Badge> }, { key: "status", label: "Status", type: "status" }],
  more: [{ key: "kind", label: "Type", type: "code" }, { key: "tax", label: "Tax", type: "money" }, { key: "reference", label: "Reference" }, { key: "reverseReason", label: "Reason for reversing" }],
  filters: [{ key: "categoryId", label: "Category", type: "lib", from: "expense_category", by: "_id" }, { key: "kind", label: "Type", options: ["expense", "asset"] }, { key: "status", label: "Status", options: ["posted", "reversed"] }, { key: "proof", label: "Bill proof", options: [{ value: "added", label: "Added" }, { value: "missing", label: "Missing" }] }, { key: "machineId", label: "Machine", type: "pick", source: "machine" }, branchFilter],
  form: [{ key: "kind", label: "Type", type: "select", options: [{ value: "expense", label: "Expense" }, { value: "asset", label: "Machine or equipment purchase" }], required: true, hint: "Equipment is an asset. It reaches the profit report only through depreciation." }, { key: "categoryId", label: "Category", type: "lib", from: "expense_category", by: "_id", required: true, show: (r) => r.kind !== "asset" }, { key: "day", label: "Date", type: "date", required: true, span: 2 }, { key: "amount", label: "Amount before tax", unit: "₹", type: "money", required: true, span: 2 }, { key: "taxRate", label: "Tax rate", unit: "%", type: "percent", span: 2 }, { key: "_paid", label: "Payment", type: "select", options: [{ value: "now", label: "Paid now" }, { value: "later", label: "To be paid later" }], required: true, virtual: true }, { key: "accountId", label: "Paid from", type: "pick", source: "account", required: true, show: (r) => r._paid !== "later" }, { key: "partyId", label: "Supplier", type: "pick", source: "party", required: true, show: (r) => r._paid === "later" }, { key: "machineId", label: "Machine", type: "pick", source: "machine" }, { key: "orderId", label: "Order", type: "pick", source: "order", hint: "Choose an order to count this in its profit" }, branch, { key: "reference", label: "Bill number" }, { key: "notes", label: "Notes", type: "textarea", rows: 2 }, billField],
  actions: (r, ctx, tools) => [r.status === "posted" && ctx.can("expenses", "create") && { label: "Add bill", icon: Upload, onClick: () => tools.setForm({ title: "Add bill", isNew: true, url: `/expenses/${r._id}/bills`, method: "post", initial: { bills: [] }, fields: [{ ...billField, required: true }] }) }, r.status === "posted" && ctx.can("expenses", "approve") && { label: "Reverse", icon: Undo2, danger: true, onClick: () => cancel(`/expenses/${r._id}/reverse`, "Reverse this expense?", "A second entry takes it out of the books. The first one stays visible.")(tools) }],
};
const billForm = () => (billForm.fields ||= [{ ...billField, required: true }, ...expenses.form.filter((f) => f.key !== "bills")]);
export const loans = {
  title: "Loans", url: "/loans", module: "accounts", add: "Add loan", edit: false, detailSize: "lg", defaults: (ctx) => ({ startDay: ctx.today, annualRate: 11, months: 36 }),
  columns: [{ key: "name", label: "Name", sort: true }, { key: "lender", label: "Lender" }, { key: "principal", label: "Loan amount", type: "money" }, { key: "annualRate", label: "Interest rate", type: "percent" }, { key: "emi", label: "EMI", type: "money" }, { key: "outstanding", label: "Outstanding", type: "money" }, { key: "next", label: "Next EMI", render: (r, ctx) => ctx.date(r.schedule?.find((s) => !s.paidDay)?.dueDay) }, { key: "status", label: "Status", type: "status" }], filters: [{ key: "status", label: "Status", options: ["active", "closed"] }],
  form: [{ key: "name", label: "Name", required: true }, { key: "lender", label: "Lender" }, { key: "principal", label: "Loan amount", unit: "₹", type: "money", required: true }, { key: "accountId", label: "Received in", type: "pick", source: "account", required: true }, { key: "annualRate", label: "Interest rate", unit: "%", type: "percent", required: true, span: 2 }, { key: "months", label: "Months", type: "number", required: true, span: 2 }, { key: "startDay", label: "Start date", type: "date", required: true, span: 2 }, { key: "notes", label: "Notes", type: "textarea", rows: 2 }],
  detail: (r, ctx) => <Table columns={[{ key: "no", label: "No." }, { key: "dueDay", label: "Due date", render: (s) => ctx.date(s.dueDay) }, { key: "principal", label: "Principal", right: true, render: (s) => ctx.money(s.principal) }, { key: "interest", label: "Interest", right: true, render: (s) => ctx.money(s.interest) }, { key: "amount", label: "EMI", right: true, render: (s) => ctx.money(s.amount) }, { key: "paidDay", label: "Paid on", render: (s) => ctx.date(s.paidDay) }]} rows={r.schedule} />,
  actions: (r, ctx, tools) => [r.status === "active" && ctx.can("accounts", "create") && { label: "Pay next EMI", icon: FileText, onClick: () => tools.setForm({ title: "Pay next EMI", isNew: true, url: `/loans/${r._id}/pay`, method: "post", initial: { day: ctx.today, accountId: r.accountId }, fields: [{ type: "note", key: "n", render: (v, c) => { const s = r.schedule.find((x) => !x.paidDay); return `${c.t("EMI")} ${s.no}: ${c.money(s.amount)}`; } }, { key: "day", label: "Date", type: "date", required: true }, { key: "accountId", label: "Paid from", type: "pick", source: "account", required: true }] }) }],
};
export const accounts = { title: "Cash, bank and UPI", url: "/accounts", module: "accounts", archive: true, export: false, add: "Add account", link: (r) => `/accounts?tab=statement&accountId=${r._id}`, toForm: ({ balance, ...r }) => ({ ...r }), defaults: { type: "bank" }, columns: [{ key: "name", label: "Name", sort: true }, { key: "type", label: "Type", type: "code" }, { key: "details", label: "Details" }, { key: "balance", label: "Balance", type: "money" }], form: [{ key: "name", label: "Name", required: true }, { key: "type", label: "Type", type: "select", options: ["cash", "bank", "upi"], required: true }, { key: "details", label: "Details", type: "textarea", rows: 2 }, { key: "openingBalance", label: "Opening balance", unit: "₹", type: "money", show: (r) => !r._id }] };
