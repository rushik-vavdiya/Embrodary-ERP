import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, FileText, Pencil, Send, X } from "lucide-react";
import Button from "../components/Button.jsx";
import { FormDrawer } from "../components/ui/Form.jsx";
import Timeline from "../components/ui/Timeline.jsx";
import { Action, Badge, Facts, Load, Menu, PageHeader, Panel, Table } from "../components/ui/index.jsx";
import { calcLine } from "../../../shared/billing.js";
import { addDays } from "../../../shared/format.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { LANGUAGE_NAMES } from "../lib/i18n.js";
import { quotations } from "../resources/sales.jsx";
import { useApi } from "../store/index.js";
import { print } from "./OrderDetail.jsx";

export default function QuotationDetail() {
  const { id } = useParams(), ctx = useErp(), { t, date, num, money, code, can, today } = ctx, q = useApi(`/quotations/${id}`), [edit, setEdit] = useState(false), [convert, setConvert] = useState(false), navigate = useNavigate();
  return <Load q={q} rows={8}>{(d) => {
    const open = ["enquiry", "draft", "sent"].includes(d.status), url = `/quotations/${id}/status`, mine = can("quotations", "edit");
    return (
      <>
        <PageHeader back={{ to: "/quotations", label: "Enquiries and quotations" }} title={d.number} badge={<Badge value={d.status} />} subtitle={d.partyId ? <Link className="link" to={`/parties/${d.partyId._id}`}>{d.partyId.name}</Link> : `${d.prospect?.name || ""} ${d.prospect?.phone || ""}`}>
          <Menu text="PDF" icon={FileText} items={Object.entries(LANGUAGE_NAMES).map(([k, label]) => ({ label, onClick: print("quotation", id, { lang: k }) }))} />
          {mine && open && <Button size="sm" variant="secondary" onClick={() => setEdit(true)}><Pencil className="size-4" />{t("Edit")}</Button>}
          {mine && d.status === "enquiry" && <Action url={url} body={{ status: "draft" }}>{t("Make quotation")}</Action>}
          {mine && d.status === "draft" && <Action icon={Send} url={url} body={{ status: "sent" }}>{t("Mark as sent")}</Action>}
          {mine && ["draft", "sent"].includes(d.status) && <Action icon={Check} url={url} body={{ status: "accepted" }}>{t("Accepted")}</Action>}
          {mine && open && <Action icon={X} className="text-red-700" url={url} body={{ status: "rejected" }} ask={{ title: "Why was it rejected?", reason: true, action: "Save" }}>{t("Rejected")}</Action>}
          {can("orders", "create") && ["sent", "accepted", "draft"].includes(d.status) && <Button size="sm" onClick={() => setConvert(true)}>{t("Make order")}</Button>}
          {d.orderId && <Button size="sm" onClick={() => navigate(`/orders/${d.orderId._id || d.orderId}`)}>{t("Open the order")}</Button>}
        </PageHeader>
        <div className="space-y-5">
          <Panel title={t("Work")} flush><Table empty="No work lines yet. Edit the enquiry to add them." rows={d.items} foot={{ amount: money(d.amount) }} columns={[{ key: "w", label: "Work", render: (i) => <><span className="font-medium">{i.description || i.productType}</span><span className="block text-xs text-stone-500">{[i.designId?.name, i.productType, i.fabricType, i.workType].filter(Boolean).map((x) => t(x)).join(" · ")}</span></> }, { key: "qty", label: "Quantity", right: true, render: (i) => `${num(i.qty)} ${i.unit}` }, { key: "st", label: "Stitches per piece", right: true, render: (i) => num(i.stitchesPerPiece) }, { key: "m", label: "Charged by", render: (i) => code(i.billing?.method) }, { key: "f", label: "Formula", render: (i) => <span className="text-xs text-stone-600">{calcLine({ ...i.billing, qty: i.qty, stitchesPerPiece: i.stitchesPerPiece, metres: i.metres }).formula}</span> }, { key: "amount", label: "Amount", right: true, render: (i) => money(i.amount) }]} /></Panel>
          <div className="grid gap-5 lg:grid-cols-2"><Panel title={t("Details")}><Facts items={[[t("Date"), date(d.day)], [t("Valid till"), date(d.validTill)], [t("Order type"), code(d.type)], [t("Tax"), money(d.tax)], [t("Total"), money(d.total)], [t("Reason"), d.rejectReason], [t("Notes"), d.notes], [t("Terms"), d.terms]]} /></Panel>{can("audit") && <Panel><Timeline id={id} /></Panel>}</div>
        </div>
        {edit && <FormDrawer title="Edit" size="xl" isNew={false} fields={quotations.form} initial={quotations.toForm(d)} extra={quotations.formExtra} url={`/quotations/${id}`} method="patch" onClose={() => setEdit(false)} />}
        {convert && <FormDrawer title="Make order" url={`/quotations/${id}/convert`} initial={{ partyId: d.partyId, dueDay: addDays(today, 7) }} submit="Make order" onClose={() => setConvert(false)} onDone={(o) => navigate(`/orders/${o._id}`)} fields={[{ key: "partyId", label: "Customer", type: "pick", source: "party", required: true, span: 6, show: () => !d.partyId, hint: "Add the new customer under Parties first" }, { key: "dueDay", label: "Due date", type: "date", span: 6 }]} />}
      </>);
  }}</Load>;
}
