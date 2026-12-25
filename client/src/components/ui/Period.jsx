import { useSearchParams } from "react-router-dom";
import { addDays } from "../../../../shared/format.js";
import { useErp } from "../../context/BusinessProvider.jsx";

// Date range kept in the address, with quick choices. Returns [from, to, <control/>].
export default function usePeriod(preset = "month") {
  const { t, today, settings } = useErp(), [params, setParams] = useSearchParams(), start = settings?.fyStartMonth || 4, [y, m] = today.split("-").map(Number);
  const year = `${m >= start ? y : y - 1}-${String(start).padStart(2, "0")}-01`, prevEnd = addDays(`${today.slice(0, 7)}-01`, -1);
  const PRESETS = { today: [today, today, "Today"], week: [addDays(today, -6), today, "Last 7 days"], month: [`${today.slice(0, 7)}-01`, today, "This month"], last: [`${prevEnd.slice(0, 7)}-01`, prevEnd, "Last month"], quarter: [addDays(today, -89), today, "Last 90 days"], year: [year, today, "This financial year"] };
  const from = params.get("from") || PRESETS[preset][0], to = params.get("to") || PRESETS[preset][1], key = Object.keys(PRESETS).find((k) => PRESETS[k][0] === from && PRESETS[k][1] === to) || "custom";
  const set = (a, b) => setParams((old) => { const n = new URLSearchParams(old); n.set("from", a); n.set("to", b); n.delete("page"); return n; }, { replace: true });
  return [from, to, (
    <div key="p" className="flex flex-wrap items-center gap-1.5">
      <select aria-label={t("Period")} className="control h-9 w-auto py-0" value={key} onChange={(e) => PRESETS[e.target.value] && set(PRESETS[e.target.value][0], PRESETS[e.target.value][1])}>{Object.entries(PRESETS).map(([k, [, , text]]) => <option key={k} value={k}>{t(text)}</option>)}<option value="custom" disabled>{t("Custom dates")}</option></select>
      <input type="date" aria-label={t("From")} className="control h-9 w-36" value={from} max={to} onChange={(e) => e.target.value && set(e.target.value, to)} /><input type="date" aria-label={t("To")} className="control h-9 w-36" value={to} min={from} onChange={(e) => e.target.value && set(from, e.target.value)} />
    </div>)];
}
export function useBranch() {
  const { t, branches } = useErp(), [params, setParams] = useSearchParams(), value = params.get("branchId") || "";
  return [value || undefined, branches.length > 1 && <select key="b" aria-label={t("Branch")} className="control h-9 w-auto py-0" value={value} onChange={(e) => setParams((old) => { const n = new URLSearchParams(old); if (e.target.value) n.set("branchId", e.target.value); else n.delete("branchId"); return n; }, { replace: true })}><option value="">{t("All branches")}</option>{branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}</select>];
}
