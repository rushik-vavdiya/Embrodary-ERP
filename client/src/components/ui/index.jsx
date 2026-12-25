import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronDown, Inbox, Loader2, MoreHorizontal } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../Button.jsx";
import { code, t as tr } from "../../lib/i18n.js";
import { newKey, send } from "../../store/index.js";
import { getErrorMessage } from "../../utils/errors.js";
import { confirm } from "./Confirm.jsx";

const TONE = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", red: "bg-red-50 text-red-800 ring-red-600/20", amber: "bg-amber-50 text-amber-900 ring-amber-600/25",
  blue: "bg-sky-50 text-sky-800 ring-sky-600/20", teal: "bg-teal-50 text-teal-800 ring-teal-600/20", grey: "bg-stone-100 text-stone-700 ring-stone-500/20",
};
const BY = {
  green: "running done paid posted approved accepted received present active closed delivery dispatched invoiced credit in fabric_in success recovered",
  red: "breakdown cancelled rejected reversed absent urgent error critical out delayed",
  amber: "idle maintenance on_hold paused partial pending changes_requested rework high low half_day warning setup thread_change design_change part unpaid overdue scheduled",
  blue: "in_review sent planned production quality assigned ordered issued open info enquiry leave sample packing converted",
};
const toneOf = Object.fromEntries(Object.entries(BY).flatMap(([tone, list]) => list.split(" ").map((c) => [c, tone])));
export const Badge = ({ value, tone, children }) => (value || children ? <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${TONE[tone || toneOf[value] || "grey"]}`}>{children || code(value)}</span> : null);

export function PageHeader({ title, subtitle, back, children, badge }) {
  const { t } = useTranslation();
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {back && <Link to={back.to} className="mb-1 inline-block text-sm text-stone-500 hover:text-stone-900">← {t(back.label)}</Link>}
        <h1 className="flex flex-wrap items-center gap-2.5 text-xl font-semibold tracking-tight sm:text-2xl">{title}{badge}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
export const Panel = ({ title, actions, children, className = "", flush, note }) => (
  <section className={`panel min-w-0 ${className}`}>
    {(title || actions) && <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3"><div><h2 className="text-sm font-semibold">{title}</h2>{note && <p className="mt-0.5 text-xs text-stone-500">{note}</p>}</div>{actions}</div>}
    <div className={flush ? "" : title ? "px-4 pb-4" : "p-4"}>{children}</div>
  </section>
);
export const Stat = ({ label, value, hint, tone, to }) => {
  const body = <><p className="text-xs font-medium text-stone-500">{label}</p><p className={`mt-1 text-xl font-semibold tracking-tight ${tone === "bad" ? "text-red-700" : tone === "good" ? "text-emerald-800" : ""}`}>{value}</p>{hint && <p className="mt-0.5 text-xs text-stone-500">{hint}</p>}</>;
  return to ? <Link to={to} className="panel block p-4 transition hover:border-stone-400">{body}</Link> : <div className="panel p-4">{body}</div>;
};
export const Facts = ({ items, cols = "sm:grid-cols-2" }) => (
  <dl className={`grid gap-x-6 gap-y-3 ${cols}`}>
    {items.filter((i) => i && i[1] !== undefined && i[1] !== null && i[1] !== "" && i[1] !== false).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-stone-500">{label}</dt><dd className="mt-0.5 text-sm break-words text-stone-900">{value}</dd></div>)}
  </dl>
);
export const Skeleton = ({ rows = 6 }) => <div role="status" aria-label={tr("Loading")} className="space-y-2.5 p-4">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-8 animate-pulse rounded bg-stone-100" style={{ width: `${100 - (i % 3) * 8}%` }} />)}</div>;
export const Empty = ({ title = "Nothing here yet", text, children, icon: Icon = Inbox }) => {
  const { t } = useTranslation();
  return <div className="flex flex-col items-center px-6 py-12 text-center"><Icon className="size-8 text-stone-300" /><p className="mt-3 text-sm font-medium">{t(title)}</p>{text && <p className="mt-1 max-w-sm text-sm text-stone-500">{t(text)}</p>}{children && <div className="mt-4">{children}</div>}</div>;
};
export const Problem = ({ error, onRetry }) => {
  const { t } = useTranslation();
  return <div role="alert" className="flex flex-col items-center px-6 py-10 text-center"><AlertTriangle className="size-7 text-amber-600" /><p className="mt-2 max-w-md text-sm">{error?.message || t("Something went wrong")}</p>{onRetry && <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry}>{t("Try again")}</Button>}</div>;
};
// Loading, error and empty states for one request
export const Load = ({ q, children, rows, empty }) => (q.isLoading ? <Skeleton rows={rows} /> : q.error && !q.data ? <Problem error={q.error} onRetry={q.refetch} /> : empty && !(q.data?.items || q.data)?.length ? <Empty {...empty} /> : q.data === undefined ? <Skeleton rows={rows} /> : children(q.data));

export const Tabs = ({ items, value, onChange }) => (
  <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-stone-200">
    {items.filter(Boolean).map(({ key, label, count }) => <button key={key} role="tab" aria-selected={value === key} onClick={() => onChange(key)} className={`-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap ${value === key ? "border-teal-700 font-medium text-stone-900" : "border-transparent text-stone-500 hover:text-stone-900"}`}>{label}{count ? <span className="ml-1.5 rounded-full bg-stone-200 px-1.5 text-xs">{count}</span> : null}</button>)}
  </div>
);
export const Table = ({ columns, rows, foot, onRow, keyOf = (r, i) => r._id || i, empty = "Nothing here yet" }) => {
  const { t } = useTranslation();
  if (!rows?.length) return <p className="px-4 py-6 text-center text-sm text-stone-500">{t(empty)}</p>;
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse">
        <thead><tr className="border-b border-stone-200">{columns.map((c) => <th key={c.key} className={`th ${c.right ? "text-right" : ""}`}>{t(c.label)}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={keyOf(r, i)} onClick={onRow && (() => onRow(r))} className={`border-b border-stone-100 last:border-0 ${r.bold ? "bg-stone-50 font-semibold" : ""} ${onRow ? "cursor-pointer hover:bg-stone-50" : ""}`}>{columns.map((c) => <td key={c.key} className={`td ${c.right ? "text-right tabular-nums whitespace-nowrap" : ""}`}>{c.render ? c.render(r, i) : r[c.key]}</td>)}</tr>)}</tbody>
        {foot && <tfoot><tr className="border-t border-stone-300 font-semibold">{columns.map((c, i) => <td key={c.key} className={`td ${c.right ? "text-right tabular-nums whitespace-nowrap" : ""}`}>{foot[c.key] ?? (i ? "" : t("Total"))}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
};

// A button that runs a request: shows progress, the server's message, and cannot be pressed twice
export function Action({ run, method = "post", url, body, ask, onDone, children, icon: Icon, ...props }) {
  const [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const click = async (e) => {
    e.stopPropagation();
    let data = body;
    if (ask) { const answer = await confirm(ask); if (!answer) return; if (ask.reason) data = { ...body, [ask.field || "reason"]: answer }; }
    setBusy(true);
    try { const res = run ? await run(data) : await send(method, url, data, { key: newKey() }); if (res?.message) toast.success(res.message); onDone?.(res?.data); } catch (error) { if (error) toast.error(getErrorMessage(error)); } finally { if (alive.current) setBusy(false); }
  };
  return <Button size="sm" variant="secondary" loading={busy} onClick={click} {...props}>{Icon && !busy && <Icon className="size-4" />}{children}</Button>;
}
// "More" menu. items: [{ label, icon, onClick, danger }]
export function Menu({ items, label, icon: Icon = MoreHorizontal, text }) {
  const [open, setOpen] = useState(false), ref = useRef(null), { t } = useTranslation(), list = items.filter(Boolean);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) { if (e.type === "keydown") e.preventDefault(); setOpen(false); } };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", away, true);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", away, true); };
  }, [open]);
  if (!list.length) return null;
  return (
    <div ref={ref} className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={text ? undefined : label || t("More actions")} onClick={() => setOpen(!open)} className={text ? "inline-flex h-8 items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 text-[13px] font-medium hover:bg-stone-50" : "rounded-md p-1.5 text-stone-500 hover:bg-stone-100"}>
        <Icon className="size-4" />{text}{text && <ChevronDown className="size-3.5 text-stone-400" />}
      </button>
      {open && <div role="menu" className="absolute right-0 z-20 mt-1 min-w-44 animate-pop-in rounded-lg border border-stone-200 bg-white py-1 shadow-lg">{list.map((i) => <button key={i.label} role="menuitem" onClick={() => { setOpen(false); i.onClick(); }} className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm whitespace-nowrap hover:bg-stone-50 ${i.danger ? "text-red-700" : ""}`}>{i.icon && <i.icon className="size-4 opacity-70" />}{t(i.label)}</button>)}</div>}
    </div>
  );
}
export const Busy = () => <Loader2 className="size-4 animate-spin text-stone-400" />;
export { confirm };
