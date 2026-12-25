import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera } from "lucide-react";
import Button from "../components/Button.jsx";
import toast from "react-hot-toast";
import { FormDrawer } from "../components/ui/Form.jsx";
import ResourcePage from "../components/ui/ResourcePage.jsx";
import { Load, PageHeader, Panel, Table, Tabs } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { defectFields, inspections } from "../resources/production.jsx";
import { postFile, useApi } from "../store/index.js";
import { getErrorMessage } from "../utils/errors.js";

function Photos({ values, setRow }) {
  const { t } = useErp(), [busy, setBusy] = useState(null), rows = values.defects || [];
  if (!rows.length) return null;
  const add = async (i, file) => { if (!file) return; setBusy(i); try { const r = await postFile("/files", file, { module: "quality" }, { refresh: false }); setRow((v) => ({ ...v, defects: v.defects.map((d, k) => (k === i ? { ...d, _file: r.data } : d)) })); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(null); } };
  return <div><p className="mb-2 text-[13px] font-medium">{t("Defect photos")}</p><div className="flex flex-wrap gap-2">{rows.map((d, i) => <label key={d._key || i} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-stone-300 px-3 text-sm hover:bg-stone-50"><Camera className="size-4" />{t("Line")} {i + 1}: {busy === i ? t("Uploading…") : d._file ? t("Photo added") : t("Add a photo")}<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => add(i, e.target.files[0])} /></label>)}</div></div>;
}
export default function Quality() {
  const { t, num, date, today, can } = useErp(), q = useApi("/quality/queue"), [tab, setTab] = useState("queue"), [row, setRow] = useState(null);
  return (
    <>
      <PageHeader title={t("Quality")} subtitle={t("Check finished pieces before they are packed and sent")} />
      <Tabs value={tab} onChange={setTab} items={[{ key: "queue", label: t("Waiting for a check"), count: q.data?.length }, { key: "list", label: t("Checks done") }]} />
      {tab === "queue" ? <Panel flush><Load q={q} empty={{ title: "Nothing is waiting", text: "Pieces appear here as soon as production is entered." }}>{(list) => <Table keyOf={(r) => r.itemId} rows={list} columns={[{ key: "number", label: "Order", render: (r) => <Link className="link" to={`/orders/${r.orderId}`}>{r.number}</Link> }, { key: "description", label: "Work" }, { key: "dueDay", label: "Due date", render: (r) => date(r.dueDay) }, { key: "waiting", label: "To check", right: true, render: (r) => num(r.waiting) }, { key: "rework", label: "In rework", right: true, render: (r) => num(r.rework) }, { key: "x", label: "", right: true, render: (r) => can("quality", "create") && r.waiting > 0 && <Button size="sm" onClick={() => setRow(r)}>{t("Check")}</Button> }]} />}</Load></Panel> : <ResourcePage embedded config={inspections} />}
      {row && <FormDrawer title="Quality check" subtitle={`${row.number} · ${row.description || ""}`} size="lg" url="/quality" initial={{ day: today, passed: row.waiting, defects: [] }} onClose={() => setRow(null)} extra={(v, c, set) => <Photos values={v} setRow={set} />}
        transform={(b, v) => ({ ...b, orderId: row.orderId, itemId: row.itemId, defects: (b.defects || []).map((d, i) => ({ ...d, fileId: v.defects[i]._file?._id || v.defects[i]._file?.id || undefined })) })}
        fields={[{ type: "note", key: "n", render: (v, c) => `${c.t("To check")}: ${c.num(row.waiting)} · ${c.t("Entered")}: ${c.num((v.passed || 0) + (v.rework || 0) + (v.rejected || 0))}` }, { key: "passed", label: "Passed", type: "number", required: true, span: 2 }, { key: "rework", label: "Rework", type: "number", span: 2 }, { key: "rejected", label: "Rejected", type: "number", span: 2 }, { key: "day", label: "Date", type: "date", required: true, span: 2 }, { key: "machineId", label: "Machine", type: "pick", source: "machine", span: 2 }, { key: "operatorId", label: "Operator", type: "pick", source: "employee", span: 2 }, { key: "defects", label: "Defects", type: "lines", one: "Defect", add: "Add defect", blank: { qty: 1 }, fields: defectFields }, { key: "reworkCost", label: "Rework cost", unit: "₹", type: "money", show: (v) => v.rework > 0 }, { key: "notes", label: "Notes", type: "textarea", rows: 2 }]} />}
    </>
  );
}
