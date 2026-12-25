import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, Cog, Minus, Plus } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../components/Button.jsx";
import Drawer from "../components/ui/Drawer.jsx";
import { LibrarySelect, NumberInput } from "../components/ui/Form.jsx";
import { Action, Badge, Empty, Load } from "../components/ui/index.jsx";
import { homeForRole } from "../context/AuthContext.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { getErrorMessage } from "../utils/errors.js";
import { newKey, send, useApi } from "../store/index.js";
import { STATUS_EDGE, STATUS_ICON, StatusForm, since } from "./Floor.jsx";

import { askDiscard } from "../components/ui/LeaveGuard.jsx";
import { useUnsaved } from "../lib/unsaved.js";
const Count = ({ label, value, set, tone }) => { const { t } = useErp(); return (
  <div><p className="mb-1.5 text-sm font-medium">{label}</p><div className="flex gap-2">
    <button type="button" aria-label={`${label}: ${t("less")}`} onClick={() => set(Math.max(0, (value || 0) - 1))} className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white active:bg-stone-100"><Minus className="size-7" /></button>
    <NumberInput aria-label={label} value={value} onChange={set} className={`h-16 text-center text-3xl font-semibold ${tone || ""}`} />
    <button type="button" aria-label={`${label}: ${t("more")}`} onClick={() => set((value || 0) + 1)} className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white active:bg-stone-100"><Plus className="size-7" /></button>
  </div></div>); };
