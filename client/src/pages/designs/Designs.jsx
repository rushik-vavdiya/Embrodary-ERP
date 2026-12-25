import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload } from "lucide-react";
import Button from "../../components/Button.jsx";
import DesignThumb from "../../components/DesignThumb.jsx";
import Drawer from "../../components/ui/Drawer.jsx";
import Picker from "../../components/ui/Picker.jsx";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { postFile } from "../../store/index.js";
import toast from "react-hot-toast";
import { getErrorMessage } from "../../utils/errors.js";
import { DESIGN_STATUSES } from "../../config/enums.js";

export const designForm = [
  { key: "name", label: "Name", required: true }, { key: "code", label: "Code", hint: "Left empty, it is given automatically" }, { key: "partyId", label: "Customer", type: "pick", source: "party" },
  { key: "productType", label: "Product type", type: "lib", from: "product_type", span: 2 }, { key: "fabricType", label: "Fabric", type: "lib", from: "fabric", span: 2 }, { key: "workType", label: "Work type", type: "lib", from: "work_type", span: 2 },
  { key: "tags", label: "Tags", type: "tags" }, { key: "notes", label: "Notes", type: "textarea", rows: 2, span: 6 },
];
const config = {
  title: "Design studio", subtitle: "Draw, digitise and keep every design with its stitch count and approval", url: "/designs", module: "designs", archive: true, add: "New design", size: "lg", link: (r) => `/designs/${r._id}`, timeline: false,
  columns: [
    { key: "name", label: "Name", sort: true, render: (r) => <span className="flex items-center gap-3"><DesignThumb thumb={r.thumb} label={r.name} /><span><span className="block font-medium">{r.name}</span><span className="block text-xs text-stone-500">{r.code}</span></span></span> },
    { key: "partyId.name", label: "Customer" }, { key: "stats.stitches", label: "Stitches", type: "number" }, { key: "size", label: "Size (mm)", render: (r, ctx) => (r.stats?.width ? `${ctx.num(r.stats.width)} × ${ctx.num(r.stats.height)}` : "–") },
    { key: "status", label: "Status", type: "status" }, { key: "version", label: "Version", type: "number" }, { key: "updatedAt", label: "Updated", type: "date", sort: true },
  ],
  filters: [{ key: "status", label: "Status", options: DESIGN_STATUSES }, { key: "partyId", label: "Customer", type: "pick", source: "party" }],
  form: designForm,
  afterCreate: (d, { navigate }) => navigate(`/studio/${d._id}`),
};
function ImportDrawer({ onClose }) {
  const { t } = useErp(), navigate = useNavigate(), [file, setFile] = useState(null), [name, setName] = useState(""), [partyId, setParty] = useState(null), [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (!file) return toast.error(t("Please choose a file"));
    setBusy(true);
    try { const r = await postFile("/designs/import", file, { ...(name && { name }), ...(partyId && { partyId: partyId._id }) }); toast.success(r.message); navigate(`/designs/${r.data._id}`); } catch (error) { toast.error(getErrorMessage(error)); setBusy(false); }
  };
  return (
    <Drawer title={t("Import a stitch file")} subtitle={t("DST and EXP files can be imported")} onClose={onClose}>
      <form onSubmit={save} className="space-y-4 p-5">
        <label className="block text-sm">{t("File")}<input type="file" accept=".dst,.exp" className="mt-1 block w-full" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
        <label className="block text-sm">{t("Name")}<input className="control mt-1" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder={file?.name.replace(/\.\w+$/, "") || ""} /></label>
        <div className="text-sm">{t("Customer")}<div className="mt-1"><Picker source="party" value={partyId} label={t("Customer")} onChange={setParty} /></div></div>
        <p className="text-xs text-stone-500">{t("These formats do not store thread colours. Check the colours after importing.")}</p>
        <Button type="submit" loading={busy}>{t("Import")}</Button>
      </form>
    </Drawer>
  );
}
export default function Designs() {
  const { t, can } = useErp(), [importing, setImporting] = useState(false);
  return (
    <>
      <ResourcePage config={{ ...config, headerExtra: () => can("designs", "create") && <Button size="sm" variant="secondary" onClick={() => setImporting(true)}><Upload className="size-4" />{t("Import DST or EXP")}</Button> }} />
      {importing && <ImportDrawer onClose={() => setImporting(false)} />}
    </>
  );
}
