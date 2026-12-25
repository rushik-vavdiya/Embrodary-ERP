import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, Pencil, Printer, QrCode } from "lucide-react";
import Button from "../components/Button.jsx";
import Chart from "../components/ui/Chart.jsx";
import Drawer from "../components/ui/Drawer.jsx";
import { FormDrawer } from "../components/ui/Form.jsx";
import { Action, Badge, Facts, Load, PageHeader, Panel, Stat, Table } from "../components/ui/index.jsx";
import Timeline from "../components/ui/Timeline.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { machines } from "../resources/production.jsx";
import { useApi } from "../store/index.js";
import { StatusForm, since } from "./Floor.jsx";
import { print } from "./OrderDetail.jsx";

function Qr({ id }) { const { t } = useErp(), q = useApi(`/machines/${id}/qr`); return <Load q={q}>{(d) => <div className="p-5 text-center"><div className="mx-auto w-56" dangerouslySetInnerHTML={{ __html: d.svg }} /><p className="mt-3 font-semibold">{d.code}</p><p className="text-xs break-all text-stone-500">{d.url}</p><p className="mt-3 text-sm text-stone-600">{t("Scan it with a phone to open the operator screen on this machine.")}</p><Button className="mt-4" onClick={print("machine-label", id)}><Printer className="size-4" />{t("Print label")}</Button></div>}</Load>; }
export default function MachineDetail() {
  const { id } = useParams(), ctx = useErp(), { t, date, num, money, code, can, seesMoney } = ctx, q = useApi(`/machines/${id}/detail`), [open, setOpen] = useState(null);
  return <Load q={q} rows={10}>{(d) => {
    const m = d.machine, p = d.performance, faults = m.headFaults.filter((f) => !f.fixedAt), bad = new Set(faults.map((f) => f.head)), rejects = Object.fromEntries(d.headRejects.map((h) => [h.head, h.rejects]));
    return (
      <>
        <PageHeader back={{ to: "/machines", label: "Machines" }} title={`${m.code} · ${m.name}`} badge={<Badge value={m.status} />} subtitle={`${since(m.statusSince, t)}${m.statusReason ? ` · ${t(m.statusReason)}` : ""}`}>
          {can("machines", "edit") && <Button size="sm" onClick={() => setOpen("status")}>{t("Change status")}</Button>}
          <Button size="sm" variant="secondary" onClick={() => setOpen("qr")}><QrCode className="size-4" />{t("QR code")}</Button>
          {can("machines", "edit") && <Button size="sm" variant="secondary" onClick={() => setOpen("fault")}><AlertTriangle className="size-4" />{t("Report a head")}</Button>}
          {can("machines", "edit") && <Button size="sm" variant="secondary" onClick={() => setOpen("edit")}><Pencil className="size-4" />{t("Edit")}</Button>}
        </PageHeader>
        <div className="space-y-5">
          <p className="text-sm text-stone-500">{t("Last 30 days")}: {date(d.from)} – {date(d.to)}</p>
          {p && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6"><Stat label={t("Good pieces")} value={num(p.pieces)} hint={`${num(p.rejects)} ${t("rejected")}`} /><Stat label={t("Machine stitches")} value={num(p.machineStitches)} /><Stat label={t("In use")} value={`${num(p.utilisation, 1)}%`} hint={t("Running time in the time it was switched on")} /><Stat label={t("Efficiency")} value={`${num(p.efficiency, 1)}%`} hint={t("Stitches made against safe speed")} />{seesMoney && <Stat label={t("Work value")} value={money(p.earned, 0)} />}{seesMoney && <Stat label={t("Direct cost")} value={money(p.cost, 0)} hint={`${t("Left over")} ${money(p.contribution, 0)}`} />}</div>}
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title={t("Heads")} note={t("Red heads need repair. The small number is rejects counted on that head.")}>
              <div className="flex flex-wrap gap-1.5">{Array.from({ length: m.heads }, (_, i) => i + 1).map((h) => <span key={h} title={faults.find((f) => f.head === h)?.note} className={`flex size-11 flex-col items-center justify-center rounded-md border text-sm ${bad.has(h) ? "border-red-600 bg-red-50 font-semibold text-red-800" : "border-stone-200"}`}>{h}{rejects[h] ? <span className="text-[10px] leading-none text-stone-500">{num(rejects[h])}</span> : null}</span>)}</div>
              {!!faults.length && <ul className="mt-4 divide-y divide-stone-100 border-t border-stone-100">{faults.map((f) => <li key={f.head} className="flex items-center justify-between gap-3 py-2 text-sm"><span><b>{t("Head")} {f.head}</b> · {f.note || t("No note")}<span className="block text-xs text-stone-500">{date(f.since, true)}</span></span>{can("machines", "edit") && <Action url={`/machines/${id}/faults/${f.head}/fix`}>{t("Repaired")}</Action>}</li>)}</ul>}
            </Panel>
            <Panel title={t("Details")}><Facts items={[[t("Machine type"), m.typeId?.name && t(m.typeId.name)], [t("Manufacturer"), m.manufacturer], [t("Model"), m.model], [t("Serial number"), m.serial], [t("Heads and needles"), `${m.heads} × ${m.needles}`], [t("Head spacing"), m.headSpacing && `${num(m.headSpacing)} mm`], [t("Embroidery area"), m.areaWidth && `${num(m.areaWidth)} × ${num(m.areaHeight)} mm`], [t("Safe RPM"), `${num(m.safeRpm)} / ${num(m.maxRpm)}`], [t("Power"), m.powerKw && `${num(m.powerKw)} kW`], [t("Location"), [m.branchId?.name, m.location].filter(Boolean).join(" · ")], [t("Installation date"), date(m.installDay)], seesMoney && [t("Purchase price"), m.price && money(m.price)], [t("Total stitches"), num(m.totalStitches)], [t("Running hours"), num(m.runMinutes / 60, 0)], [t("Usual operators"), m.operators?.map((o) => o.employeeId?.name).filter(Boolean).join(", ")], [t("Notes"), m.notes]]} /></Panel>
            <Chart title={t("Why it stood still (minutes)")} data={d.downtime.slice(0, 8)} x="reason" labelOf={code} kind="rank" series={[{ key: "minutes", name: "Minutes", color: 1 }]} format={num} />
            <Panel title={t("Maintenance")} flush actions={<Link className="link text-sm" to={`/maintenance?machineId=${id}`}>{t("Open")}</Link>}><Table rows={d.maintenance.slice(0, 8)} empty="No maintenance recorded" columns={[{ key: "title", label: "Work" }, { key: "type", label: "Type", render: (x) => code(x.type) }, { key: "d", label: "Date", render: (x) => date(x.doneDay || x.dueDay) }, { key: "status", label: "Status", render: (x) => <Badge value={x.status} /> }]} /></Panel>
            <Panel title={t("Status history")} flush><div className="max-h-96 overflow-y-auto"><Table rows={d.history} columns={[{ key: "status", label: "Status", render: (h) => <Badge value={h.status} /> }, { key: "startedAt", label: "From", render: (h) => date(h.startedAt, true) }, { key: "minutes", label: "Minutes", right: true, render: (h) => num(h.endedAt ? h.minutes : (Date.now() - new Date(h.startedAt)) / 60000, 0) }, { key: "reason", label: "Reason", render: (h) => [h.reason && t(h.reason), h.note].filter(Boolean).join(" · ") }]} /></div></Panel>
            {can("audit") && <Panel><Timeline id={id} /></Panel>}
          </div>
        </div>
        {open === "status" && <Drawer title={m.code} subtitle={t("Change status")} onClose={() => setOpen(null)}><StatusForm machine={m} onDone={() => setOpen(null)} /></Drawer>}
        {open === "qr" && <Drawer title={t("QR code")} onClose={() => setOpen(null)}><Qr id={id} /></Drawer>}
        {open === "fault" && <FormDrawer title="Report a head" url={`/machines/${id}/faults`} fields={[{ key: "head", label: "Head number", type: "number", required: true }, { key: "note", label: "What is wrong?", span: 6 }]} onClose={() => setOpen(null)} />}
        {open === "edit" && <FormDrawer title="Edit" size="lg" isNew={false} fields={machines.form} initial={machines.toForm(m)} url={`/machines/${id}`} method="patch" onClose={() => setOpen(null)} />}
      </>);
  }}</Load>;
}
