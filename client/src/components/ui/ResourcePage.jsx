import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Archive, ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Pencil, Plus, RotateCcw, Search, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../Button.jsx";
import Drawer from "./Drawer.jsx";
import Picker from "./Picker.jsx";
import Timeline from "./Timeline.jsx";
import { FormDrawer, LibrarySelect, get } from "./Form.jsx";
import { Badge, Busy, Empty, Facts, Menu, PageHeader, Problem, Skeleton, confirm } from "./index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { send, useApi } from "../../store/index.js";
import { download } from "../../lib/download.js";
import { getErrorMessage } from "../../utils/errors.js";

export const cellValue = (c, row, ctx) => {
  if (c.render) return c.render(row, ctx);
  const v = get(row, c.key);
  if (v === undefined || v === null || v === "") return <span className="text-stone-300">–</span>;
  if (c.type === "money") return ctx.money(v);
  if (c.type === "number") return ctx.num(v);
  if (c.type === "percent") return `${ctx.num(v, 1)}%`;
  if (c.type === "date") return ctx.date(v);
  if (c.type === "datetime") return ctx.date(v, true);
  if (c.type === "status") return <Badge value={v} />;
  if (c.type === "code") return Array.isArray(v) ? v.map(ctx.code).join(", ") : ctx.code(v);
  if (c.type === "bool") return ctx.t(v ? "Yes" : "No");
  return Array.isArray(v) ? v.join(", ") : String(v);
};
export const isRight = (c) => ["money", "number", "percent"].includes(c.type);
const RESERVED = ["page", "sort", "q", "new", "open"];

