import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronLeft, ChevronRight, GripVertical, QrCode } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../components/Button.jsx";
import Drawer from "../components/ui/Drawer.jsx";
import { FormDrawer } from "../components/ui/Form.jsx";
import { Action, Badge, Busy, Facts, Load, PageHeader, Panel, Table, Tabs, confirm } from "../components/ui/index.jsx";
import { addDays, dayKey, toLocalInput, zonedStart } from "../../../shared/format.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { lineSelect, pickOrder } from "../resources/production.jsx";
import { newKey, send, useApi } from "../store/index.js";
import { getErrorMessage } from "../utils/errors.js";

const DAY = 86400000, TONE = { planned: "bg-sky-100 border-sky-300 text-sky-950", running: "bg-emerald-100 border-emerald-400 text-emerald-950", paused: "bg-amber-100 border-amber-400 text-amber-950", done: "bg-stone-200 border-stone-300 text-stone-600" };
// Saves a plan. When the server finds conflicts, it asks once and can save anyway.
export const savePlan = async (t, method, url, body) => {
  try { return await send(method, url, body, { key: method === "post" ? newKey() : undefined }); } catch (error) {
    const d = error.response?.data;
    if (d?.code !== "PLAN_CONFLICT") throw error;
    const text = d.details.conflicts.map((c) => `• ${t(c.message, c.params)}`).join("\n");
    if (!(await confirm({ title: "This plan has conflicts", text, action: "Save anyway" }))) return null;
    return send(method, url, { ...body, force: true }, { key: method === "post" ? newKey() : undefined });
  }
};
const planFields = [{ key: "orderId", label: "Order", type: "pick", source: "openOrder", required: true, onPick: pickOrder, show: (r) => !r._id }, { ...lineSelect(), show: (r) => !!r.orderId && !r._id }, { key: "machineId", label: "Machine", type: "pick", source: "machine", required: true }, { key: "qty", label: "Quantity", type: "number", required: true }, { key: "plannedStart", label: "Start", type: "datetime", required: true }, { key: "plannedEnd", label: "End", type: "datetime", hint: "Left empty, it is worked out from stitches, heads and speed" }, { key: "operatorIds", label: "Operators", type: "picks", source: "employee" }, { key: "delayReason", label: "Reason for delay", span: 6, show: (r) => !!r._id }, { key: "notes", label: "Note for the operator", type: "textarea", rows: 2 }];

