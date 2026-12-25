import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Check, Copy, FileText, Pause, Pencil, Play, XCircle } from "lucide-react";
import Button from "../components/Button.jsx";
import { FormDrawer } from "../components/ui/Form.jsx";
import ResourcePage from "../components/ui/ResourcePage.jsx";
import Timeline from "../components/ui/Timeline.jsx";
import { Action, Badge, Facts, Load, Menu, PageHeader, Panel, Stat, Table, Tabs } from "../components/ui/index.jsx";
import { calcLine } from "../../../shared/billing.js";
import { STAGES } from "../config/enums.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { openPdf } from "../lib/download.js";
import { orderForm, OrderTotals } from "../resources/sales.jsx";
import { challans, inspections, production, subcontract } from "../resources/production.jsx";
import { useApi } from "../store/index.js";
import toast from "react-hot-toast";
import { getErrorMessage } from "../utils/errors.js";

const print = (type, id, params) => () => openPdf(`/documents/${type}/${id}`, params).catch((e) => toast.error(getErrorMessage(e)));
export { print };
function Stages({ order, can }) {
  const { t, code } = useErp(), at = STAGES.indexOf(order.stage === "on_hold" ? order.heldFrom : order.stage), next = STAGES[at + 1], stopped = ["cancelled", "closed"].includes(order.stage);
  return (
    <Panel title={t("Stage")} actions={can && !stopped && <div className="flex flex-wrap gap-2">
      {order.stage === "on_hold" ? <Action icon={Play} url={`/orders/${order._id}/stage`} body={{ stage: "resume" }}>{t("Continue the order")}</Action> : <>
        <Menu text={t("Move to stage")} icon={Check} items={STAGES.filter((s) => s !== order.stage).map((s) => ({ label: code(s), onClick: () => document.getElementById(`stage-${s}`)?.click() }))} />
        <span className="hidden">{STAGES.map((s) => <Action key={s} id={`stage-${s}`} url={`/orders/${order._id}/stage`} body={{ stage: s }}>{s}</Action>)}</span>
        <Action icon={Pause} url={`/orders/${order._id}/stage`} body={{ stage: "on_hold" }} ask={{ title: "Put this order on hold?", reason: true, field: "note", action: "Put on hold", danger: false }}>{t("Hold")}</Action></>}
      <Action icon={XCircle} className="text-red-700" url={`/orders/${order._id}/stage`} body={{ stage: "cancelled" }} ask={{ title: "Cancel this order?", text: "Planned jobs are cancelled too. Entries already made stay in the records.", reason: true, field: "note", action: "Cancel order" }}>{t("Cancel order")}</Action>
    </div>}>
      <ol className="flex gap-1 overflow-x-auto pb-1">{STAGES.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} className="min-w-20 flex-1"><div className={`h-1.5 rounded-full ${i < at ? "bg-teal-700" : i === at ? (order.stage === "on_hold" ? "bg-amber-500" : "bg-teal-700") : "bg-stone-200"}`} /><span className={`mt-1.5 block text-xs ${i === at ? "font-semibold text-stone-900" : "text-stone-500"}`}>{code(s)}</span></li>)}</ol>
      {order.stage === "on_hold" && <p className="mt-2 text-sm text-amber-800">{t("On hold")}: {order.stageHistory?.at(-1)?.note}</p>}
      {next && !stopped && <p className="mt-2 text-xs text-stone-500">{t("From production on, the stage follows the entries, checks and challans by itself.")}</p>}
    </Panel>);
}
export function Profit({ id }) {
  const { t, money, num, code } = useErp(), q = useApi(`/costing/order/${id}`);
  return <Load q={q}>{(d) => {
    const groups = [...new Set([...Object.keys(d.estimate?.groups || {}), ...Object.keys(d.actual.groups || {})])];
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label={t(d.actual.basis === "invoiced" ? "Invoiced value" : "Value of work done")} value={money(d.actual.revenue)} /><Stat label={t("Actual cost")} value={money(d.actual.total)} hint={`${money(d.actual.perPiece)} ${t("per piece")}`} /><Stat label={t("Profit")} value={money(d.actual.profit)} tone={d.actual.profit < 0 ? "bad" : "good"} /><Stat label={t("Margin")} value={`${num(d.actual.margin, 1)}%`} hint={`${num(d.actual.hours, 1)} ${t("machine hours")}`} /></div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title={t("Estimate and actual")} flush><Table rows={groups.map((g) => ({ _id: g, e: d.estimate?.groups?.[g] || 0, a: d.actual.groups?.[g] || 0 }))} foot={{ e: money(d.estimate?.total), a: money(d.actual.total), d: money(d.actual.total - (d.estimate?.total || 0)) }} columns={[{ key: "_id", label: "Cost group", render: (r) => code(r._id) }, { key: "e", label: "Estimate", right: true, render: (r) => money(r.e) }, { key: "a", label: "Actual", right: true, render: (r) => money(r.a) }, { key: "d", label: "Difference", right: true, render: (r) => money(r.a - r.e) }]} /></Panel>
          <Panel title={t("Actual cost, line by line")} flush><Table rows={d.actual.rows.map((r, i) => ({ ...r, _id: i }))} columns={[{ key: "label", label: "Cost", render: (r) => t(r.label) }, { key: "source", label: "Where it comes from", render: (r) => t(r.source) }, { key: "amount", label: "Amount", right: true, render: (r) => money(r.amount) }]} /></Panel>
        </div>
      </div>);
  }}</Load>;
}
export default function OrderDetail() {
  const { id } = useParams(), ctx = useErp(), { t, date, num, money, code, can, seesMoney } = ctx, q = useApi(`/orders/${id}`), [params, setParams] = useSearchParams(), tab = params.get("tab") || "work", [edit, setEdit] = useState(false), navigate = useNavigate();
  const estimate = useApi(can("planning") || can("orders") ? `/planning/estimate/${id}` : null);
  return <Load q={q} rows={10}>{(o) => {
    const started = o.items.some((i) => i.producedQty > 0), open = !["invoiced", "closed", "cancelled"].includes(o.stage), delivered = o.items.some((i) => i.deliveredQty > i.invoicedQty);
    return (
      <>
        <PageHeader back={{ to: "/orders", label: "Orders" }} title={o.number} badge={<><Badge value={o.stage} />{o.priority !== "normal" && <Badge value={o.priority} />}</>} subtitle={<><Link className="link" to={`/parties/${o.partyId?._id}`}>{o.partyId?.name}</Link> · {code(o.type)}</>}>
          <Button size="sm" variant="secondary" onClick={print("job-card", id)}><FileText className="size-4" />{t("Job card")}</Button>
          {seesMoney && <Button size="sm" variant="secondary" onClick={print("order", id)}><FileText className="size-4" />{t("Order (PDF)")}</Button>}
          {can("challans", "create") && open && <Button size="sm" variant="secondary" onClick={() => navigate(`/challans/new?order=${id}`)}>{t("Make challan")}</Button>}
          {can("invoices", "create") && delivered && <Button size="sm" onClick={() => navigate(`/invoices/new?order=${id}`)}>{t("Make invoice")}</Button>}
          {can("orders", "create") && seesMoney && <Button size="sm" variant="secondary" onClick={() => setEdit("copy")}><Copy className="size-4" />{t("Copy")}</Button>}
          {can("orders", "edit") && open && <Button size="sm" variant="secondary" onClick={() => setEdit("edit")}><Pencil className="size-4" />{t("Edit")}</Button>}
        </PageHeader>
        <div className="space-y-5">
          <Stages order={o} can={can("orders", "edit")} />
          {o.delayReason && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900"><b>{t("Reason for delay")}:</b> {o.delayReason}</p>}
          <Tabs value={tab} onChange={(k) => setParams({ tab: k }, { replace: true })} items={[{ key: "work", label: t("Work") }, seesMoney && can("costing") && { key: "profit", label: t("Cost and profit") }, can("production") && { key: "production", label: t("Production") }, can("quality") && { key: "quality", label: t("Quality") }, can("challans") && { key: "challans", label: t("Challans") }, can("subcontract") && { key: "subcontract", label: t("Subcontract") }, { key: "history", label: t("History") }]} />
          {tab === "work" && <>
            <Panel title={t("Work")} flush><Table rows={o.items} columns={[
              { key: "description", label: "Work", render: (i) => <><span className="font-medium">{i.description || i.productType}</span><span className="block text-xs text-stone-500">{[i.productType, i.fabricType, i.workType].filter(Boolean).map((x) => t(x)).join(" · ")}</span></> },
              { key: "design", label: "Design", render: (i) => i.designId && <><Link className="link" to={`/designs/${i.designId._id}`}>{i.designId.name}</Link> <Badge value={i.designId.status} /></> },
              { key: "stitchesPerPiece", label: "Stitches per piece", right: true, render: (i) => num(i.stitchesPerPiece) }, { key: "qty", label: "Ordered", right: true, render: (i) => `${num(i.qty)} ${i.unit}` }, { key: "producedQty", label: "Made", right: true, render: (i) => num(i.producedQty) }, { key: "passedQty", label: "Passed", right: true, render: (i) => num(i.passedQty) }, { key: "rejectedQty", label: "Rejected", right: true, render: (i) => num(i.rejectedQty) }, { key: "deliveredQty", label: "Delivered", right: true, render: (i) => num(i.deliveredQty) }, seesMoney && { key: "invoicedQty", label: "Invoiced", right: true, render: (i) => num(i.invoicedQty) },
              seesMoney && { key: "amount", label: "Amount", right: true, render: (i) => <span title={calcLine({ ...i.billing, qty: i.qty, stitchesPerPiece: i.stitchesPerPiece, metres: i.metres }).formula}>{money(i.amount)}</span> },
            ].filter(Boolean)} foot={seesMoney ? { amount: money(o.amount) } : undefined} /></Panel>
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title={t("Details")}><Facts items={[[t("Date"), date(o.day)], [t("Due date"), date(o.dueDay)], [t("Customer's reference"), o.customerRef], [t("Branch"), o.branchId?.name], seesMoney && [t("Tax"), money(o.tax)], seesMoney && [t("Total"), money(o.total)], [t("Notes"), o.notes]]} /></Panel>
              {open && <Panel title={t("When will it be ready?")} note={t("An estimate from free machines, speed and your work hours")}><Load q={estimate} rows={2}>{(e) => (e.finish ? <><p className={`text-lg font-semibold ${e.late ? "text-red-700" : ""}`}>{date(e.finishDay)}{e.late && <span className="ml-2 text-sm font-medium">{t("after the due date")}</span>}</p><ul className="mt-2 space-y-1 text-sm text-stone-600">{e.items.map((i) => <li key={i.itemId}>{i.description}: {i.left ? `${num(i.left)} ${t("not planned yet")}${i.best ? ` · ${i.best.machine.code}, ${num(i.best.minutes / 60, 1)} ${t("machine hours")}` : ""}` : t("fully planned or made")}</li>)}</ul></> : <p className="text-sm text-stone-600">{t(e.reason || "No machine is available")}</p>)}</Load></Panel>}
            </div></>}
          {tab === "profit" && <Profit id={id} />}
          {tab === "production" && <ResourcePage embedded config={production} fixed={{ orderId: id }} defaults={{ orderId: o }} />}
          {tab === "quality" && <ResourcePage embedded config={inspections} fixed={{ orderId: id }} />}
          {tab === "challans" && <ResourcePage embedded config={challans} fixed={{ orderId: id }} />}
          {tab === "subcontract" && <ResourcePage embedded config={subcontract} fixed={{ orderId: id }} defaults={{ orderId: o }} />}
          {tab === "history" && <div className="grid gap-5 lg:grid-cols-2"><Panel title={t("Stage history")}><ol className="space-y-3">{[...(o.stageHistory || [])].reverse().map((s, i) => <li key={i} className="text-sm"><Badge value={s.stage} /> <span className="text-stone-500">{date(s.at, true)} · {s.by}</span>{s.note && <p className="mt-1">{s.note}</p>}</li>)}</ol></Panel>{can("audit") && <Panel><Timeline id={id} /></Panel>}</div>}
        </div>
        {edit && <FormDrawer title={edit === "copy" ? "New order" : "Edit order"} size="xl" isNew={edit === "copy"} url={edit === "copy" ? "/orders" : `/orders/${id}`} method={edit === "copy" ? "post" : "patch"} onClose={() => setEdit(false)} onDone={(d) => edit === "copy" && navigate(`/orders/${d._id}`)}
          initial={edit === "copy" ? { ...o, _id: undefined, day: ctx.today, dueDay: "", branchId: o.branchId?._id, items: o.items.map(({ _id, ...i }) => i), delayReason: "" } : { ...o, branchId: o.branchId?._id }}
          fields={edit === "edit" && started ? [{ type: "note", key: "n", label: "Work has started, so only quantities, dates and notes can change." }, ...orderForm.filter((f) => ["dueDay", "priority", "customerRef", "notes", "delayReason"].includes(f.key)), { ...orderForm.find((f) => f.key === "items"), fixed: true, show: undefined }] : orderForm} extra={(v, c) => c.seesMoney && <OrderTotals values={v} ctx={c} />} />}
      </>);
  }}</Load>;
}
