import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Copy, Download, Pencil, PenTool } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/Button.jsx";
import DesignThumb from "../../components/DesignThumb.jsx";
import DesignWarnings from "../../components/DesignWarnings.jsx";
import { FormDrawer } from "../../components/ui/Form.jsx";
import Timeline from "../../components/ui/Timeline.jsx";
import { Action, Badge, Facts, Load, PageHeader, Panel, Stat, Table } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { download } from "../../lib/download.js";
import { send, useApi } from "../../store/index.js";
import { designForm } from "./Designs.jsx";

const FORMATS = ["dst", "exp", "dsb", "jef", "pes", "svg", "json"];
export default function DesignDetail() {
  const { id } = useParams(), { t, num, date, can } = useErp(), q = useApi(`/designs/${id}`), versions = useApi(`/designs/${id}/versions`), files = useApi(`/designs/${id}/files`), [form, setForm] = useState(null), [link, setLink] = useState("");
  const run = (url, params, body) => () => download(url, params, body).then(() => null);
  return <Load q={q}>{(d) => {
    const s = d.stats || {}, locked = d.status === "approved", edit = can("designs", "edit");
    return (
      <>
        <PageHeader back={{ to: "/designs", label: "Design studio" }} title={d.name} subtitle={[d.code, d.partyId?.name, `${t("Version")} ${d.version}`].filter(Boolean).join(" · ")} badge={<Badge value={d.status} />}>
          {edit && <Button size="sm" variant="secondary" onClick={() => setForm("edit")}><Pencil className="size-4" />{t("Details")}</Button>}
          <Link to={`/studio/${id}`} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-teal-700 px-3 text-sm font-medium text-white hover:bg-teal-800"><PenTool className="size-4" />{t("Open studio")}</Link>
        </PageHeader>
        <div className="space-y-5">
          <DesignWarnings warnings={d.warnings} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr]">
            <Panel><DesignThumb thumb={d.thumb} label={d.name} className="aspect-square w-full" /></Panel>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><Stat label={t("Stitches")} value={num(s.stitches || 0)} /><Stat label={t("Size (mm)")} value={s.width ? `${num(s.width)} × ${num(s.height)}` : "–"} /><Stat label={t("Colour changes")} value={num(s.colorChanges || 0)} /><Stat label={t("Sewing time per head")} value={`${num(s.minutes || 0, 1)} ${t("min")}`} /></div>
              <Panel><Facts items={[[t("Trims"), num(s.trims || 0)], [t("Jumps"), num(s.jumps || 0)], [t("Sequins"), num(s.sequins || 0)], [t("Top thread per piece"), `${num(s.topThreadM || 0, 1)} m`], [t("Bobbin thread per piece"), `${num(s.bobbinM || 0, 1)} m`], [t("Product type"), d.productType && t(d.productType)], [t("Fabric"), d.fabricType && t(d.fabricType)], [t("Tags"), d.tags?.join(", ")], [t("Approved by"), d.approvedBy && `${d.approvedBy}, ${date(d.approvedAt, true)}`], [t("Notes"), d.notes]]} /></Panel>
              {!!d.colors?.length && <Panel title={t("Thread colours in order")}><ol className="flex flex-wrap gap-2">{d.colors.map((c, i) => <li key={i} className="flex items-center gap-2 rounded-md border border-stone-200 px-2 py-1 text-sm"><span className="size-4 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />{i + 1}. {[c.name, c.code].filter(Boolean).join(" · ") || c.hex}</li>)}</ol></Panel>}
            </div>
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title={t("Approval")} note={t("An approved design is locked. Save a new version to change it.")}>
              <div className="flex flex-wrap gap-2">
                {edit && !locked && d.status !== "in_review" && <Action url={`/designs/${id}/decide`} body={{ decision: "submit" }}>{t("Send for review")}</Action>}
                {can("designs", "approve") && !locked && <Action url={`/designs/${id}/decide`} body={{ decision: "approve" }} ask={{ title: "Approve this design?", text: "It will be locked for production.", action: "Approve" }}>{t("Approve")}</Action>}
                {edit && !locked && <Button size="sm" variant="secondary" onClick={() => setForm("changes")}>{t("Ask for changes")}</Button>}
                {edit && <Button size="sm" variant="secondary" onClick={() => setForm("comment")}>{t("Add comment")}</Button>}
                {edit && <Button size="sm" variant="secondary" onClick={() => setForm("version")}>{t("Save new version")}</Button>}
                {edit && !!s.stitches && <Button size="sm" variant="secondary" onClick={() => setForm("share")}>{t("Customer link")}</Button>}
                {edit && d.share?.active && <Action method="delete" url={`/designs/${id}/share`} ask={{ title: "Close the customer link?", action: "Close link" }}>{t("Close link")}</Action>}
              </div>
              {d.share?.active && <p className="mt-3 text-sm text-stone-600">{t("A customer link is open until {{date}}", { date: date(d.share.expiresAt, true) })}</p>}
              {link && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-teal-300 bg-teal-50 p-3 text-sm"><code className="break-all">{link}</code><Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success(t("Copied")))}><Copy className="size-4" />{t("Copy")}</Button></div>}
              <ol className="mt-4 space-y-3">{[...(d.comments || [])].reverse().map((c, i) => <li key={i} className="border-l-2 border-stone-200 pl-3 text-sm"><p className="font-medium">{c.by}{c.fromCustomer && <Badge tone="blue">{t("Customer")}</Badge>} <span className="font-normal text-stone-500">{date(c.at, true)} · {t("Version")} {c.version}</span></p>{c.decision !== "comment" && <p className="text-stone-500">{t({ approve: "Approved", changes: "Asked for changes", submit: "Sent for review" }[c.decision] || "Comment")}</p>}{c.text && <p className="whitespace-pre-wrap">{c.text}</p>}</li>)}</ol>
            </Panel>
            <Panel title={t("Versions")} flush>
              <Table rows={versions.data} empty="No versions yet" columns={[{ key: "no", label: "Version" }, { key: "note", label: "Note", render: (v) => t(v.note || "") }, { key: "by", label: "By" }, { key: "createdAt", label: "When", render: (v) => date(v.createdAt, true) }, { key: "x", label: "", right: true, render: (v) => edit && !locked && <Action url={`/designs/${id}/versions/${v.no}/restore`} ask={{ title: "Bring back this version?", text: "The working copy is replaced. Save a version first to keep it.", action: "Restore" }}>{t("Restore")}</Action> }]} />
            </Panel>
          </div>
          {can("designs", "export") && (
            <Panel title={t("Machine and drawing files")} note={t("Files are checked by reading them back. Test on your machine with a sample before production.")}>
              <div className="flex flex-wrap gap-2">{FORMATS.map((f) => <Action key={f} icon={Download} run={run(`/designs/${id}/export`, undefined, { format: f })}>{f.toUpperCase()}</Action>)}</div>
              {!!files.data?.length && <div className="mt-4"><Table rows={files.data} columns={[{ key: "name", label: "File" }, { key: "stitches", label: "Stitches", right: true, render: (f) => num(f.stitches || 0) }, { key: "by", label: "By" }, { key: "createdAt", label: "When", render: (f) => date(f.createdAt, true) }, { key: "x", label: "", right: true, render: (f) => <Action icon={Download} run={run(`/designs/files/${f._id}`)}>{t("Download")}</Action> }]} /></div>}
            </Panel>
          )}
          {can("audit") && <Panel><Timeline id={id} /></Panel>}
        </div>
        {form === "edit" && <FormDrawer title="Edit" size="lg" isNew={false} fields={designForm} initial={d} url={`/designs/${id}`} method="patch" onClose={() => setForm(null)} />}
        {(form === "changes" || form === "comment") && <FormDrawer title={form === "changes" ? "Ask for changes" : "Add comment"} url={`/designs/${id}/decide`} initial={{ decision: form }} transform={(b) => ({ ...b, decision: form })} onClose={() => setForm(null)} fields={[{ key: "text", label: "Comment", type: "textarea", required: true, span: 6 }]} />}
        {form === "version" && <FormDrawer title="Save new version" url={`/designs/${id}/versions`} initial={{}} onClose={() => setForm(null)} fields={[{ key: "note", label: "Note", span: 6, hint: "What changed" }]} />}
        {form === "share" && <FormDrawer title="Customer link" url={`/designs/${id}/share`} submit="Create link" initial={{ days: 14 }} onClose={() => setForm(null)} onDone={(r) => setLink(r.url)} fields={[{ key: "days", label: "Valid for days", type: "number", required: true, span: 3, hint: "Anyone with the link can see the design and answer. A new link closes the old one." }]} />}
      </>);
  }}</Load>;
}
