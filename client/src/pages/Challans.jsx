import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FileText, Plus, Undo2 } from "lucide-react";
import Button from "../components/Button.jsx";
import Form from "../components/ui/Form.jsx";
import ResourcePage from "../components/ui/ResourcePage.jsx";
import Timeline from "../components/ui/Timeline.jsx";
import { Action, Badge, Facts, Load, Menu, PageHeader, Panel, Table } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { LANGUAGE_NAMES } from "../lib/i18n.js";
import { challans } from "../resources/production.jsx";
import { branch } from "../resources/sales.jsx";
import { useApi } from "../store/index.js";
import { print } from "./OrderDetail.jsx";

export default function Challans() {
  const { t, can } = useErp(), navigate = useNavigate();
  return <ResourcePage config={{ ...challans, headerExtra: () => (can("challans", "create") || can("fabric", "create")) && <Button size="sm" onClick={() => navigate("/challans/new")}><Plus className="size-4" />{t("New challan")}</Button> }} />;
}
const transport = [{ key: "transporterId", label: "Transporter", type: "pick", source: "transporter", span: 2 }, { key: "vehicle", label: "Vehicle", span: 2 }, { key: "ewayBill", label: "E-way bill number", span: 2 }, { key: "receivedBy", label: "Received by" }, branch, { key: "notes", label: "Notes", type: "textarea", rows: 2 }];
export function NewChallan() {
  const { t, num, date, today, can } = useErp(), navigate = useNavigate(), [params, setParams] = useSearchParams(), order = params.get("order"), kinds = [can("challans", "create") && "delivery", can("fabric", "create") && "fabric_in", (can("challans", "create") || can("fabric", "create")) && "fabric_out"].filter(Boolean), kind = params.get("kind") || (order ? "delivery" : kinds[0]);
  const ready = useApi(kind === "delivery" ? "/challans/ready" : null), [party, setParty] = useState(null), [qty, setQty] = useState({});
  const list = useMemo(() => (Array.isArray(ready.data) ? ready.data : []), [ready.data]), rows = list.filter((r) => r.partyId === party);
  useEffect(() => { if (!list.length) return; const first = order && list.find((r) => r.orderId === order); if (first && !party) { setParty(first.partyId); setQty(Object.fromEntries(list.filter((r) => r.orderId === order).map((r) => [r.itemId, r.ready]))); } }, [list, order]);
  const customers = [...new Map(list.map((r) => [r.partyId, r.party]))], chosen = rows.filter((r) => qty[r.itemId] > 0);
  const done = (d) => navigate(`/challans/${d._id}`);
  return (
    <>
      <PageHeader back={{ to: "/challans", label: "Challans" }} title={t("New challan")} />
      <div className="mb-5 flex flex-wrap gap-2">{kinds.map((k) => <Button key={k} variant={k === kind ? "primary" : "secondary"} onClick={() => { setParams({ kind: k }); setParty(null); setQty({}); }}>{t({ delivery: "Deliver finished goods", fabric_in: "Receive customer fabric", fabric_out: "Return customer fabric" }[k])}</Button>)}</div>
      {kind === "delivery" ? <Load q={ready} empty={{ title: "Nothing is ready to deliver", text: "Pieces must be made, and checked if your settings ask for it, before a delivery challan." }}>{() => (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
          <Panel title={t("Goods")}>
            <label className="block text-[13px] font-medium">{t("Customer")}<select className="control mt-1.5" value={party || ""} onChange={(e) => { setParty(e.target.value); setQty({}); }}><option value="">{t("Choose…")}</option>{customers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            {party && <div className="mt-4"><Table keyOf={(r) => r.itemId} rows={rows} columns={[{ key: "number", label: "Order" }, { key: "description", label: "Work" }, { key: "dueDay", label: "Due date", render: (r) => date(r.dueDay) }, { key: "ready", label: "Ready", right: true, render: (r) => `${num(r.ready)} ${r.unit}` }, { key: "send", label: "Send now", right: true, render: (r) => <input type="number" min="0" max={r.ready} step="any" aria-label={`${t("Send now")} ${r.number}`} className="control ml-auto h-9 w-28 text-right" value={qty[r.itemId] ?? ""} onChange={(e) => setQty({ ...qty, [r.itemId]: e.target.value === "" ? undefined : Number(e.target.value) })} /> }]} /><button className="link mt-3 text-sm" onClick={() => setQty(Object.fromEntries(rows.map((r) => [r.itemId, r.ready])))}>{t("Send everything that is ready")}</button></div>}
          </Panel>
          <Panel title={t("Transport")}><Form padded={false} submit="Save challan" canSave={chosen.length > 0} url="/challans" initial={{ day: today }} fields={[{ key: "day", label: "Date", type: "date", required: true, span: 6 }, ...transport]} onDone={done} transform={(b) => ({ ...b, kind, partyId: party, orderId: new Set(chosen.map((r) => r.orderId)).size === 1 ? chosen[0].orderId : null, branchId: b.branchId || chosen[0]?.branchId || null, lines: chosen.map((r) => ({ orderId: r.orderId, itemId: r.itemId, description: r.description, qty: qty[r.itemId], unit: r.unit })) })} /></Panel>
        </div>)}</Load> : (
        <Panel className="max-w-[1600px]"><Form key={kind} padded={false} submit="Save challan" url="/challans" initial={{ day: today, lines: [{ unit: "m" }] }} onDone={done} transform={(b) => ({ ...b, kind, lines: b.lines.map((l) => ({ ...l, orderId: b.orderId || null })) })}
          fields={[{ key: "partyId", label: "Customer", type: "pick", source: "party", required: true }, { key: "orderId", label: "Order", type: "pick", source: "order", params: (r) => ({ partyId: r.partyId?._id }), hint: "Left empty, the fabric can be used for any order of this customer" }, { key: "day", label: "Date", type: "date", required: true }, { key: "partyRef", label: "Customer's challan number" }, { key: "lines", label: "Fabric", type: "lines", required: true, blank: { unit: "m" }, fields: [{ key: "fabric", label: "Fabric", type: "lib", from: "fabric", required: true, span: 2 }, { key: "qty", label: "Metres", type: "number", required: true, span: 2 }, { key: "note", label: "Note", span: 2 }] }, ...transport]} /></Panel>)}
    </>
  );
}
export function ChallanDetail() {
  const { id } = useParams(), { t, date, num, code, can } = useErp(), navigate = useNavigate(), q = useApi(`/challans/${id}`);
  return <Load q={q}>{(d) => (
    <>
      <PageHeader back={{ to: "/challans", label: "Challans" }} title={d.number} badge={<><Badge value={d.kind} /><Badge value={d.status} /></>} subtitle={<Link className="link" to={`/parties/${d.partyId?._id || d.partyId}`}>{d.party?.name}</Link>}>
        <Menu text="PDF" icon={FileText} items={Object.entries(LANGUAGE_NAMES).map(([k, label]) => ({ label, onClick: print("challan", id, { lang: k }) }))} />
        {d.status === "posted" && can("challans", "approve") && <Action icon={Undo2} className="text-red-700" url={`/challans/${id}/cancel`} ask={{ title: "Cancel this challan?", text: "The goods are counted as not moved.", reason: true }}>{t("Cancel challan")}</Action>}
        {d.kind === "delivery" && d.status === "posted" && !d.invoiced && can("invoices", "create") && d.lines[0]?.orderId && <Button size="sm" onClick={() => navigate(`/invoices/new?order=${d.orderId?._id || d.orderId || d.lines[0].orderId}`)}>{t("Make invoice")}</Button>}
      </PageHeader>
      <div className="space-y-5"><Panel title={t("Goods")} flush><Table rows={d.lines} columns={[{ key: "d", label: "Description", render: (l) => l.description || (l.fabric && t(l.fabric)) }, { key: "qty", label: "Quantity", right: true, render: (l) => `${num(l.qty)} ${l.unit}` }, { key: "note", label: "Note" }]} /></Panel>
        <div className="grid gap-5 lg:grid-cols-2"><Panel title={t("Details")}><Facts items={[[t("Date"), date(d.day)], [t("Order"), d.orderId?.number && <Link className="link" to={`/orders/${d.orderId._id}`}>{d.orderId.number}</Link>], [t("Customer's challan number"), d.partyRef], [t("Transporter"), d.transporterId?.name], [t("Vehicle"), d.vehicle], [t("E-way bill number"), d.ewayBill], [t("Received by"), d.receivedBy], [t("Type"), code(d.kind)], [t("Notes"), d.notes], [t("Reason for cancelling"), d.cancelReason]]} /></Panel>{can("audit") && <Panel><Timeline id={id} /></Panel>}</div></div>
    </>)}</Load>;
}
