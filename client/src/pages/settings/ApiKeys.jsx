import { useState } from "react";
import { Copy, Plus } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import { FormDrawer } from "../../components/ui/Form.jsx";
import { Action, Badge, Load, Panel, Table } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { useApi } from "../../store/index.js";

export default function ApiKeys() {
  const { t, date, num } = useErp(), keys = useApi("/api-keys"), readings = useApi("/api-keys/readings"), [add, setAdd] = useState(false), [made, setMade] = useState(null);
  return (
    <div className="space-y-5">
      <Panel title={t("Keys")} flush actions={<Button size="sm" onClick={() => setAdd(true)}><Plus className="size-4" />{t("New key")}</Button>} note={t("A machine or gateway uses a key to send status and stitch counts. Nothing is read from a machine unless it sends it.")}>
        {made && <div className="m-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm"><p className="font-medium">{t("Copy this key now. It is not shown again.")}</p><div className="mt-2 flex flex-wrap items-center gap-2"><code className="break-all">{made}</code><Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(made).then(() => toast.success(t("Copied")))}><Copy className="size-4" />{t("Copy")}</Button></div></div>}
        <Load q={keys}>{(d) => <Table rows={d} empty="No keys yet" columns={[{ key: "name", label: "Name" }, { key: "hint", label: "Ends with" }, { key: "applyStatus", label: "Changes machine status", render: (k) => t(k.applyStatus ? "Yes" : "No") }, { key: "lastUsedAt", label: "Last used", render: (k) => (k.lastUsedAt ? date(k.lastUsedAt, true) : "–") }, { key: "x", label: "Status", right: true, render: (k) => (k.revokedAt ? <Badge value="cancelled" /> : <Action method="delete" url={`/api-keys/${k._id}`} ask={{ title: "Stop this key?", text: "Anything using it can no longer send data.", action: "Stop the key", danger: true }}>{t("Stop the key")}</Action>) }]} />}</Load>
      </Panel>
      <Panel title={t("Latest data received")} flush>
        <Load q={readings}>{(d) => <Table rows={d} empty="Nothing received yet" columns={[{ key: "at", label: "When", render: (r) => date(r.at, true) }, { key: "m", label: "Machine", render: (r) => r.machineId?.name }, { key: "type", label: "Type", render: (r) => t(r.type === "status" ? "Status" : "Count") }, { key: "stitches", label: "Stitches", right: true, render: (r) => (r.stitches ? num(r.stitches) : "–") }, { key: "pieces", label: "Pieces", right: true, render: (r) => (r.pieces ? num(r.pieces) : "–") }]} />}</Load>
      </Panel>
      {add && <FormDrawer title="New key" url="/api-keys" initial={{ applyStatus: false, machineIds: [] }} submit="Create key" onClose={() => setAdd(false)} onDone={(d) => setMade(d.key)} fields={[{ key: "name", label: "Name", required: true, span: 6 }, { key: "applyStatus", label: "Status", text: "Let this key change machine status", type: "bool", span: 6 }, { key: "machineIds", label: "Only these machines", type: "picks", source: "machine", span: 6, hint: "Choose none to allow all machines" }]} />}
    </div>
  );
}
