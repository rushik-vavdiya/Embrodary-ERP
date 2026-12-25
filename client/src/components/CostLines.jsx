// Editor for cost components, used by cost settings and by each cost sheet
import { Plus, Trash2 } from "lucide-react";
import { BASIS_LIST, COST_GROUPS } from "../../../shared/costing.js";
import Button from "./Button.jsx";
import { NumberInput } from "./ui/Form.jsx";
import { useErp } from "../context/BusinessProvider.jsx";

export const BASIS_LABEL = {
  per_piece: "Per piece", per_metre: "Per metre", per_1000_stitches: "Per 1000 stitches", per_machine_hour: "Per machine hour", per_run: "Per run", per_shift: "Per shift", per_sequin: "Per sequin", per_kwh: "Per unit of power (kWh)",
  top_thread_km: "Per km of top thread", bobbin_thread_km: "Per km of bobbin thread", needle_life: "Per needle used up", depreciation: "Share of machine price", fixed: "Fixed for the job", pct_material: "% of material cost", pct_direct: "% of direct cost", pct_revenue: "% of sale value",
};
const isPercent = (basis) => basis.startsWith("pct_") || basis === "depreciation";

export default function CostLines({ lines, onChange }) {
  const { t, code, can } = useErp(), set = (i, patch) => onChange(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[44rem] text-sm">
        <thead><tr className="border-b border-stone-200 bg-stone-50/60">{["Use", "Name", "Group", "Basis", "Rate", ""].map((h, i) => <th key={i} className="th text-left">{h && t(h)}</th>)}</tr></thead>
        <tbody>{lines.map((l, i) => (
          <tr key={l.key} className="border-b border-stone-100 last:border-0">
            <td className="td"><input type="checkbox" aria-label={`${t("Use")} ${l.name}`} className="size-4.5 accent-teal-700" checked={l.enabled !== false} onChange={(e) => set(i, { enabled: e.target.checked })} /></td>
            <td className="td"><input aria-label={t("Name")} className="control h-9" value={l.key.startsWith("custom_") ? l.name : t(l.name)} readOnly={!l.key.startsWith("custom_")} onChange={(e) => set(i, { name: e.target.value })} /></td>
            <td className="td"><select aria-label={t("Group")} className="control h-9 py-0" value={l.group} onChange={(e) => set(i, { group: e.target.value })}>{COST_GROUPS.map((g) => <option key={g} value={g}>{code(g)}</option>)}</select></td>
            <td className="td"><select aria-label={t("Basis")} className="control h-9 py-0" value={l.basis} onChange={(e) => set(i, { basis: e.target.value, rate: 0 })}>{BASIS_LIST.map((b) => <option key={b} value={b}>{t(BASIS_LABEL[b])}</option>)}</select></td>
            <td className="td"><div className="flex w-32 items-center gap-1"><NumberInput value={l.rate} factor={isPercent(l.basis) ? undefined : 100} onChange={(v) => set(i, { rate: Number(v) || 0 })} /><span className="text-stone-500">{isPercent(l.basis) ? "%" : "₹"}</span></div></td>
            <td className="td text-right">{l.key.startsWith("custom_") && <button aria-label={t("Remove")} className="p-2 text-red-700" onClick={() => onChange(lines.filter((_, k) => k !== i))}><Trash2 className="size-4" /></button>}</td>
          </tr>))}</tbody>
      </table>
      <div className="p-3"><Button size="sm" variant="secondary" onClick={() => onChange([...lines, { key: `custom_${Date.now().toString(36)}`, name: t("New cost"), group: "other", basis: "per_piece", rate: 0, enabled: true }])}><Plus className="size-4" />{t("Add a cost line")}</Button></div>
    </div>
  );
}