// One screen for every list: search, filters, sort, pages, bulk actions, export, form and details.
// Everything it needs comes from a config object (see src/resources).
export default function ResourcePage({ config: c, embedded, fixed, defaults }) {
  const ctx = useErp(), { t, can } = ctx, navigate = useNavigate(), [params, setParams] = useSearchParams(), [local, setLocal] = useState(new URLSearchParams());
  const [search, set] = embedded ? [local, setLocal] : [params, setParams];
  const [text, setText] = useState(search.get("q") || ""), [chosen, setChosen] = useState([]), [form, setForm] = useState(null), [open, setOpen] = useState(null), [busy, setBusy] = useState(false);
  const update = (values) => set((old) => { const next = new URLSearchParams(old); for (const [k, v] of Object.entries(values)) if (v === null || v === undefined || v === "") next.delete(k); else next.set(k, v); if (!("page" in values)) next.delete("page"); return next; }, { replace: true });
  useEffect(() => { const timer = setTimeout(() => { if (text !== (search.get("q") || "")) update({ q: text }); }, 300); return () => clearTimeout(timer); }, [text]);
  const query = useMemo(() => ({ ...c.params, ...Object.fromEntries([...search].filter(([k]) => !["new", "open"].includes(k))), ...fixed }), [search, fixed, c]);
  const q = useApi(c.url, { limit: 25, ...query }), data = q.data, rows = Array.isArray(data) ? data : data?.items || [];
  const allow = (action) => (c.module ? can(c.module, action) : true), columns = c.columns.filter((x) => (!x.cost || ctx.seesMoney) && (!x.show || x.show(ctx))), filters = (c.filters || []).filter((f) => !f.show || f.show(ctx));
  const archived = search.get("archived") === "true", sort = search.get("sort") || "", filtered = [...search.keys()].some((k) => !RESERVED.includes(k) || k === "q");
  useEffect(() => { setChosen([]); }, [q.data]);
  useEffect(() => { if (!embedded && search.get("new") && c.form && allow("create")) { setForm({ row: null }); update({ new: null }); } }, [search.get("new")]);

  const edit = async (row) => { if (!c.fetchFull) return setForm({ row }); setBusy(true); try { const { api } = await import("../../api/client.js"); setForm({ row: (await api.get(`${c.url}/${row._id}`)).data.data }); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); } };
  const run = async (fn) => { setBusy(true); try { const r = await fn(); if (r?.message) toast.success(r.message); return r; } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); } };
  const archive = async (ids, action) => {
    if (action === "archive" && !(await confirm({ title: "Archive {{count}} records?", params: { count: ids.length }, text: "They disappear from lists, but old orders and reports keep them. You can restore them later.", action: "Archive" }))) return;
    const r = await run(() => send("post", `${c.url}/bulk`, { ids, action }));
    r?.data?.failed?.forEach((f) => toast.error(f.message, { duration: 6000 }));
  };
  const exportAs = (format) => run(async () => { await download(`${c.url}/export`, { ...query, format, page: undefined }); });
  const openRow = (row) => (c.link ? navigate(c.link(row)) : setOpen(row));
  const actions = (row) => [
    ...(c.actions?.(row, ctx, { run, edit, navigate, setForm }) || []),
    c.form && c.edit !== false && !archived && allow("edit") && (!c.editable || c.editable(row, ctx)) && { label: "Edit", icon: Pencil, onClick: () => edit(row) },
    c.archive && allow("delete") && (archived ? { label: "Restore", icon: RotateCcw, onClick: () => archive([row._id], "restore") } : { label: "Archive", icon: Archive, danger: true, onClick: () => archive([row._id], "archive") }),
  ].filter(Boolean);
  const bulk = c.archive && allow("delete");
  const head = (
    <>
      {c.export !== false && allow("export") && <Menu text={t("Export")} icon={Download} items={["xlsx", "pdf", "csv"].map((f) => ({ label: { xlsx: "Excel", pdf: "PDF", csv: "CSV" }[f], onClick: () => exportAs(f) }))} />}
      {c.importType && allow("create") && <Button size="sm" variant="secondary" onClick={() => navigate(`/settings/import?type=${typeof c.importType === "function" ? c.importType(query) : c.importType}`)}><Upload className="size-4" />{t("Import")}</Button>}
      {c.form && allow("create") && <Button size="sm" onClick={() => setForm({ row: null })}><Plus className="size-4" />{t(c.add || "Add")}</Button>}
    </>
  );
  const none = filtered ? { title: "No matches", text: "Change the search or clear the filters." } : c.empty || { title: "Nothing here yet" };
  return (
    <div>
      {embedded ? <div className="mb-3 flex justify-end gap-2">{head}</div> : <PageHeader title={t(c.title)} subtitle={c.subtitle && t(c.subtitle)}>{c.headerExtra?.(ctx)}{head}</PageHeader>}
      {c.above?.(ctx, data, query)}
      <div className="panel">
        {/* search on the left, filters on the right; a filter in use is tinted */}
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3 sm:px-5">
          {c.search !== false && <div className="relative w-full sm:w-80"><Search className="pointer-events-none absolute top-3 left-3 size-4 text-stone-400" /><input type="search" aria-label={t("Search")} placeholder={t("Search…")} className="control border-transparent bg-stone-100 pl-9 focus:bg-white" value={text} onChange={(e) => setText(e.target.value)} /></div>}
          {(q.isFetching || busy) && <Busy />}
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full sm:ml-auto sm:justify-end">
            {filtered && <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-teal-800 hover:bg-teal-50" onClick={() => { setText(""); set(new URLSearchParams(), { replace: true }); }}><X aria-hidden className="size-4" />{t("Clear filters")}</button>}
            {filters.map((f) => (
              <div key={f.key} className={`w-[calc(50%-4px)] sm:w-48 ${search.get(f.key) ? "filter-on" : ""}`}>
                {f.type === "pick" ? <Picker source={f.source} value={search.get(f.key) || null} placeholder={t(f.label)} label={t(f.label)} onChange={(d) => update({ [f.key]: d?._id })} />
                  : f.type === "lib" ? <LibrarySelect type={f.from} by={f.by || "name"} placeholder={`${t(f.label)}: ${t("All")}`} value={search.get(f.key)} onChange={(v) => update({ [f.key]: v })} />
                    : <select aria-label={t(f.label)} className="control py-0" value={search.get(f.key) || ""} onChange={(e) => update({ [f.key]: e.target.value })}><option value="">{t(f.label)}: {t("All")}</option>{(typeof f.options === "function" ? f.options(ctx) : f.options).map((o) => (typeof o === "object" ? <option key={o.value} value={o.value}>{o.plain ? o.label : t(o.label)}</option> : <option key={o} value={o}>{ctx.code(o)}</option>))}</select>}
              </div>
            ))}
            {c.dates && <div className="flex items-center gap-1.5 text-sm text-stone-500 max-sm:w-full"><input type="date" aria-label={t("From")} className="control w-40 min-w-0 max-sm:flex-1" value={search.get("from") || ""} onChange={(e) => update({ from: e.target.value })} />–<input type="date" aria-label={t("To")} className="control w-40 min-w-0 max-sm:flex-1" value={search.get("to") || ""} onChange={(e) => update({ to: e.target.value })} /></div>}
            {c.archive && <label className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-teal-700/30 ${archived ? "border-teal-700 bg-teal-50 text-teal-900" : "border-stone-300 text-stone-600 hover:border-stone-400"}`}><input type="checkbox" className="sr-only" checked={archived} onChange={(e) => update({ archived: e.target.checked ? "true" : null })} /><Archive aria-hidden className="size-4" />{t("Archived")}</label>}
          </div>
        </div>
        {!!chosen.length && <div className="flex items-center gap-3 border-b border-teal-200 bg-teal-50 px-4 py-2 text-sm"><span>{t("{{count}} selected", { count: chosen.length })}</span><Button size="sm" variant="secondary" onClick={() => archive(chosen, archived ? "restore" : "archive")}>{t(archived ? "Restore" : "Archive")}</Button><button className="text-stone-600 hover:underline" onClick={() => setChosen([])}>{t("Clear")}</button></div>}
        {q.isLoading ? <Skeleton /> : q.error && !data ? <Problem error={q.error} onRetry={q.refetch} /> : !rows.length ? <Empty {...none}>{!filtered && c.form && allow("create") && <Button size="sm" onClick={() => setForm({ row: null })}><Plus className="size-4" />{t(c.add || "Add")}</Button>}</Empty> : (
          <>
            <div className="relative hidden overflow-x-auto md:block">
              <table className="w-full border-collapse">
                <thead><tr className="border-b border-stone-200 bg-stone-50">
                  {bulk && <th className="th w-px"><input type="checkbox" aria-label={t("Select all")} className="block size-4 accent-teal-700" checked={chosen.length === rows.length} onChange={(e) => setChosen(e.target.checked ? rows.map((r) => r._id) : [])} /></th>}
                  {columns.map((x) => { const key = x.sort === true ? x.key : x.sort, on = key && sort.replace("-", "") === key; return <th key={x.key} aria-sort={on ? (sort.startsWith("-") ? "descending" : "ascending") : undefined} className={`th ${isRight(x) ? "text-right" : ""}`}>{key ? <button className="inline-flex items-center gap-1 hover:text-stone-900" onClick={() => update({ sort: on ? (sort.startsWith("-") ? null : `-${key}`) : key })}>{t(x.label)}{on && (sort.startsWith("-") ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}</button> : t(x.label)}</th>; })}
                  <th className="th sticky right-0 w-px bg-stone-50 text-right">{t("Actions")}</th>
                </tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r._id} onClick={() => openRow(r)} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openRow(r)} tabIndex={0} className="group cursor-pointer border-b border-stone-100 outline-none last:border-0 hover:bg-stone-50 focus-visible:bg-teal-50">
                    {bulk && <td className="td w-px" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={t("Select")} className="block size-4 accent-teal-700" checked={chosen.includes(r._id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, r._id] : chosen.filter((x) => x !== r._id))} /></td>}
                    {columns.map((x, i) => <td key={x.key} className={`td ${isRight(x) ? "text-right whitespace-nowrap tabular-nums" : ""} ${i === 0 ? "font-medium" : ""} ${["date", "datetime"].includes(x.type) ? "whitespace-nowrap" : ""}`}>{cellValue(x, r, ctx)}</td>)}
                    <td className="sticky right-0 w-px bg-white py-2 pr-5 pl-4 align-middle group-hover:bg-stone-50 group-focus-visible:bg-teal-50"><RowActions items={actions(r)} className="justify-end" /></td>
                  </tr>))}</tbody>
              </table>
            </div>
            <ul className="divide-y divide-stone-100 md:hidden">{rows.map((r) => (
              <li key={r._id} className="px-4 py-3" onClick={() => openRow(r)}>
                <div className="min-w-0">
                  <div className="font-medium">{cellValue(columns[0], r, ctx)}</div>
                  <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{columns.slice(1).filter((x) => x.render || get(r, x.key)).map((x) => <div key={x.key} className="min-w-0"><dt className="text-xs text-stone-500">{t(x.label)}</dt><dd className="break-words">{cellValue(x, r, ctx)}</dd></div>)}</dl>
                </div>
                <RowActions items={actions(r)} className="mt-2.5 flex-wrap" />
              </li>))}</ul>
            {!Array.isArray(data) && <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-5 py-3 text-sm text-stone-600">
              <span>{t("{{from}}–{{to}} of {{total}}", { from: (data.page - 1) * data.limit + 1, to: Math.min(data.total, data.page * data.limit), total: ctx.num(data.total) })}</span>
              <div className="flex items-center gap-1">
                <select aria-label={t("Rows per page")} className="control h-8 w-20 py-0" value={search.get("limit") || 25} onChange={(e) => update({ limit: e.target.value })}>{[25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select>
                <Button size="sm" variant="ghost" aria-label={t("Previous page")} disabled={data.page <= 1} onClick={() => update({ page: data.page - 1 })}><ChevronLeft className="size-4" /></Button>
                <span>{data.page} / {data.pages}</span>
                <Button size="sm" variant="ghost" aria-label={t("Next page")} disabled={data.page >= data.pages} onClick={() => update({ page: data.page + 1 })}><ChevronRight className="size-4" /></Button>
              </div>
            </footer>}
          </>
        )}
      </div>
      {form && <FormDrawer title={form.title || (form.row ? c.editTitle || "Edit" : c.add || "Add")} size={form.size || c.size} fields={form.fields || c.form} isNew={form.isNew ?? !form.row}
        initial={form.initial || (form.row ? (c.toForm ? c.toForm(form.row, ctx) : form.row) : { ...(typeof c.defaults === "function" ? c.defaults(ctx) : c.defaults), ...defaults })}
        url={form.url || (form.row ? `${c.url}/${form.row._id}` : c.url)} method={form.method || (form.row ? c.updateMethod || "patch" : "post")} transform={form.transform || c.transform} extra={form.extra || c.formExtra} submit={form.submit}
        onClose={() => setForm(null)} onDone={(d) => { form.onDone?.(d); if (!form.row && !form.url && c.afterCreate) c.afterCreate(d, { navigate }); }} />}
      {open && <Details c={c} row={open} onClose={() => setOpen(null)} actions={actions(open).map((a) => ({ ...a, onClick: () => { setOpen(null); a.onClick(); } }))} />}
    </div>
  );
}
// The actions of one row, as buttons. A click here must not also open the row.
function RowActions({ items, className }) {
  const { t } = useErp();
  if (!items.length) return null;
  return (
    <div className={`flex gap-1.5 ${className}`} onClick={(e) => e.stopPropagation()}>
      {items.map((a) => <button key={a.label} type="button" onClick={a.onClick} className={`inline-flex min-h-8 items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 text-[13px] font-medium whitespace-nowrap ${a.danger ? "text-red-700 hover:border-red-300 hover:bg-red-50" : "text-stone-700 hover:border-teal-700 hover:text-teal-900"}`}>{a.icon && <a.icon aria-hidden className="size-3.5" />}{t(a.label)}</button>)}
    </div>
  );
}
function Details({ c, row, onClose, actions }) {
  const ctx = useErp(), { t } = ctx, columns = c.columns.filter((x) => (!x.cost || ctx.seesMoney) && (!x.show || x.show(ctx)));
  return (
    <Drawer title={cellValue(columns[0], row, ctx)} subtitle={t(c.title)} onClose={onClose} size={c.detailSize || "md"}>
      <div className="space-y-6 p-5">
        {!!actions.length && <div className="flex flex-wrap gap-2">{actions.map((a) => <Button key={a.label} size="sm" variant="secondary" className={a.danger ? "text-red-700" : ""} onClick={a.onClick}>{a.icon && <a.icon className="size-4" />}{t(a.label)}</Button>)}</div>}
        <Facts items={[...columns.slice(1), ...(c.more || [])].filter((x) => x.render || ![undefined, null, ""].includes(get(row, x.key))).filter((x) => !x.cost || ctx.seesMoney).map((x) => [t(x.label), cellValue(x, row, ctx)])} />
        {c.detail?.(row, ctx, onClose)}
        {ctx.can("audit") && c.timeline !== false && <Timeline id={row._id} />}
      </div>
    </Drawer>
  );
}
