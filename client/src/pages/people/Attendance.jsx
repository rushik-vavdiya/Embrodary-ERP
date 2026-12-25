import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import { Badge, Load, PageHeader, Panel, Table, Tabs } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { send, useApi } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";
import { askDiscard } from "../../components/ui/LeaveGuard.jsx";
import { same, useUnsaved } from "../../lib/unsaved.js";

const STATUS = ["present", "half_day", "absent", "leave", "holiday"];
export default function Attendance() {
  const { t } = useErp(), [tab, setTab] = useState("day");
  return (
    <>
      <PageHeader title={t("Attendance")} subtitle={t("Mark who came, then run salaries from these marks")} />
      <Tabs value={tab} onChange={async (next) => { if (next !== tab && (await askDiscard())) setTab(next); }} items={[{ key: "day", label: t("Mark a day") }, { key: "month", label: t("Month summary") }]} />
      {tab === "day" ? <Day /> : <Month />}
    </>
  );
}
function Day() {
  const { t, today, can, code, date } = useErp(), [day, setDay] = useState(today), q = useApi("/hr/attendance", { day }), shifts = useApi("/hr/shifts"), [marks, setMarks] = useState({}), [busy, setBusy] = useState(false), editable = can("attendance", "create");
  const [base, setBase] = useState({}), changed = !same(marks, base), flag = useUnsaved(changed);
  useEffect(() => {
    if (!q.data || q.data.day !== day) return;
    const loaded = Object.fromEntries(q.data.rows.map((r) => [r.employee._id, r.mark ? { status: r.mark.status, shiftId: r.mark.shiftId || "", overtimeHours: r.mark.overtimeHours || "", note: r.mark.note || "" } : { status: "", shiftId: r.employee.shiftId || "", overtimeHours: "", note: "" }]));
    setMarks(loaded);
    setBase(loaded);
  }, [q.data]);
  const set = (id, patch) => setMarks((m) => ({ ...m, [id]: { ...m[id], ...patch } }));
  const save = async () => {
    const list = Object.entries(marks).filter(([, m]) => m.status).map(([employeeId, m]) => ({ employeeId, status: m.status, shiftId: m.shiftId || null, overtimeHours: Number(m.overtimeHours) || 0, note: m.note }));
    if (!list.length) return toast.error(t("Mark at least one person"));
    setBusy(true);
    try { const r = await send("post", "/hr/attendance", { day, marks: list }); toast.success(r.message || t("Saved")); flag.current = false; setBase(marks); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Panel flush>
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
        <input type="date" aria-label={t("Date")} className="control h-9 w-44" value={day} max={today} onChange={async (e) => { const next = e.target.value; if (next && (await askDiscard())) { flag.current = false; setMarks(base); setDay(next); } }} />
        {q.data?.holiday && <Badge tone="blue">{t("Holiday")}: {q.data.holiday}</Badge>}
        {editable && <><Button size="sm" variant="secondary" onClick={() => setMarks((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, status: v.status || (q.data?.holiday ? "holiday" : "present") }])))}>{t("Mark the rest present")}</Button>{changed && <Button size="sm" className="ml-auto" loading={busy} onClick={save}>{t("Save attendance")}</Button>}</>}
      </div>
      <Load q={q} empty={undefined}>{(d) => (
        <Table rows={d.rows} keyOf={(r) => r.employee._id} empty="Add employees first" columns={[
          { key: "name", label: "Employee", render: (r) => <><span className="font-medium">{r.employee.name}</span><span className="block text-xs text-stone-500">{[r.employee.code, r.employee.designation].filter(Boolean).join(" · ")}</span></> },
          { key: "status", label: "Status", render: (r) => <div className="flex flex-wrap gap-1">{STATUS.map((s) => <button key={s} disabled={!editable} aria-pressed={marks[r.employee._id]?.status === s} onClick={() => set(r.employee._id, { status: marks[r.employee._id]?.status === s ? "" : s })} className={`min-h-9 rounded-md border px-2.5 text-xs ${marks[r.employee._id]?.status === s ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 hover:border-stone-400"}`}>{code(s)}</button>)}</div> },
          { key: "shift", label: "Shift", render: (r) => <select disabled={!editable} aria-label={t("Shift")} className="control h-9 w-32 py-0" value={marks[r.employee._id]?.shiftId || ""} onChange={(e) => set(r.employee._id, { shiftId: e.target.value })}><option value="">{t("Not set")}</option>{shifts.data?.items?.map((s) => <option key={s._id} value={s._id}>{t(s.name)}</option>)}</select> },
          { key: "ot", label: "Overtime hours", render: (r) => <input disabled={!editable} type="number" min="0" max="24" step="0.5" aria-label={t("Overtime hours")} className="control h-9 w-20" value={marks[r.employee._id]?.overtimeHours ?? ""} onChange={(e) => set(r.employee._id, { overtimeHours: e.target.value })} /> },
          { key: "note", label: "Note", render: (r) => <input disabled={!editable} aria-label={t("Note")} className="control h-9 min-w-32" value={marks[r.employee._id]?.note || ""} onChange={(e) => set(r.employee._id, { note: e.target.value })} /> },
        ]} />)}</Load>
      <p className="px-4 py-2 text-xs text-stone-500">{date(day)}</p>
    </Panel>
  );
}
function Month() {
  const { t, today, num } = useErp(), [month, setMonth] = useState(today.slice(0, 7)), q = useApi("/hr/attendance/month", { month });
  return (
    <Panel flush>
      <div className="border-b border-stone-200 p-3"><input type="month" aria-label={t("Month")} className="control h-9 w-44" value={month} max={today.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>
      <Load q={q}>{(d) => <Table rows={Array.isArray(d) ? d : d.items} empty="Add employees first" columns={[{ key: "name", label: "Employee" }, ...[["present", "Present"], ["half_day", "Half day"], ["absent", "Absent"], ["leave", "Leave"], ["holiday", "Holiday"], ["overtime", "Overtime hours"]].map(([key, label]) => ({ key, label, right: true, render: (r) => num(r[key]) }))]} />}</Load>
    </Panel>
  );
}