const running = (shifts = []) => {
  const time = new Date().toTimeString().slice(0, 5);
  return shifts.find((s) => (s.start < s.end ? time >= s.start && time < s.end : time >= s.start || time < s.end));
};
function Entry({ machine, job, onClose }) {
  const { t, today, num } = useErp(), shifts = useApi("/hr/shifts"), [key, setKey] = useState(newKey), [busy, setBusy] = useState(false), [error, setError] = useState(""), [v, setV] = useState({ pieces: undefined, rejects: 0, downtimeMinutes: 0, shiftId: "" });
  const changed = !!(v.pieces || v.rejects || v.downtimeMinutes || v.notes), flag = useUnsaved(changed);
  const close = async () => { if (await askDiscard()) { flag.current = false; onClose(); } };
  const set = (k) => (x) => { setError(""); setV((o) => ({ ...o, [k]: x })); };
  // Start on the shift that is running now; the operator can still change it
  useEffect(() => { const now = running(shifts.data?.items); if (now) setV((o) => (o.shiftId ? o : { ...o, shiftId: now._id })); }, [shifts.data]);
  const save = async () => {
    if (!v.pieces) return setError(t("Enter how many pieces were made"));
    if (v.downtimeMinutes > 0 && !v.downtimeReasonId) return setError(t("Choose why the machine stopped"));
    setBusy(true);
    try {
      const shift = shifts.data?.items?.find((s) => s._id === v.shiftId);
      const r = await send("post", "/production", { kind: v.kind || "production", day: today, shiftId: v.shiftId || null, startAt: shift?.start, endAt: shift?.end, orderId: job.orderId._id, itemId: job.itemId, assignmentId: job._id, machineId: machine._id, pieces: v.pieces, rejects: v.rejects || 0, downtimeMinutes: v.downtimeMinutes || 0, downtimeReasonId: v.downtimeReasonId || null, headRejects: v.head && v.rejects ? [{ head: v.head, qty: v.rejects }] : [], notes: v.notes || "" }, { key });
      toast.success(r.message || t("Saved")); setKey(newKey()); flag.current = false; onClose();
    } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Drawer title={t("Enter production")} subtitle={job.title} onClose={close}>
      <div className="space-y-6 p-5">
        <p className="rounded-lg bg-stone-100 px-4 py-3 text-sm">{t("Still to make")}: <b>{num(Math.max(0, job.qty - job.doneQty))}</b> / {num(job.qty)}</p>
        <Count label={t("Pieces made")} value={v.pieces} set={set("pieces")} />
        <Count label={t("Rejects")} value={v.rejects} set={set("rejects")} tone={v.rejects ? "text-red-700" : ""} />
        {v.rejects > 0 && <label className="block text-sm font-medium">{t("Which head? (optional)")}<NumberInput value={v.head} onChange={set("head")} className="mt-1.5 h-14 text-lg" /></label>}
        <div><p className="mb-1.5 text-sm font-medium">{t("Shift")}</p><div className="flex flex-wrap gap-2">{shifts.data?.items?.map((s) => <button key={s._id} aria-pressed={v.shiftId === s._id} onClick={() => set("shiftId")(v.shiftId === s._id ? "" : s._id)} className={`min-h-14 flex-1 rounded-lg border px-4 text-sm ${v.shiftId === s._id ? "border-teal-700 bg-teal-50 font-medium" : "border-stone-300"}`}>{t(s.name)}<span className="block text-xs text-stone-500">{s.start}–{s.end}</span></button>)}</div></div>
        <label className="block text-sm font-medium">{t("Machine stopped (minutes)")}<NumberInput value={v.downtimeMinutes} onChange={set("downtimeMinutes")} className="mt-1.5 h-14 text-lg" /></label>
        {v.downtimeMinutes > 0 && <label className="block text-sm font-medium">{t("Reason")}<div className="mt-1.5"><LibrarySelect type="downtime" by="_id" value={v.downtimeReasonId} onChange={set("downtimeReasonId")} /></div></label>}
        <label className="block text-sm font-medium">{t("Note")}<input className="control mt-1.5 h-14" value={v.notes || ""} onChange={(e) => set("notes")(e.target.value)} /></label>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
        {changed && <Button size="xl" loading={busy} onClick={save} className="w-full"><CheckCircle2 className="size-5" />{t("Save")}</Button>}
      </div>
    </Drawer>
  );
}
// Big buttons, few words: made for a tablet or phone next to the machine. The QR label opens it on the right machine.
export default function Operator() {
  const { t, num, date, user, can } = useErp(), [params, setParams] = useSearchParams(), floor = useApi("/machines/floor", undefined, { pollingInterval: 60000 });
  const wanted = params.get("job"), jobDoc = useApi(wanted ? `/planning/${wanted}` : null), id = params.get("machine") || (jobDoc.data?.machineId?._id ?? jobDoc.data?.machineId);
  const machine = floor.data?.find((m) => m._id === id), jobs = useApi(id ? "/planning" : null, { machineId: id, limit: 50 }), [entry, setEntry] = useState(null), [status, setStatus] = useState(false);
  const open = (jobs.data?.items || []).filter((j) => ["running", "planned", "paused"].includes(j.status)).sort((a, b) => (b._id === wanted) - (a._id === wanted) || (b.status === "running") - (a.status === "running"));
  if (!id) return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between"><h1 className="text-xl font-semibold">{t("Choose your machine")}</h1><Link className="link text-sm" to={homeForRole(user.role) === "/operator" ? "/profile" : homeForRole(user.role)}>{t(user.role === "operator" ? "Profile" : "Leave this screen")}</Link></div>
      <Load q={floor} empty={{ title: "No machines yet", icon: Cog }}>{(list) => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((m) => { const Icon = STATUS_ICON[m.status]; return <button key={m._id} onClick={() => setParams({ machine: m._id })} className={`panel min-h-28 border-t-4 p-4 text-left active:bg-stone-50 ${STATUS_EDGE[m.status]}`}><span className="flex items-center justify-between text-xl font-semibold">{m.code}<Icon className="size-6 text-stone-500" /></span><span className="block text-sm text-stone-500">{m.name}</span><span className="mt-2 block"><Badge value={m.status} /></span></button>; })}</div>}</Load>
    </div>);
  if (floor.data && !machine && !jobDoc.isLoading) return <Empty title="This machine was not found" icon={Cog}><Button onClick={() => setParams({})}>{t("Choose your machine")}</Button></Empty>;
  if (!machine) return <Load q={floor}>{() => null}</Load>;
  const Icon = STATUS_ICON[machine.status];
  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
      <button onClick={() => setParams({})} className="flex min-h-11 items-center gap-2 text-sm text-stone-600"><ArrowLeft className="size-5" />{t("Other machine")}</button>
      <section className={`panel border-t-4 p-5 ${STATUS_EDGE[machine.status]}`}>
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-semibold">{machine.code}</h1><p className="text-stone-500">{machine.name}</p></div><div className="text-right"><p className="flex items-center justify-end gap-2 text-lg font-medium"><Icon className="size-6" /><Badge value={machine.status} /></p><p className="mt-1 text-sm text-stone-500">{since(machine.statusSince, t)}{machine.statusReason ? ` · ${t(machine.statusReason)}` : ""}</p></div></div>
        <Button size="xl" variant="secondary" className="mt-4 w-full" onClick={() => setStatus(true)}>{t("Change status")}</Button>
        <p className="mt-4 text-sm text-stone-600">{t("Today")}: <b className="text-lg text-stone-900">{num(machine.pieces)}</b> {t("pieces")} · {num(machine.stitches)} {t("stitches")}</p>
      </section>
      <Load q={jobs}>{() => (open.length ? open.map((j, i) => (
        <section key={j._id} className={`panel p-5 ${i ? "opacity-80" : ""}`}>
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-medium text-stone-500">{t(i ? "Next job" : "Current job")}</p><h2 className="mt-0.5 text-lg font-semibold">{j.title}</h2></div><Badge value={j.status} /></div>
          <div className="mt-3 h-3 rounded-full bg-stone-200"><div className="h-full rounded-full bg-teal-700" style={{ width: `${Math.min(100, (j.doneQty / j.qty) * 100)}%` }} /></div>
          <p className="mt-1.5 text-sm text-stone-600">{num(j.doneQty)} / {num(j.qty)} {t("pieces")} · {t("planned till")} {date(j.plannedEnd, true)}</p>
          {j.notes && <p className="mt-2 flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"><AlertTriangle className="size-4 shrink-0" />{j.notes}</p>}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {can("production", "create") && <Button size="xl" onClick={() => setEntry(j)}>{t("Enter production")}</Button>}
            {j.status === "running" ? <Action size="xl" url={`/planning/${j._id}/status`} body={{ status: "paused" }}>{t("Pause job")}</Action> : <Action size="xl" url={`/planning/${j._id}/status`} body={{ status: "running" }}>{t("Start job")}</Action>}
            {j.doneQty >= j.qty && <Action size="xl" className="sm:col-span-2" url={`/planning/${j._id}/status`} body={{ status: "done" }}>{t("Finish job")}</Action>}
          </div>
        </section>)) : <div className="panel"><Empty title="No job is planned on this machine" text="Ask the production manager to plan one." /></div>)}</Load>
      {entry && <Entry machine={machine} job={entry} onClose={() => setEntry(null)} />}
      {status && <Drawer title={machine.code} subtitle={t("Change status")} onClose={() => setStatus(false)}><StatusForm machine={machine} onDone={() => setStatus(false)} /></Drawer>}
    </div>
  );
}
