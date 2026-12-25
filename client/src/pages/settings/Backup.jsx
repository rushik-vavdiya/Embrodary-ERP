import { useState } from "react";
import { Download } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import { Panel, Table } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { download } from "../../lib/download.js";
import { postFile, refreshData } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";

export default function Backup() {
  const { t, num, date, business } = useErp(), [file, setFile] = useState(null), [preview, setPreview] = useState(null), [name, setName] = useState(""), [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); } };
  const choose = (f) => { setFile(f); setPreview(null); setName(""); if (f) run(async () => setPreview((await postFile("/system/backup/preview", f)).data)); };
  const restore = () => run(async () => { const r = await postFile("/system/backup/restore", file, { confirm: name }); toast.success(r.message || t("Restored")); setFile(null); setPreview(null); refreshData(); });
  return (
    <div className="max-w-[1600px] space-y-5">
      <Panel title={t("Download a backup")} note={t("Everything of this business in one file. Keep it somewhere safe: it has private records. API keys, alerts and the activity log are not included.")}>
        <Button loading={busy} onClick={() => run(() => download("/system/backup"))}><Download className="size-4" />{t("Download backup")}</Button>
      </Panel>
      <Panel title={t("Restore from a backup")} note={t("Restoring replaces the current records with the records in the file. It cannot be undone, so download a backup first.")}>
        <input type="file" accept=".gz,.json" aria-label={t("Backup file")} className="block w-full text-sm" onChange={(e) => choose(e.target.files[0] || null)} />
        {preview && (
          <div className="mt-4 space-y-3">
            <p className="text-sm">{t("Backup of")} <b>{preview.business}</b>, {date(preview.createdAt, true)}</p>
            <Table rows={preview.rows} keyOf={(r) => r.name} columns={[{ key: "name", label: "Records" }, { key: "inFile", label: "In the file", right: true, render: (r) => num(r.inFile) }, { key: "now", label: "Now", right: true, render: (r) => num(r.now) }]} />
            <label className="block text-sm">{t("Type the business name to confirm: {{name}}", { name: business?.name })}<input className="control mt-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <Button className="!bg-red-700 hover:!bg-red-800" loading={busy} disabled={name.trim() !== business?.name} onClick={restore}>{t("Replace all records")}</Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
