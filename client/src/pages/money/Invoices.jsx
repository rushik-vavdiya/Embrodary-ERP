import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FileText, MessageCircle, Pencil, Phone } from "lucide-react";
import i18n from "i18next";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import Drawer from "../../components/ui/Drawer.jsx";
import Form, { FormDrawer } from "../../components/ui/Form.jsx";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import Timeline from "../../components/ui/Timeline.jsx";
import { Action, Badge, Facts, Load, Menu, PageHeader, Panel, Table, Tabs } from "../../components/ui/index.jsx";
import { invoiceTotals } from "../../../../shared/billing.js";
import { formatDate, formatMoney } from "../../../../shared/format.js";
import { useErp } from "../../context/BusinessProvider.jsx";
import { LANGUAGE_NAMES } from "../../lib/i18n.js";
import { allocationBody, allocationExtra, invoiceBody, invoiceForm, invoiceLines, invoices, invoiceTo, paymentForm } from "../../resources/money.jsx";
import { useApi } from "../../store/index.js";
import { print } from "../OrderDetail.jsx";

export default function Invoices() { return <ResourcePage config={{ ...invoices, formExtra: (v, ctx) => <Totals v={v} ctx={ctx} /> }} />; }
function Totals({ v, ctx }) {
  const { t, money, business, settings } = ctx, code = v.partyId?.stateCode, interstate = !!code && !!business?.stateCode && code !== business.stateCode;
  const r = invoiceTotals((v.lines || []).map((l) => ({ ...l, amount: l._from && l._from.qty === l.qty && l._from.rate === l.rate ? l.amount : Math.round((l.qty || 0) * (l.rate || 0)) })), { discount: v.discountInput || 0, interstate, roundOff: settings?.finance?.roundOffInvoices });
  return <dl className="ml-auto grid w-72 grid-cols-2 gap-1 text-sm [&>dd]:text-right [&>dd]:tabular-nums"><dt className="text-stone-500">{t("Taxable value")}</dt><dd>{money(r.taxable)}</dd>{r.igst ? <><dt className="text-stone-500">IGST</dt><dd>{money(r.igst)}</dd></> : <><dt className="text-stone-500">CGST + SGST</dt><dd>{money(r.cgst + r.sgst)}</dd></>}{!!r.roundOff && <><dt className="text-stone-500">{t("Round off")}</dt><dd>{money(r.roundOff)}</dd></>}<dt className="font-semibold">{t("Total")}</dt><dd className="font-semibold">{money(r.total)}</dd></dl>;
}
export function NewInvoice() {
  const { t, today } = useErp(), [params] = useSearchParams(), order = params.get("order"), navigate = useNavigate(), q = useApi(order ? `/invoices/from-order/${order}` : null), party = useApi(q.data?.partyId ? `/parties/${q.data.partyId?._id || q.data.partyId}` : null);
  const initial = useMemo(() => (q.data && party.data ? { partyId: party.data, branchId: q.data.branchId, day: today, lines: invoiceLines(q.data.lines), challanIds: q.data.challanIds } : null), [q.data, party.data]);
  const form = (init) => <Panel className="max-w-5xl"><Form padded={false} submit="Save draft" url="/invoices" fields={invoiceForm} initial={init} transform={invoiceBody} extra={(v, ctx) => <Totals v={v} ctx={ctx} />} onDone={(d) => navigate(`/invoices/${d._id}`)} /></Panel>;
  return <><PageHeader back={{ to: "/invoices", label: "Invoices" }} title={t("New invoice")} subtitle={q.data ? `${t("From order")} ${q.data.orderNumber}` : ""} />{order ? <Load q={q}>{() => (initial ? form(initial) : null)}</Load> : form({ day: today, lines: [] })}</>;
}
export function Reminder({ invoice, onClose }) {
  const { t, business } = useErp(), [text, setText] = useState(null), [to, setTo] = useState("");
  const start = (d) => { const tr = i18n.getFixedT(d.language || "en"); setTo((d.phone || "").replace(/\D/g, "")); setText(tr("Dear {{name}}, invoice {{number}} has {{amount}} due since {{date}}. Please arrange the payment. Thank you, {{business}}", { name: d.partyName, number: d.number, amount: formatMoney(d.balance), date: formatDate(d.dueDay, { lang: d.language, timeZone: "UTC" }), business: business.name })); };
  return <Drawer title={t("Payment reminder")} subtitle={invoice.number} onClose={onClose}><div className="space-y-4 p-5">{text === null ? <><p className="text-sm text-stone-600">{t("The message is written in the customer's language. You send it yourself, by WhatsApp or phone.")}</p><Action size="md" variant="primary" url={`/invoices/${invoice._id}/remind`} onDone={start}>{t("Write the reminder")}</Action></> : <><textarea aria-label={t("Message")} rows={6} className="control h-auto py-2" value={text} onChange={(e) => setText(e.target.value)} /><div className="flex flex-wrap gap-2">{to && <a className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800" target="_blank" rel="noreferrer" href={`https://wa.me/${to.length === 10 ? `91${to}` : to}?text=${encodeURIComponent(text)}`}><MessageCircle className="size-4" />WhatsApp</a>}{to && <a className="inline-flex h-10 items-center gap-2 rounded-md border border-stone-300 px-4 text-sm font-medium hover:bg-stone-50" href={`tel:${to}`}><Phone className="size-4" />{t("Call")}</a>}<Button variant="secondary" onClick={() => navigator.clipboard.writeText(text).then(() => toast.success(t("Copied")))}>{t("Copy")}</Button></div>{!to && <p className="text-sm text-amber-800">{t("This customer has no phone number saved.")}</p>}</>}</div></Drawer>;
}
export function InvoiceDetail() {
  const { id } = useParams(), ctx = useErp(), { t, date, num, money, code, can, today } = ctx, q = useApi(`/invoices/${id}`), [open, setOpen] = useState(null), navigate = useNavigate();
  const paid = useApi(can("payments") ? "/payments" : null, { "allocations.invoiceId": id, limit: 100 });
  return <Load q={q} rows={10}>{(d) => {
    const sale = d.kind === "sale", bill = ["purchase", "subcontract", "expense"].includes(d.kind), pays = (paid.data?.items || []).flatMap((p) => p.allocations.filter((a) => (a.invoiceId?._id || a.invoiceId) === id).map((a) => ({ _id: p._id, number: p.number, day: p.day, mode: p.mode, status: p.status, amount: a.amount })));
    return (
      <>
        <PageHeader back={{ to: bill ? "/bills" : "/invoices", label: bill ? "Bills to pay" : "Invoices" }} title={d.number || t("Draft invoice")} badge={<><Badge value={d.status} />{d.kind !== "sale" && <Badge tone="grey">{code(d.kind)}</Badge>}{d.status === "posted" && d.balance > 0 && d.dueDay < today && <Badge value="overdue" />}</>} subtitle={<Link className="link" to={`/parties/${d.partyId?._id || d.partyId}`}>{d.party?.name}</Link>}>
          {!bill && <Menu text="PDF" icon={FileText} items={Object.entries(LANGUAGE_NAMES).map(([k, label]) => ({ label, onClick: print("invoice", id, { lang: k }) }))} />}
          {d.status === "draft" && can("invoices", "edit") && <Button size="sm" variant="secondary" onClick={() => setOpen("edit")}><Pencil className="size-4" />{t("Edit")}</Button>}
          {d.status === "draft" && can("invoices", "approve") && <Action variant="primary" url={`/invoices/${id}/post`} ask={{ title: "Post this invoice?", text: "It gets its number and enters the books. After that it cannot be edited, only corrected with a credit note or cancelled.", action: "Post", danger: false }}>{t("Post")}</Action>}
          {d.status === "posted" && d.balance > 0 && d.kind !== "credit_note" && can("payments", "create") && <Button size="sm" onClick={() => setOpen("pay")}>{t(bill ? "Pay" : "Record payment")}</Button>}
          {sale && d.status === "posted" && d.balance > 0 && can("invoices", "edit") && <Button size="sm" variant="secondary" onClick={() => setOpen("remind")}>{t("Remind")}</Button>}
          {sale && d.status === "posted" && can("invoices", "approve") && <Button size="sm" variant="secondary" onClick={() => setOpen("credit")}>{t("Credit note")}</Button>}
          {d.status !== "cancelled" && can("invoices", "approve") && <Action className="text-red-700" url={`/invoices/${id}/cancel`} ask={{ title: "Cancel this invoice?", text: "Its entries in the books are reversed. The number stays used.", reason: true }}>{t("Cancel invoice")}</Action>}
        </PageHeader>
        <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Panel title={t("Lines")} flush><Table rows={d.lines} columns={[{ key: "description", label: "Description", render: (l) => <>{l.description}{l.formula && <span className="block text-xs text-stone-500">{l.formula}</span>}</> }, { key: "hsn", label: "HSN / SAC" }, { key: "qty", label: "Quantity", right: true, render: (l) => `${num(l.qty)} ${l.unit || ""}` }, { key: "rate", label: "Rate", right: true, render: (l) => money(l.rate) }, { key: "taxRate", label: "Tax", right: true, render: (l) => `${num(l.taxRate)}%` }, { key: "amount", label: "Amount", right: true, render: (l) => money(l.amount) }]} /></Panel>
          <Panel title={t("Amount")}><Table rows={[["Before discount", d.gross], ["Discount", -d.discount], ["Taxable value", d.taxable], ["CGST", d.cgst], ["SGST", d.sgst], ["IGST", d.igst], ["Round off", d.roundOff], ["Total", d.total, 1], ["Paid", d.paid], ["Credited", d.credited], ["Balance", d.balance, 1]].filter(([k, v]) => v || ["Total", "Balance"].includes(k)).map(([a, b, bold]) => ({ _id: a, a: t(a), b: money(b), bold }))} columns={[{ key: "a", label: "" }, { key: "b", label: "", right: true }]} /></Panel>
          <Panel title={t("Details")}><Facts items={[[t("Date"), date(d.day)], [t("Due date"), date(d.dueDay)], ["GSTIN", d.party?.gstin], [t("Orders"), d.orderIds?.map((o) => <Link key={o._id || o} className="link mr-2" to={`/orders/${o._id || o}`}>{o.number || t("Open")}</Link>)], [t("Supplier's number"), d.supplierRef], [t("Last reminder"), date(d.lastReminderAt, true)], [t("Notes"), d.notes], [t("Reason for cancelling"), d.cancelReason]]} /></Panel>
          {can("payments") && d.kind !== "credit_note" && <Panel title={t("Payments")} flush><Table rows={pays} empty="No payment yet" columns={[{ key: "number", label: "Number" }, { key: "day", label: "Date", render: (p) => date(p.day) }, { key: "mode", label: "Mode", render: (p) => code(p.mode) }, { key: "status", label: "Status", render: (p) => <Badge value={p.status} /> }, { key: "amount", label: "Amount", right: true, render: (p) => money(p.amount) }]} /></Panel>}
          {can("audit") && <Panel><Timeline id={id} /></Panel>}
        </div>
        {open === "edit" && <FormDrawer title="Edit" size="xl" isNew={false} fields={invoiceForm} initial={invoiceTo({ ...d, partyId: d.partyId?._id ? d.partyId : d.partyId })} transform={invoiceBody} extra={(v, c) => <Totals v={v} ctx={c} />} url={`/invoices/${id}`} method="patch" onClose={() => setOpen(null)} />}
        {open === "pay" && <FormDrawer title="Record payment" size="lg" url="/payments" fields={paymentForm} initial={{ direction: bill ? "out" : "in", partyId: d.partyId, mode: "bank", day: today, amount: d.balance, _to: { [id]: d.balance } }} extra={allocationExtra} transform={allocationBody} onClose={() => setOpen(null)} />}
        {open === "credit" && <FormDrawer title="Credit note" size="lg" url={`/invoices/${id}/credit-note`} submit="Make credit note" onClose={() => setOpen(null)} onDone={(c) => navigate(`/invoices/${c._id}`)} initial={{ day: today, lines: d.lines.map((l, index) => ({ index, description: l.description, max: l.amount })) }} transform={(b, v) => ({ ...b, lines: v.lines.filter((l) => l.amount > 0).map((l) => ({ index: l.index, amount: l.amount })) })}
          fields={[{ key: "day", label: "Date", type: "date", required: true }, { key: "reason", label: "Reason", required: true }, { key: "lines", label: "Amount to take back, before tax", type: "lines", fixed: true, summary: (l, c) => `${l.description} · ${c.t("up to")} ${c.money(l.max)}`, fields: [{ key: "amount", label: "Amount", unit: "₹", type: "money" }] }]} />}
        {open === "remind" && <Reminder invoice={d} onClose={() => setOpen(null)} />}
      </>);
  }}</Load>;
}
export function Dues() {
  const { t, money, num, can } = useErp(), [params, setParams] = useSearchParams(), type = params.get("type") || "receivable", q = useApi("/invoices/ageing", { type }), [party, setParty] = useState(null), list = useApi(party ? "/invoices" : null, { partyId: party?.partyId, due: "open", type, sort: "dueDay", limit: 100 }), [remind, setRemind] = useState(null), { date } = useErp();
  const cols = [["current", "Not due yet"], ["d30", "1–30 days late"], ["d60", "31–60 days late"], ["d90", "61–90 days late"], ["older", "Over 90 days"]], sum = (rows, k) => money(rows.reduce((s, r) => s + r[k], 0));
  return (
    <>
      <PageHeader title={t("Dues and reminders")} subtitle={t("Who owes how much, and for how long")} />
      <Tabs value={type} onChange={(k) => setParams({ type: k }, { replace: true })} items={[{ key: "receivable", label: t("To receive") }, { key: "payable", label: t("To pay") }]} />
      <Panel flush><Load q={q} empty={{ title: "Nothing is due" }}>{(rows) => <Table keyOf={(r) => r.partyId} onRow={setParty} rows={rows} foot={{ ...Object.fromEntries(cols.map(([k]) => [k, sum(rows, k)])), total: sum(rows, "total") }} columns={[{ key: "name", label: "Party", render: (r) => <span className="link">{r.name}</span> }, { key: "bills", label: "Bills", right: true, render: (r) => num(r.bills) }, ...cols.map(([key, label]) => ({ key, label, right: true, render: (r) => (r[key] ? money(r[key]) : "–") })), { key: "total", label: "Total", right: true, render: (r) => <b>{money(r.total)}</b> }]} />}</Load></Panel>
      {party && <Drawer size="lg" title={party.name} subtitle={money(party.total)} onClose={() => setParty(null)}><Load q={list}>{(d) => <Table rows={d.items} columns={[{ key: "number", label: "Number", render: (i) => <Link className="link" to={`/invoices/${i._id}`}>{i.number}</Link> }, { key: "dueDay", label: "Due date", render: (i) => date(i.dueDay) }, { key: "lastReminderAt", label: "Last reminder", render: (i) => date(i.lastReminderAt) }, { key: "balance", label: "Balance", right: true, render: (i) => money(i.balance) }, { key: "x", label: "", right: true, render: (i) => type === "receivable" && can("invoices", "edit") && <Button size="sm" variant="secondary" onClick={() => setRemind(i)}>{t("Remind")}</Button> }]} />}</Load></Drawer>}
      {remind && <Reminder invoice={remind} onClose={() => setRemind(null)} />}
    </>
  );
}
