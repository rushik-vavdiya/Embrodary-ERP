import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import { Load, Panel, Table } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { download } from "../../lib/download.js";
import { postFile, refreshData, useApi } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";

export default function Import() {
  const { t, num } = useErp(), [params, setParams] = useSearchParams(), type = params.get("type") || "", types = useApi("/system/import/types");
  const [file, setFile] = useState(null), [result, setResult] = useState(null), [done, setDone] = useState(null), [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); } };
  const choose = (f) => { setFile(f); setResult(null); setDone(null); if (f) run(async () => setResult((await postFile(`/system/import/${type}/preview`, f)).data)); };
  const commit = () => run(async () => { const r = (await postFile(`/system/import/${type}`, file)).data; setDone(r); setResult(null); refreshData(); });
  const problems = (list) => <Table rows={list} keyOf={(r) => r.row} columns={[{ key: "row", label: "Row" }, { key: "e", label: "Problem", render: (r) => r.errors.map((e) => [e.label, e.message].filter(Boolean).join(": ")).join("; ") }]} />;
  return (
    <div className="max-w-4xl space-y-5">
      <Load q={types}>{(list) => (
        <Panel title={t("1. Choose what to import")} note={t("Download the sample file, fill it in, then upload it. Nothing is saved until you confirm.")}>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label={t("What to import")} className="control w-64" value={type} onChange={(e) => setParams({ type: e.target.value }, { replace: true })}><option value="">{t("Choose…")}</option>{list.map((x) => <option key={x.key} value={x.key}>{t(x.label)}</option>)}</select>
            {type && ["xlsx", "csv"].map((format) => <Button key={format} size="sm" variant="secondary" onClick={() => run(() => download(`/system/import/${type}/template`, { format }))}><Download className="size-4" />{t("Sample")} {format === "xlsx" ? "Excel" : "CSV"}</Button>)}
          </div>
        </Panel>)}</Load>
      {type && (
        <Panel title={t("2. Upload the file")}>
          <input key={type} type="file" accept=".xlsx,.csv" aria-label={t("File")} className="block w-full text-sm" onChange={(e) => choose(e.target.files[0] || null)} />
          {busy && <p className="mt-2 text-sm text-stone-500">{t("Reading the file…")}</p>}
        </Panel>
      )}
      {result && (
        <Panel title={t("3. Check and import")} flush actions={<Button size="sm" loading={busy} disabled={!result.valid} onClick={commit}>{t("Import {{count}} rows", { count: num(result.valid) })}</Button>}>
          <p className="px-4 py-2 text-sm">{t("{{valid}} rows are ready. {{invalid}} rows have problems and will be left out.", { valid: num(result.valid), invalid: num(result.invalid) })}</p>
          {!!result.errors.length && problems(result.errors)}
          <Table rows={result.sample} keyOf={(r) => r.row} empty="The file has no rows" columns={[{ key: "row", label: "Row" }, ...result.fields.slice(0, 5).map((f) => ({ key: f.key, label: f.label, render: (r) => String(f.key.split(".").reduce((v, k) => v?.[k], r.data) ?? "–") }))]} />
        </Panel>
      )}
      {done && <Panel title={t("Finished")} flush><p className="px-4 py-3 text-sm">{t("{{count}} records were added.", { count: num(done.created) })}</p>{!!done.failed.length && problems(done.failed)}</Panel>}
    </div>
  );
}
