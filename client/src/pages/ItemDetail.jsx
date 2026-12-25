import { useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeftRight, Pencil } from "lucide-react";
import Button from "../components/Button.jsx";
import { FormDrawer } from "../components/ui/Form.jsx";
import ResourcePage from "../components/ui/ResourcePage.jsx";
import Timeline from "../components/ui/Timeline.jsx";
import { Facts, Load, PageHeader, Panel, Stat, Table } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { items, moveForm, movements } from "../resources/production.jsx";
import { useApi } from "../store/index.js";

export default function ItemDetail() {
  const { id } = useParams(), { t, num, money, code, can, today } = useErp(), q = useApi(`/inventory/items/${id}`), levels = useApi(`/inventory/items/${id}/levels`), [open, setOpen] = useState(null), costs = can("costing") || can("purchases");
  return <Load q={q}>{(i) => {
    const rows = levels.data || [], qty = rows.reduce((s, r) => s + r.qty, 0), value = rows.reduce((s, r) => s + (r.value || 0), 0);
    return (
      <>
        <PageHeader back={{ to: "/inventory", label: "Inventory" }} title={i.name} subtitle={[i.code, code(i.category), i.shade].filter(Boolean).join(" · ")}>
          {can("inventory", "create") && <Button size="sm" onClick={() => setOpen("move")}><ArrowLeftRight className="size-4" />{t("Move stock")}</Button>}
          {can("inventory", "edit") && <Button size="sm" variant="secondary" onClick={() => setOpen("edit")}><Pencil className="size-4" />{t("Edit")}</Button>}
        </PageHeader>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label={t("In stock")} value={`${num(qty)} ${i.unit}`} tone={i.minStock && qty < i.minStock ? "bad" : undefined} hint={i.minStock ? `${t("Minimum stock")} ${num(i.minStock)}` : undefined} />{costs && <Stat label={t("Value")} value={money(value)} />}{costs && <Stat label={t("Average cost")} value={money(qty ? Math.round(value / qty) : 0)} />}<Stat label={t("Reorder quantity")} value={num(i.reorderQty || 0)} /></div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title={t("Stock by warehouse")} flush><Table rows={rows} empty="No stock yet" columns={[{ key: "w", label: "Warehouse", render: (r) => r.warehouseId?.name }, { key: "qty", label: "Quantity", right: true, render: (r) => `${num(r.qty)} ${i.unit}` }, ...(costs ? [{ key: "value", label: "Value", right: true, render: (r) => money(r.value) }] : [])]} /></Panel>
            <Panel title={t("Details")}><Facts items={[[t("Supplier"), i.supplierId?.name], ["HSN / SAC", i.hsn], [t("Tax rate"), i.taxRate !== undefined && `${num(i.taxRate)}%`], [t("Notes"), i.notes]]} /></Panel>
          </div>
          <div><h2 className="mb-2 text-sm font-semibold">{t("Stock movements")}</h2><ResourcePage embedded config={{ ...movements, form: null, filters: [] }} fixed={{ itemId: id }} /></div>
          {can("audit") && <Panel><Timeline id={id} /></Panel>}
        </div>
        {open === "edit" && <FormDrawer title="Edit" size="lg" isNew={false} fields={items.form} initial={items.toForm?.(i) ?? i} url={`/inventory/items/${id}`} method="patch" onClose={() => setOpen(null)} />}
        {open === "move" && <FormDrawer title="Move stock" fields={moveForm} initial={{ type: "issue", day: today, itemId: i }} url="/inventory/movements" onClose={() => setOpen(null)} />}
      </>);
  }}</Load>;
}
