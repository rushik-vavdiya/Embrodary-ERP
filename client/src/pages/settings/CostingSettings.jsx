import { useState } from "react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import Form from "../../components/ui/Form.jsx";
import CostLines from "../../components/CostLines.jsx";
import { Panel } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { send } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";
import { same, useUnsaved } from "../../lib/unsaved.js";

const n = (key, label, extra) => ({ key: `costDefaults.${key}`, label, type: "number", span: 2, ...extra });
export const COST_FIELDS = [
  n("heads", "Heads"), n("rpm", "Speed", { unit: "RPM" }), n("efficiency", "Efficiency", { unit: "%", scale: 100 }), n("setupMinutes", "Setup time", { unit: "min" }),
  n("topMPer1000", "Top thread per 1000 stitches", { unit: "m" }), n("bobbinMPer1000", "Bobbin thread per 1000 stitches", { unit: "m" }), n("powerKw", "Power used by a machine", { unit: "kW" }),
  { key: "costDefaults.machinePrice", label: "Machine price", type: "money", unit: "₹", span: 2 }, n("machineLifeHours", "Machine life", { unit: "h" }), n("needleLife", "Needle life", { unit: "stitches" }), n("shiftHours", "Shift length", { unit: "h" }), n("targetMargin", "Target margin", { unit: "%" }),
];
export default function CostingSettings() {
  const { t, settings, can } = useErp(), [lines, setLines] = useState(() => settings?.costComponents || []), [busy, setBusy] = useState(false), [saved, setSaved] = useState(lines);
  const changed = !same(lines, saved), flag = useUnsaved(changed);
  if (!settings) return null;
  const save = async () => {
    setBusy(true);
    try { const r = await send("patch", "/business/settings", { costComponents: lines }); toast.success(r.message); flag.current = false; setSaved(lines); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };
  const d = settings.costDefaults;
  return (
    <div className="max-w-5xl space-y-5">
      <Panel title={t("Cost lines")} flush note={t("Each line has a formula (the basis) and your own rate. Switch off what you do not use.")} actions={can("settings", "edit") && changed && <Button size="sm" loading={busy} onClick={save}>{t("Save cost lines")}</Button>}>
        <CostLines lines={lines} onChange={setLines} />
      </Panel>
      <Panel title={t("Usual figures")} note={t("New cost sheets start with these.")}>
        <Form isNew={false} padded={false} fields={COST_FIELDS} initial={{ costDefaults: { ...d, efficiency: Math.round(d.efficiency * 1000) / 10 } }} url="/business/settings" method="patch" />
      </Panel>
    </div>
  );
}
