// The page a customer opens from the link: no login
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { api } from "../api/client.js";
import Button from "../components/Button.jsx";
import DesignThumb from "../components/DesignThumb.jsx";
import { PageLoader } from "../components/Spinner.jsx";
import { getErrorMessage } from "../utils/errors.js";
import { LANGUAGE_OPTIONS } from "../config/enums.js";
import { formatDate, formatNumber } from "../../../shared/format.js";

export default function Approve() {
  const { token } = useParams(), { t, i18n } = useTranslation(), [data, setData] = useState(null), [error, setError] = useState(""), [name, setName] = useState(""), [text, setText] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const load = () => api.get(`/public/designs/${token}`).then((r) => setData(r.data.data)).catch((e) => setError(getErrorMessage(e)));
  useEffect(() => { load(); }, [token]);
  const answer = async (decision) => {
    if (!name.trim()) return toast.error(t("Write your name"));
    if (decision !== "approve" && !text.trim()) return toast.error(t("Write a comment"));
    setBusy(true);
    try { const r = await api.post(`/public/designs/${token}`, { name, decision, text }); toast.success(r.data.message); setSent(true); setText(""); await load(); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };
  if (error) return <main className="mx-auto max-w-md p-8 text-center"><p className="text-stone-700">{error}</p></main>;
  if (!data) return <PageLoader />;
  return (
    <main className="mx-auto max-w-[1600px] space-y-4 p-4 py-8">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-sm text-stone-500">{data.business}</p><h1 className="text-xl font-semibold">{data.name}</h1><p className="text-sm text-stone-500">{data.code} · {t("Version")} {data.version}</p></div>
        <select aria-label={t("Language")} className="control h-9 w-28 py-0" value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)}>{LANGUAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      </div>
      <div className="panel p-3"><DesignThumb thumb={data.thumb} label={data.name} className="aspect-square w-full" /></div>
      <div className="panel grid grid-cols-2 gap-3 p-4 text-sm"><p><span className="block text-stone-500">{t("Stitches")}</span>{formatNumber(data.stitches)}</p><p><span className="block text-stone-500">{t("Size (mm)")}</span>{formatNumber(data.width)} × {formatNumber(data.height)}</p>
        <ol className="col-span-2 flex flex-wrap gap-2">{[...new Map(data.colors.map((c) => [c.hex, c])).values()].map((c) => <li key={c.hex} className="flex items-center gap-1.5"><span className="size-4 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />{[c.name, c.code].filter(Boolean).join(" · ")}</li>)}</ol></div>
      {!!data.comments.length && <ul className="panel space-y-3 p-4 text-sm">{data.comments.map((c, i) => <li key={i}><p className="font-medium">{c.by} <span className="font-normal text-stone-500">{formatDate(c.at, { lang: i18n.language, time: true })}</span></p><p className="whitespace-pre-wrap">{c.text}</p></li>)}</ul>}
      {data.status === "approved" ? <p className="panel p-4 text-center font-medium text-teal-800">{t("This design is approved.")}</p> : (
        <div className="panel space-y-3 p-4">
          {sent && <p className="text-sm text-teal-800">{t("Thank you. Your answer was sent.")}</p>}
          <label className="block text-sm">{t("Your name")}<input className="control mt-1" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block text-sm">{t("Comment")}<textarea className="control mt-1 h-auto py-2" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <div className="grid gap-2 sm:grid-cols-3"><Button size="xl" loading={busy} onClick={() => answer("approve")}>{t("Approve")}</Button><Button size="xl" variant="secondary" disabled={busy} onClick={() => answer("changes")}>{t("Ask for changes")}</Button><Button size="xl" variant="secondary" disabled={busy} onClick={() => answer("comment")}>{t("Only comment")}</Button></div>
        </div>
      )}
    </main>
  );
}
