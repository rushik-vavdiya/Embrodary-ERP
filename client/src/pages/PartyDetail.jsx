import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Pencil } from "lucide-react";
import Button from "../components/Button.jsx";
import { FormDrawer } from "../components/ui/Form.jsx";
import Timeline from "../components/ui/Timeline.jsx";
import { Badge, Facts, Load, PageHeader, Panel, Stat, Table } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { parties } from "../resources/sales.jsx";
import { useApi } from "../store/index.js";
import { LANGUAGE_NAMES } from "../lib/i18n.js";

export default function PartyDetail() {
  const { id } = useParams(), { t, date, money, code, can, seesMoney } = useErp(), q = useApi(`/parties/${id}/overview`), [edit, setEdit] = useState(false);
  return <Load q={q} rows={8}>{({ party: p, orders, rateCards, balance, openInvoices }) => (
    <>
      <PageHeader back={{ to: "/parties", label: "Parties" }} title={p.name} badge={p.kinds.map((k) => <Badge key={k} tone="grey">{code(k)}</Badge>)} subtitle={[p.code, p.city].filter(Boolean).join(" · ")}>
        {can("accounts") && <Link className="link text-sm" to={`/accounts?tab=statement&partyId=${id}`}>{t("Statement")}</Link>}
        {can("parties", "edit") && <Button size="sm" variant="secondary" onClick={() => setEdit(true)}><Pencil className="size-4" />{t("Edit")}</Button>}
      </PageHeader>
      <div className="space-y-5">
        {balance && <div className="grid gap-3 sm:grid-cols-3"><Stat label={t("They owe us")} value={money(balance.receivable)} /><Stat label={t("We owe them")} value={money(balance.payable)} /><Stat label={t("Credit limit")} value={p.creditLimit ? money(p.creditLimit) : t("No limit")} tone={p.creditLimit && balance.receivable > p.creditLimit ? "bad" : undefined} hint={p.creditLimit && balance.receivable > p.creditLimit ? t("Over the limit") : null} /></div>}
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title={t("Details")}><Facts items={[[t("Contact person"), p.contact], [t("Phone"), p.phone && <a className="link" href={`tel:${p.phone}`}>{p.phone}</a>], [t("Email"), p.email && <a className="link" href={`mailto:${p.email}`}>{p.email}</a>], ["GSTIN", p.gstin], [t("Address"), [p.address, p.city, p.state, p.pincode].filter(Boolean).join(", ")], [t("Payment terms"), t("{{count}} days", { count: p.paymentTerms })], [t("Language for documents"), LANGUAGE_NAMES[p.language]], [t("Notes"), p.notes]]} /></Panel>
          {can("orders") && <Panel title={t("Last orders")} flush><Table rows={orders} empty="No orders yet" columns={[{ key: "number", label: "Order", render: (o) => <Link className="link" to={`/orders/${o._id}`}>{o.number}</Link> }, { key: "day", label: "Date", render: (o) => date(o.day) }, { key: "dueDay", label: "Due date", render: (o) => date(o.dueDay) }, { key: "stage", label: "Stage", render: (o) => <Badge value={o.stage} /> }, seesMoney && { key: "total", label: "Total", right: true, render: (o) => money(o.total) }].filter(Boolean)} /></Panel>}
          {balance && <Panel title={t("Unpaid invoices and bills")} flush><Table rows={openInvoices} empty="Nothing is unpaid" columns={[{ key: "number", label: "Number", render: (i) => <Link className="link" to={`/invoices/${i._id}`}>{i.number}</Link> }, { key: "kind", label: "Type", render: (i) => code(i.kind) }, { key: "dueDay", label: "Due date", render: (i) => date(i.dueDay) }, { key: "balance", label: "Balance", right: true, render: (i) => money(i.balance) }]} /></Panel>}
          {can("quotations") && <Panel title={t("Rate cards")} flush><Table rows={rateCards} empty="No rates agreed yet" columns={[{ key: "name", label: "Name" }, { key: "method", label: "Charged by", render: (r) => code(r.method) }, { key: "rate", label: "Rate", right: true, render: (r) => money(r.rate) }, { key: "validTo", label: "Valid till", render: (r) => date(r.validTo) }]} /></Panel>}
          {can("audit") && <Panel><Timeline id={id} /></Panel>}
        </div>
      </div>
      {edit && <FormDrawer title="Edit" size="lg" isNew={false} fields={parties.form} initial={p} url={`/parties/${id}`} method="patch" onClose={() => setEdit(false)} />}
    </>)}</Load>;
}
