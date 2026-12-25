import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CircleDot, Clock, Cog, PauseCircle, PenTool, PlayCircle, Power, Printer, Replace, Settings2, Wrench } from "lucide-react";
import Drawer from "../components/ui/Drawer.jsx";
import Form from "../components/ui/Form.jsx";
import { useBranch } from "../components/ui/Period.jsx";
import { Badge, Load, PageHeader } from "../components/ui/index.jsx";
import Button from "../components/Button.jsx";
import { MACHINE_STATUSES } from "../config/enums.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { openPdf } from "../lib/download.js";
import { useApi } from "../store/index.js";

export const STATUS_ICON = { running: PlayCircle, idle: PauseCircle, setup: Settings2, thread_change: Replace, design_change: PenTool, maintenance: Wrench, breakdown: AlertTriangle, offline: Power };
export const STATUS_EDGE = { running: "border-t-emerald-600", idle: "border-t-amber-500", setup: "border-t-sky-600", thread_change: "border-t-sky-600", design_change: "border-t-sky-600", maintenance: "border-t-orange-500", breakdown: "border-t-red-600", offline: "border-t-stone-400" };
export const since = (date, t) => { const m = Math.max(0, Math.floor((Date.now() - new Date(date)) / 60000)); return m < 60 ? t("{{count}} min", { count: m }) : m < 1440 ? t("{{hours}} h {{minutes}} min", { hours: Math.floor(m / 60), minutes: m % 60 }) : t("{{count}} days", { count: Math.floor(m / 1440) }); };
export function StatusForm({ machine, onDone }) {
  const { t, code } = useErp(), [status, setStatus] = useState(machine.status), need = ["breakdown", "maintenance", "idle"].includes(status);
  return (
    <div className="p-5">
      <div className="mb-5 grid grid-cols-2 gap-2">{MACHINE_STATUSES.map((s) => { const Icon = STATUS_ICON[s]; return <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={`flex min-h-14 items-center gap-2.5 rounded-lg border px-3 text-left text-sm ${status === s ? "border-teal-700 bg-teal-50 font-medium" : "border-stone-300 hover:border-stone-400"}`}><Icon className="size-5 shrink-0" />{code(s)}</button>; })}</div>
      <Form key={status} padded={false} large submit="Save status" url={`/machines/${machine._id}/status`} onDone={onDone} transform={(b) => ({ ...b, status })} fields={[{ key: "reasonId", label: "Reason", type: "lib", from: "downtime", by: "_id", required: need, span: 6, show: () => status !== "running" }, { key: "note", label: "Note", span: 6 }]} />
      {!need && status !== "running" && <p className="mt-2 text-xs text-stone-500">{t("The reason is used in the downtime report.")}</p>}
    </div>
  );
}
export default function Floor() {
  const { t, num, can, date, code } = useErp(), [branchId, branch] = useBranch(), q = useApi("/machines/floor", { branchId }, { pollingInterval: 60000 }), [open, setOpen] = useState(null), [only, setOnly] = useState(null), [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(i); }, []);
  const count = (s) => q.data?.filter((m) => m.status === s).length || 0;
  return (
    <>
      <PageHeader title={t("Production floor")} subtitle={t("Every machine, updated live as people change its status")}>{branch}<Button size="sm" variant="secondary" onClick={() => openPdf("/documents/machine-labels")}><Printer className="size-4" />{t("QR labels")}</Button></PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">{MACHINE_STATUSES.filter(count).map((s) => <button key={s} aria-pressed={only === s} onClick={() => setOnly(only === s ? null : s)} className={`rounded-full border px-3 py-1.5 text-sm ${only === s ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white hover:border-stone-400"}`}>{code(s)} <b className="font-semibold">{count(s)}</b></button>)}</div>
      <Load q={q} empty={{ title: "No machines yet", text: "Add your machines first. They appear here at once.", icon: Cog }}>{(list) => (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{list.filter((m) => !only || m.status === only).map((m) => {
          const Icon = STATUS_ICON[m.status] || CircleDot, pct = m.job?.qty ? Math.min(100, (m.job.doneQty / m.job.qty) * 100) : 0;
          return (
            <article key={m._id} className={`panel flex flex-col border-t-4 p-4 ${STATUS_EDGE[m.status]}`}>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><Link to={`/machines/${m._id}`} className="block truncate text-base font-semibold hover:underline">{m.code}</Link><p className="truncate text-sm text-stone-500">{m.name} · {t("{{count}} heads", { count: m.heads })}</p></div><Icon className="size-6 shrink-0 text-stone-500" /></div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><Badge value={m.status} /><span className="inline-flex items-center gap-1 text-stone-500"><Clock className="size-3.5" />{since(m.statusSince, t)}</span></div>
              {m.statusReason && <p className="mt-1.5 text-sm text-stone-600">{t(m.statusReason)}</p>}
              {!!m.faults && <p className="mt-1.5 inline-flex items-center gap-1 text-sm text-red-700"><AlertTriangle className="size-4" />{t("{{count}} heads need repair", { count: m.faults })}</p>}
              <div className="mt-3 flex-1 border-t border-stone-100 pt-3 text-sm">{m.job ? <><p className="font-medium">{m.job.item}</p><div className="mt-2 h-1.5 rounded-full bg-stone-200"><div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} /></div><p className="mt-1 text-xs text-stone-500">{num(m.job.doneQty)} / {num(m.job.qty)} · {t("planned till")} {date(m.job.plannedEnd, true)}</p></> : <p className="text-stone-500">{t("No job planned")}</p>}</div>
              <div className="mt-3 flex items-center justify-between gap-2"><p className="text-xs text-stone-500">{t("Today")}: <b className="text-stone-900">{num(m.pieces)}</b> {t("pieces")}</p>{can("machines", "edit") && <Button size="sm" variant="secondary" onClick={() => setOpen(m)}>{t("Change status")}</Button>}</div>
            </article>);
        })}</div>)}</Load>
      {open && <Drawer title={`${open.code} · ${open.name}`} subtitle={t("Change status")} onClose={() => setOpen(null)}><StatusForm machine={open} onDone={() => setOpen(null)} /></Drawer>}
    </>
  );
}