export default function Planning() {
  const { t, num, date, today, timeZone, can, code } = useErp(), adding = new URLSearchParams(window.location.search).has("new"), [start, setStart] = useState(today), [span, setSpan] = useState(7), end = addDays(start, span - 1), [tab, setTab] = useState("board"), [form, setForm] = useState(() => (adding && can("planning", "create") ? {} : null)), [open, setOpen] = useState(null), [busy, setBusy] = useState(false), [over, setOver] = useState(null);
  const jobs = useApi("/planning", { start, end, limit: 200 }), load = useApi("/planning/bottlenecks"), edit = can("planning", "edit"), create = can("planning", "create");
  const days = useMemo(() => Array.from({ length: span }, (_, i) => addDays(start, i)), [start, span]), t0 = +zonedStart(start, timeZone), total = span * DAY;
  const list = (jobs.data?.items || []).filter((j) => j.status !== "cancelled"), machines = load.data?.machines || [], waiting = load.data?.unassigned || [];
  // Two jobs at the same time on one machine are drawn on separate lines
  const lanes = (mine) => { const ends = []; return mine.sort((a, b) => a.plannedStart.localeCompare(b.plannedStart)).map((j) => { let lane = ends.findIndex((e) => e <= j.plannedStart); if (lane < 0) lane = ends.length; ends[lane] = j.plannedEnd; return { ...j, lane }; }); };
  const drop = async (e, machineId) => {
    e.preventDefault(); setOver(null);
    const raw = e.dataTransfer.getData("application/json"); if (!raw) return;
    const { job, wait, grab = 0 } = JSON.parse(raw), box = e.currentTarget.getBoundingClientRect();
    let at = t0 + ((e.clientX - box.left - grab) / box.width) * total;
    at = Math.round(at / 1800000) * 1800000; // to the half hour
    if (wait) at = Math.max(at, Math.ceil(Date.now() / 1800000) * 1800000);
    setBusy(true);
    try { const r = wait ? await savePlan(t, "post", "/planning", { orderId: wait.orderId, itemId: wait.itemId, qty: wait.qty, machineId, plannedStart: new Date(at) }) : await savePlan(t, "patch", `/planning/${job}`, { machineId, plannedStart: new Date(at) }); if (r) toast.success(r.message || t("Saved")); } catch (error) { toast.error(getErrorMessage(error)); } finally { setBusy(false); }
  };
  const drag = (data) => (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("application/json", JSON.stringify({ ...data, grab: data.job ? e.clientX - e.currentTarget.getBoundingClientRect().left : 0 })); };
  return (
    <>
      <PageHeader title={t("Planning")} subtitle={t("Drag work onto a machine. Drag a bar to change its time or machine.")}>{busy && <Busy />}{create && <Button size="sm" onClick={() => setForm({})}>{t("Plan a job")}</Button>}</PageHeader>
      <Tabs value={tab} onChange={setTab} items={[{ key: "board", label: t("Schedule") }, { key: "load", label: t("Where work is waiting") }]} />
      {tab === "board" ? (
        <div className="grid gap-5 2xl:grid-cols-[17rem_1fr]">
          <Panel title={t("Not planned yet")} flush className="2xl:order-first"><Load q={load}>{() => <ul className="flex max-h-56 flex-wrap gap-2 overflow-y-auto p-3 pt-0 2xl:max-h-[65vh] 2xl:flex-col 2xl:flex-nowrap">{waiting.length ? waiting.map((w) => <li key={w.itemId} draggable={create} onDragStart={drag({ wait: w })} className="flex items-start gap-1.5 rounded-md border border-stone-300 bg-white p-2.5 text-sm max-2xl:w-60 md:cursor-grab"><GripVertical className="mt-0.5 size-4 shrink-0 text-stone-400 max-md:hidden" /><div className="min-w-0 flex-1"><b className="font-medium">{w.number}</b> <span className="text-stone-600">{w.description}</span><p className={`text-xs ${w.dueDay && w.dueDay < today ? "font-medium text-red-700" : "text-stone-500"}`}>{num(w.qty)} {t("pieces")}{w.dueDay && ` · ${t("due")} ${date(w.dueDay)}`}</p>{create && <button className="link mt-1 text-xs" onClick={() => setForm({ orderId: { _id: w.orderId, number: w.number }, itemId: w.itemId, qty: w.qty })}>{t("Plan")}</button>}</div></li>) : <li className="py-4 text-sm text-stone-500">{t("All open work is planned")}</li>}</ul>}</Load></Panel>
          <Panel flush>
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3"><Button size="sm" variant="secondary" aria-label={t("Earlier")} onClick={() => setStart(addDays(start, -span))}><ChevronLeft className="size-4" /></Button><Button size="sm" variant="secondary" onClick={() => setStart(today)}>{t("Today")}</Button><Button size="sm" variant="secondary" aria-label={t("Later")} onClick={() => setStart(addDays(start, span))}><ChevronRight className="size-4" /></Button><span className="text-sm font-medium">{date(start)} – {date(end)}</span><select aria-label={t("Days shown")} className="control ml-auto h-8 w-auto py-0" value={span} onChange={(e) => setSpan(Number(e.target.value))}>{[3, 7, 14, 30].map((n) => <option key={n} value={n}>{t("{{count}} days", { count: n })}</option>)}</select></div>
            <Load q={load}>{() => (
              <div className="overflow-x-auto"><div style={{ minWidth: Math.max(720, 140 + span * (span > 14 ? 44 : 96)) }}>
                <div className="flex border-b border-stone-200 text-xs text-stone-500"><div className="w-36 shrink-0 px-3 py-2">{t("Machine")}</div><div className="flex flex-1">{days.map((d) => <div key={d} className={`flex-1 border-l border-stone-100 px-1.5 py-2 ${d === today ? "bg-teal-50 font-semibold text-teal-900" : ""}`}>{date(d).replace(/\s?\d{4}$/, "")}</div>)}</div></div>
                {!machines.length && <p className="p-8 text-center text-sm text-stone-500">{t("No machines yet")}</p>}
                {machines.map((m) => {
                  const mine = lanes(list.filter((j) => (j.machineId?._id || j.machineId) === m._id)), rows = Math.max(1, ...mine.map((j) => j.lane + 1));
                  return (
                    <div key={m._id} className="flex border-b border-stone-100 last:border-0">
                      <div className="w-36 shrink-0 px-3 py-2.5 text-sm"><Link to={`/machines/${m._id}`} className="font-medium hover:underline">{m.code}</Link><p className="truncate text-xs text-stone-500">{num(m.hours)} {t("hours of work")}</p>{m.status === "breakdown" && <Badge value="breakdown" />}</div>
                      <div className={`relative flex flex-1 ${over === m._id ? "bg-teal-50" : ""}`} style={{ minHeight: rows * 46 + 10 }} onDragOver={(e) => { if (edit || create) { e.preventDefault(); setOver(m._id); } }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(e, m._id)}>
                        {days.map((d) => <div key={d} className={`flex-1 border-l border-stone-100 ${d === today ? "bg-teal-50/50" : ""}`} />)}
                        {Date.now() > t0 && Date.now() < t0 + total && <div className="absolute inset-y-0 w-px bg-red-500" style={{ left: `${((Date.now() - t0) / total) * 100}%` }} />}
                        {mine.map((j) => { const a = Math.max(0, (new Date(j.plannedStart) - t0) / total), b = Math.min(1, (new Date(j.plannedEnd) - t0) / total), late = j.orderId?.dueDay && dayKey(j.plannedEnd, timeZone) > j.orderId.dueDay; return (
                          <button key={j._id} draggable={edit && j.status !== "done"} onDragStart={drag({ job: j._id })} onClick={() => setOpen(j)} title={`${j.title} · ${date(j.plannedStart, true)} – ${date(j.plannedEnd, true)}`} className={`absolute flex h-10 flex-col justify-center overflow-hidden rounded border px-1.5 text-left text-xs leading-tight ${TONE[j.status]}`} style={{ left: `${a * 100}%`, width: `max(${(b - a) * 100}%, 22px)`, top: 5 + j.lane * 46 }}><span className="flex items-center gap-1 truncate font-medium">{late && <AlertTriangle className="size-3 shrink-0 text-red-700" aria-label={t("Late")} />}{j.title}</span><span className="truncate opacity-75">{num(j.doneQty)} / {num(j.qty)}</span></button>); })}
                      </div>
                    </div>);
                })}
              </div></div>)}</Load>
          </Panel>
        </div>
      ) : <Load q={load}>{(d) => (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title={t("Orders by stage")} note={t("Average hours an order has been waiting in this stage")} flush><Table rows={d.stages} keyOf={(r) => r.stage} columns={[{ key: "stage", label: "Stage", render: (r) => <Badge value={r.stage} /> }, { key: "orders", label: "Orders", right: true, render: (r) => num(r.orders) }, { key: "pieces", label: "Pieces left", right: true, render: (r) => num(r.pieces) }, { key: "hours", label: "Hours waiting", right: true, render: (r) => num(r.hours) }, { key: "late", label: "Late", right: true, render: (r) => (r.late ? <b className="text-red-700">{num(r.late)}</b> : 0) }]} /></Panel>
          <Panel title={t("Load per machine")} note={t("Hours needed for the work that is planned now")} flush><Table rows={[...d.machines].sort((a, b) => b.hours - a.hours)} columns={[{ key: "code", label: "Machine", render: (m) => <Link className="link" to={`/machines/${m._id}`}>{m.code}</Link> }, { key: "status", label: "Status", render: (m) => <Badge value={m.status} /> }, { key: "jobs", label: "Jobs", right: true }, { key: "hours", label: "Hours", right: true, render: (m) => num(m.hours) }, { key: "days", label: "Working days", right: true, render: (m) => num(m.days) }]} /></Panel>
        </div>)}</Load>}
      {form && <FormDrawer title={form._id ? "Change the plan" : "Plan a job"} fields={planFields} isNew={!form._id} onClose={() => setForm(null)} initial={form._id ? { ...form, plannedStart: toLocalInput(form.plannedStart, timeZone), plannedEnd: toLocalInput(form.plannedEnd, timeZone) } : { plannedStart: toLocalInput(Math.ceil(Date.now() / 1800000) * 1800000, timeZone), ...form }} url={form._id ? `/planning/${form._id}` : "/planning"} method={form._id ? "patch" : "post"} sender={(method, url, body) => savePlan(t, method, url, body)} />}
      {open && <Job job={open} onClose={() => setOpen(null)} onEdit={() => { setForm(open); setOpen(null); }} />}
    </>
  );
  function Job({ job: j, onClose, onEdit }) {
    const [qr, setQr] = useState(false), q = useApi(qr ? `/planning/${j._id}/qr` : null), run = (status) => ({ url: `/planning/${j._id}/status`, body: { status }, onDone: onClose });
    return <Drawer title={j.title} subtitle={<Badge value={j.status} />} onClose={onClose}><div className="space-y-5 p-5">
      {edit && j.status !== "done" && <div className="flex flex-wrap gap-2"><Button size="sm" onClick={onEdit}>{t("Edit")}</Button>{j.status !== "running" ? <Action {...run("running")}>{t("Start job")}</Action> : <Action {...run("paused")}>{t("Pause job")}</Action>}<Action {...run("done")}>{t("Finish job")}</Action><Action {...run("cancelled")} ask={{ title: "Take this job off the plan?", action: "Remove" }} className="text-red-700">{t("Remove")}</Action></div>}
      <Facts items={[[t("Machine"), j.machineId?.name], [t("Order"), <Link key="o" className="link" to={`/orders/${j.orderId?._id}`}>{j.orderId?.number}</Link>], [t("Start"), date(j.plannedStart, true)], [t("End"), date(j.plannedEnd, true)], [t("Made"), `${num(j.doneQty)} / ${num(j.qty)}`], [t("Operators"), j.operatorIds?.map((o) => o.name).join(", ")], [t("Due date"), date(j.orderId?.dueDay)], [t("Priority"), code(j.orderId?.priority)], [t("Reason for delay"), j.delayReason], [t("Note for the operator"), j.notes]]} />
      {!qr ? <Button size="sm" variant="secondary" onClick={() => setQr(true)}><QrCode className="size-4" />{t("Job QR code")}</Button> : <Load q={q} rows={3}>{(d) => <div className="w-48" dangerouslySetInnerHTML={{ __html: d.svg }} />}</Load>}
    </div></Drawer>;
  }
}
