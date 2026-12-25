import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import CostLines from "../../components/CostLines.jsx";
import Chart from "../../components/ui/Chart.jsx";
import { NumberInput } from "../../components/ui/Form.jsx";
import Picker from "../../components/ui/Picker.jsx";
import { Load, PageHeader, Panel, Stat, Table } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { send, useApi } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";
import { same, useUnsaved } from "../../lib/unsaved.js";
import { computeCost } from "../../../../shared/costing.js";
import { BILLING_METHODS } from "../../../../shared/billing.js";

const FIELDS = [
  ["qty", "Pieces"], ["stitchesPerPiece", "Stitches per piece"], ["metresPerPiece", "Fabric per piece", "m"], ["sequinsPerPiece", "Sequins per piece"], ["heads", "Heads"], ["rpm", "Speed", "RPM"], ["efficiency", "Efficiency", "%", 0.01],
  ["setupMinutes", "Setup time", "min"], ["topMPer1000", "Top thread per 1000 stitches", "m"], ["bobbinMPer1000", "Bobbin thread per 1000 stitches", "m"], ["powerKw", "Power used by a machine", "kW"], ["machinePrice", "Machine price", "₹", 100],
  ["machineLifeHours", "Machine life", "h"], ["needleLife", "Needle life", "stitches"], ["shiftHours", "Shift length", "h"], ["targetMargin", "Target margin", "%"],
];
export default function CostSheet() {
  const { id } = useParams(), isNew = id === "new", q = useApi(isNew ? null : `/costing/${id}`), { t, settings } = useErp();
  if (isNew) return settings ? <Editor key="new" sheet={null} /> : null;
  return <Load q={q}>{(d) => <Editor key={d._id} sheet={d} />}</Load>;
}
function Editor({ sheet }) {
  const { t, num, money, settings, can, code, today } = useErp(), navigate = useNavigate(), [busy, setBusy] = useState(false);
  const [head, setHead] = useState(() => ({ name: sheet?.name || "", day: sheet?.day || today, partyId: sheet?.partyId || null, designId: sheet?.designId || null, notes: sheet?.notes || "" }));
  const [input, setInput] = useState(() => ({ ...settings.costDefaults, qty: 100, stitchesPerPiece: 10000, metresPerPiece: 0, sequinsPerPiece: 0, ...sheet?.input, billing: sheet?.input?.billing || { method: "per_piece", rate: 0 } }));
  const [lines, setLines] = useState(() => sheet?.components || settings.costComponents);
  const [base, setBase] = useState(() => ({ head, input, lines })), changed = !same({ head, input, lines }, base), flag = useUnsaved(changed);
  const set = (key, value) => setInput((v) => ({ ...v, [key]: value }));
  const clean = useMemo(() => {
    const out = {};
    for (const [key] of FIELDS) out[key] = Number(input[key]) || 0;
    Object.assign(out, { qty: Math.max(1, Math.round(out.qty)), heads: Math.max(1, Math.round(out.heads)), rpm: Math.max(1, Math.round(out.rpm)), efficiency: Math.min(1, Math.max(0.05, out.efficiency || 0.75)) });
    if (input.billing?.rate) out.billing = { method: input.billing.method, rate: input.billing.rate };
    return out;
  }, [input]);
  const r = useMemo(() => computeCost({ ...clean, components: lines }), [clean, lines]);
  const editable = can("costing", sheet ? "edit" : "create");
  const save = async (copy) => {
    if (!head.name.trim()) return toast.error(t("Give the cost sheet a name"));
    setBusy(true);
    try {
      const body = { name: head.name, day: head.day, partyId: head.partyId?._id || null, designId: head.designId?._id || null, notes: head.notes, input: clean, components: lines };
      const res = sheet && !copy ? await send("patch", `/costing/${sheet._id}`, body) : await send("post", "/costing", body);
      toast.success(res.message || t("Saved"));
      flag.current = false;
      setBase({ head, input, lines });
      if (!sheet || copy) navigate(`/costing/${res.data._id}`, { replace: !sheet });
    } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };
  const groups = Object.entries(r.groups).map(([key, amount]) => ({ name: code(key), amount }));
  return (
    <>
      <PageHeader back={{ to: "/costing", label: "Costing" }} title={sheet ? head.name : t("New cost sheet")} subtitle={t("The figures on the right change as you type")}>
        {sheet && can("costing", "create") && <Button size="sm" variant="secondary" disabled={busy} onClick={() => save(true)}>{t("Save as a copy")}</Button>}
        {editable && changed && <Button size="sm" loading={busy} onClick={() => save(false)}>{t("Save")}</Button>}
      </PageHeader>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Panel>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">{t("Name")}<input className="control mt-1" value={head.name} maxLength={120} onChange={(e) => setHead({ ...head, name: e.target.value })} /></label>
              <label className="text-sm">{t("Date")}<input type="date" className="control mt-1" value={head.day} onChange={(e) => setHead({ ...head, day: e.target.value })} /></label>
              <div className="text-sm">{t("Customer")}<div className="mt-1"><Picker source="party" label={t("Customer")} value={head.partyId} onChange={(v) => setHead({ ...head, partyId: v })} /></div></div>
              <div className="text-sm">{t("Design")}<div className="mt-1"><Picker source="design" label={t("Design")} value={head.designId} onChange={(v) => { setHead({ ...head, designId: v }); if (v?.stats?.stitches) set("stitchesPerPiece", v.stats.stitches); }} /></div></div>
            </div>
          </Panel>
          <Panel title={t("The job")}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {FIELDS.map(([key, label, unit, factor]) => <label key={key} className="text-sm">{t(label)}{unit && <span className="text-stone-400"> ({unit === "min" ? t("min") : unit})</span>}<div className="mt-1"><NumberInput value={input[key]} factor={factor} onChange={(v) => set(key, v)} /></div></label>)}
              <label className="text-sm">{t("Charged to customer")}<select className="control mt-1" value={input.billing.method} onChange={(e) => set("billing", { ...input.billing, method: e.target.value })}>{BILLING_METHODS.map((m) => <option key={m} value={m}>{code(m)}</option>)}</select></label>
              <label className="text-sm">{t("Sale rate")} <span className="text-stone-400">(₹)</span><div className="mt-1"><NumberInput value={input.billing.rate} factor={100} onChange={(v) => set("billing", { ...input.billing, rate: Number(v) || 0 })} /></div></label>
            </div>
          </Panel>
          <Panel title={t("Cost lines")} flush note={t("Changes here apply to this sheet only")}><CostLines lines={lines} onChange={setLines} /></Panel>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3"><Stat label={t("Total cost")} value={money(r.total)} /><Stat label={t("Cost per piece")} value={money(r.perPiece)} /><Stat label={t("Machine hours")} value={num(r.hours, 1)} /><Stat label={t("Cost per 1000 stitches")} value={money(r.per1000)} /><Stat label={t("Price for {{margin}}% margin", { margin: num(input.targetMargin || 0) })} value={money(r.requiredPerPiece)} hint={t("per piece")} />{r.revenue > 0 && <Stat label={t("Profit")} value={money(r.netProfit)} tone={r.netProfit < 0 ? "bad" : "good"} hint={`${num(r.margin, 1)}% ${t("margin")}`} />}</div>
          {r.revenue > 0 && <p className="text-sm text-stone-600">{r.breakEvenQty ? t("Break-even at {{count}} pieces", { count: num(r.breakEvenQty) }) : t("This rate does not cover the running cost of a piece")}</p>}
          <Chart title={t("Where the money goes")} data={groups} x="name" series={[{ key: "amount", name: t("Cost") }]} kind="rank" format={money} money />
          <Panel title={t("How it was worked out")} flush><Table rows={r.lines.filter((l) => l.amount)} keyOf={(l) => l.key} empty="Add pieces and rates" columns={[{ key: "name", label: "Cost", render: (l) => <><span className="block">{t(l.name)}</span><span className="block text-xs text-stone-500">{l.formula}</span></> }, { key: "amount", label: "Amount", right: true, render: (l) => money(l.amount) }]} /></Panel>
        </div>
      </div>
    </>
  );
}
