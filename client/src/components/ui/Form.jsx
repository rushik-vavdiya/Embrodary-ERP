import { useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../Button.jsx";
import Drawer from "./Drawer.jsx";
import Picker from "./Picker.jsx";
import { confirm } from "./Confirm.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { fromLocalInput } from "../../../../shared/format.js";
import { newKey, postFile, send, useApi } from "../../store/index.js";
import { getErrorMessage, getFieldErrors } from "../../utils/errors.js";
import { same, useUnsaved } from "../../lib/unsaved.js";

export const get = (o, path) => path.split(".").reduce((v, k) => v?.[k], o);
export const put = (o, path, v) => { const [k, ...rest] = path.split("."), copy = Array.isArray(o) ? [...o] : { ...o }; copy[k] = rest.length ? put(copy[k] ?? {}, rest.join("."), v) : v; return copy; };
const visible = (f, row, all, ctx) => !f.show || f.show(row, ctx, all);

// Form values -> what the API expects. Money is typed in rupees and stored in paise.
export const serialize = (fields, row, ctx, { all = row, before } = {}) => {
  let out = {};
  for (const f of fields) {
    if (f.virtual || f.type === "note" || !visible(f, row, all, ctx)) continue;
    const v = get(row, f.key);
    let r;
    if (f.type === "pick") r = v?._id ?? (v || null);
    else if (f.type === "picks") r = (v || []).map((x) => x?._id ?? x);
    else if (f.type === "lines") r = (v || []).map((l) => ({ ...(f.keepId && l._id && { _id: l._id }), ...serialize(f.fields, l, ctx, { all }) }));
    else if (["number", "money", "percent"].includes(f.type)) r = v === "" || v === undefined || v === null || Number.isNaN(v) ? (before && get(before, f.key) ? 0 : undefined) : f.scale ? v / f.scale : v;
    else if (f.type === "bool") r = !!v;
    else if (f.type === "select" || f.type === "time") r = v || undefined;
    else if (f.type === "date") r = v || null;
    else if (f.type === "datetime") r = v ? fromLocalInput(v, ctx.timeZone).toISOString() : undefined;
    else if (f.type === "tags") r = Array.isArray(v) ? v : String(v || "").split(",").map((x) => x.trim()).filter(Boolean);
    else r = v ?? undefined;
    if (r !== undefined) out = put(out, f.key, r);
  }
  return out;
};
const check = (fields, row, ctx, all = row, path = "") => fields.reduce((errors, f) => {
  if (!visible(f, row, all, ctx) || f.virtual) return errors;
  const v = get(row, f.key), empty = v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
  if (f.required && empty) errors[path + f.key] = "This field is required";
  if (f.type === "lines") (v || []).forEach((l, i) => Object.assign(errors, check(f.fields, l, ctx, all, `${path}${f.key}.${i}.`)));
  return errors;
}, {});

// Number box that keeps what was typed ("1.", "") and reports a number
export function NumberInput({ value, onChange, factor = 1, invalid, className = "", ...props }) {
  const show = (v) => (v === undefined || v === null || v === "" || Number.isNaN(v) ? "" : String(+(v / factor).toFixed(6))), [text, setText] = useState(show(value)), last = useRef(value);
  if (last.current !== value) { last.current = value; const now = text === "" ? undefined : Math.round(Number(text) * factor * 1e6) / 1e6; if (now !== value) setText(show(value)); }
  const change = (e) => {
    const s = e.target.value.replace(/,/g, "");
    if (!/^-?\d*\.?\d*$/.test(s)) return;
    setText(s);
    const v = s === "" || s === "-" || s === "." ? undefined : factor === 100 ? Math.round(Number(s) * 100) : Number(s) * factor;
    last.current = v; onChange(v);
  };
  return <input inputMode="decimal" className={`control tabular-nums ${invalid ? "control-error" : ""} ${className}`} aria-invalid={!!invalid} value={text} onChange={change} {...props} />;
}
export function LibrarySelect({ type, value, onChange, by = "name", id, invalid, filter, placeholder }) {
  const { data } = useApi("/library/pick"), { t } = useTranslation(), { language } = useErp();
  const list = (data?.[type] || []).filter((d) => !filter || filter(d)), name = (d) => (language === "gu" && d.nameGu) || (language === "hi" && d.nameHi) || t(d.name), key = by === "_id" ? "_id" : by;
  return (
    <select id={id} className={`control ${invalid ? "control-error" : ""}`} value={value?._id || value || ""} onChange={(e) => onChange(e.target.value || (by === "_id" ? null : ""), list.find((d) => d[key] === e.target.value))}>
      <option value="">{placeholder || t("Not set")}</option>
      {value && typeof value === "string" && by !== "_id" && !list.some((d) => d[key] === value) && <option value={value}>{value}</option>}
      {list.map((d) => <option key={d._id} value={d[key]}>{name(d)}</option>)}
    </select>
  );
}

// Bill photos or PDFs. Each file is uploaded as it is chosen; the form keeps only its id and name.
function Files({ id, value, onChange, invalid, module }) {
  const { t } = useErp(), [busy, setBusy] = useState(false), list = value || [];
  const add = async (input) => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    try { const r = await postFile("/files", file, { module }, { refresh: false }); onChange([...list, { fileId: r.data._id, name: r.data.name }]); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-2">
      {list.map((f) => <div key={f.fileId} className="flex items-center justify-between gap-2 rounded-md bg-stone-100 px-3 py-2 text-sm"><span className="min-w-0 truncate">{f.name}</span><button type="button" className="shrink-0 text-red-700 hover:underline" onClick={() => onChange(list.filter((x) => x !== f))}>{t("Remove")}</button></div>)}
      {list.length < 5 && <label className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed text-sm font-medium text-teal-800 hover:border-teal-700 hover:bg-teal-50 ${invalid ? "control-error border-red-500" : "border-stone-300"}`}><Upload aria-hidden className="size-4" />{t(busy ? "Uploading…" : "Choose a photo or PDF (up to 5 MB)")}<input id={id} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={busy} onChange={(e) => add(e.target)} /></label>}
    </div>
  );
}

// The lines of the order chosen in the same form
function OrderLine({ id, cls, order, value, onChange }) {
  const { t, num } = useErp(), loaded = order?.items?.[0]?._id, q = useApi(loaded ? null : `/orders/${order?._id || order}`), items = (loaded ? order : q.data)?.items || [];
  return <select id={id} className={cls} value={value || ""} onChange={(e) => onChange(e.target.value)}><option value="">{t("Choose…")}</option>{items.map((i) => <option key={i._id} value={i._id}>{i.description || i.productType || "–"} ({num(i.qty)} {i.unit})</option>)}</select>;
}
function Control({ f, value, onChange, error, id, row, all, setRow }) {
  const ctx = useErp(), { t, code } = ctx, cls = `control ${error ? "control-error" : ""}`;
  const options = typeof f.options === "function" ? f.options(row, ctx, all) : f.options, name = (o) => (typeof o === "object" ? (o.plain ? o.label : t(o.label)) : code(o)), val = (o) => (typeof o === "object" ? o.value : o);
  const picked = (doc) => { onChange(doc); if (f.onPick) setRow((r) => ({ ...r, ...f.onPick(doc, r, ctx, all) })); };
  switch (f.type) {
    case "textarea": return <textarea id={id} rows={f.rows || 3} className={`${cls} h-auto py-2`} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "number": case "percent": return <NumberInput id={id} invalid={error} value={value} onChange={onChange} />;
    case "money": return <NumberInput id={id} invalid={error} value={value} factor={100} onChange={onChange} />;
    case "date": return <input id={id} type="date" className={cls} value={value || ""} onChange={(e) => onChange(e.target.value)} />;
    case "datetime": return <input id={id} type="datetime-local" className={cls} value={value || ""} onChange={(e) => onChange(e.target.value)} />;
    case "month": return <input id={id} type="month" className={cls} value={value || ""} onChange={(e) => onChange(e.target.value)} />;
    case "time": return <input id={id} type="time" className={cls} value={value || ""} onChange={(e) => onChange(e.target.value)} />;
    case "files": return <Files id={id} value={value} onChange={onChange} invalid={error} module={f.module} />;
    case "orderLine": return <OrderLine id={id} cls={cls} order={row.orderId} value={value} onChange={onChange} />;
    case "color": return <div className="flex gap-2"><input type="color" aria-label={t(f.label)} className="h-10 w-12 rounded border border-stone-300 bg-white p-1" value={/^#[0-9a-f]{6}$/i.test(value || "") ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} /><input id={id} className={cls} placeholder="#b91c1c" value={value || ""} onChange={(e) => onChange(e.target.value)} /></div>;
    case "bool": return <label className="flex min-h-10 items-center gap-2.5 text-sm"><input id={id} type="checkbox" className="size-4.5 accent-teal-700" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{t(f.text || f.label)}</label>;
    case "select": return <select id={id} className={cls} value={value ?? ""} onChange={(e) => { onChange(e.target.value); f.onPick && setRow((r) => ({ ...r, ...f.onPick(e.target.value, r, ctx, all) })); }}>{!f.required && <option value="">{t("Not set")}</option>}{f.required && !value && <option value="">{t("Choose…")}</option>}{options.map((o) => <option key={val(o)} value={val(o)}>{name(o)}</option>)}</select>;
    case "multi": return <div className="flex flex-wrap gap-1.5">{options.map((o) => { const on = (value || []).includes(val(o)); return <button key={val(o)} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== val(o)) : [...(value || []), val(o)])} className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-teal-700 bg-teal-50 text-teal-900" : "border-stone-300 text-stone-600 hover:border-stone-400"}`}>{name(o)}</button>; })}</div>;
    case "tags": return <input id={id} className={cls} placeholder={t("Separate with commas")} value={Array.isArray(value) ? value.join(", ") : value || ""} onChange={(e) => onChange(e.target.value)} />;
    case "lib": return <LibrarySelect id={id} type={f.from} by={f.by} filter={f.filter} value={value} invalid={error} onChange={(v, doc) => { onChange(v); if (f.onPick) setRow((r) => ({ ...r, ...f.onPick(doc, r, ctx, all) })); }} />;
    case "pick": return <Picker id={id} source={f.source} params={f.params?.(row, ctx, all)} value={value} invalid={error} onChange={picked} />;
    case "picks": return <div className="space-y-2">{!!value?.length && <div className="flex flex-wrap gap-1.5">{value.map((d) => <span key={d._id || d} className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-sm">{d.code ? `${d.code} · ` : ""}{d.name || d}<button type="button" aria-label={t("Remove")} onClick={() => onChange(value.filter((x) => x !== d))}>×</button></span>)}</div>}<Picker id={id} source={f.source} value={null} onChange={(d) => d && !(value || []).some((x) => x._id === d._id) && onChange([...(value || []), d])} /></div>;
    default: return <input id={id} type={f.type === "phone" ? "tel" : f.type === "email" ? "email" : f.type === "password" ? "password" : "text"} autoComplete={f.type === "password" ? "new-password" : "off"} className={cls} value={value ?? ""} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
  }
}
const SPAN = { 1: "sm:col-span-1", 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "sm:col-span-6" };
function Lines({ f, value = [], onChange, errors, path, all }) {
  const ctx = useErp(), { t } = ctx, rows = value || [];
  const set = (i, next) => onChange(rows.map((r, k) => (k === i ? (typeof next === "function" ? next(r) : next) : r)));
  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={row._key || row._id || i} className="rounded-lg border border-stone-200 bg-stone-50/60 p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-stone-500">
            <span>{t(f.one || "Line")} {i + 1}{f.summary && <span className="ml-2 font-semibold text-stone-800">{f.summary(row, ctx, all)}</span>}</span>
            {!f.fixed && <button type="button" onClick={() => onChange(rows.filter((_, k) => k !== i))} aria-label={t("Remove line")} className="rounded p-1.5 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>}
          </div>
          <Fields fields={f.fields} row={row} all={all} setRow={(fn) => set(i, fn)} errors={errors} path={`${path}${f.key}.${i}.`} />
        </div>
      ))}
      {!f.fixed && <Button size="sm" variant="secondary" onClick={() => onChange([...rows, { _key: newKey(), ...(typeof f.blank === "function" ? f.blank(ctx, all) : f.blank) }])}><Plus className="size-4" />{t(f.add || "Add line")}</Button>}
    </div>
  );
}
export function Fields({ fields, row, all = row, setRow, errors, path = "" }) {
  const ctx = useErp(), { t } = ctx, base = useId();
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-6">
      {fields.filter((f) => visible(f, row, all, ctx)).map((f) => {
        const id = `${base}${f.key}`, error = errors[path + f.key], span = SPAN[f.span || (["textarea", "lines", "multi", "picks", "note", "files"].includes(f.type) ? 6 : 3)];
        if (f.type === "note") return <div key={f.key} className={`${span} text-sm text-stone-600`}>{f.render ? f.render(row, ctx, all) : t(f.label)}</div>;
        const change = (v) => setRow((r) => put(r, f.key, v));
        return (
          <div key={f.key} className={span} data-field={path + f.key}>
            {f.type !== "bool" && f.label && <label htmlFor={["multi", "lines", "files"].includes(f.type) ? undefined : id} className="mb-1.5 block text-[13px] font-medium text-stone-700">{t(f.label)}{f.unit && <span className="font-normal text-stone-400"> ({f.unit === "₹" ? "₹" : t(f.unit)})</span>}{f.required && <span className="text-red-700"> *</span>}</label>}
            {f.type === "lines" ? <Lines f={f} value={get(row, f.key)} onChange={change} errors={errors} path={path} all={all} /> : <Control f={f} id={id} value={get(row, f.key)} onChange={change} error={error} row={row} all={all} setRow={setRow} />}
            {error ? <p className="mt-1.5 text-xs text-red-700">{t(error)}</p> : f.hint && <p className="mt-1.5 text-xs text-stone-500">{t(f.hint)}</p>}
          </div>
        );
      })}
    </div>
  );
}

// fields + where to send them. `initial` is a saved record or default values.
// Save appears only after a change. A new form that is already complete (prefilled) can be saved as it is.
export default function Form({ fields, initial, url, method = "post", transform, onDone, onCancel, submit = "Save", extra, isNew = true, dirtyRef, padded = true, large, sender = send, canSave, short }) {
  const ctx = useErp(), { t } = ctx, [values, setValues] = useState(() => ({ ...initial })), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false), key = useRef(newKey()), form = useRef(null), [base, setBase] = useState(values);
  const setRow = (fn) => { setErrors({}); setValues(fn); };
  const list = useMemo(() => (typeof fields === "function" ? fields(ctx, { isNew }) : fields), [fields, ctx, isNew]);
  const changed = !same(values, base), flag = useUnsaved(changed, dirtyRef), editing = method === "patch" || method === "put";
  const showSave = canSave ?? (changed || (!editing && !Object.keys(check(list, base, ctx)).length));
  // `short` shows the needed boxes first (at least four); the rest open with a button. All are still sent.
  const [more, setMore] = useState(false);
  const basic = useMemo(() => {
    const keep = new Set(list.filter((f) => f.required));
    for (const f of list) { if (keep.size >= 4) break; if (!f.show && !f.virtual && f.type !== "note") keep.add(f); }
    return list.filter((f) => keep.has(f));
  }, [list]);
  const extras = short ? list.length - basic.length : 0, shown = extras >= 3 && !more ? basic : list;
  const showErrors = (e) => { if (Object.keys(e).some((k) => !shown.some((f) => k === f.key || k.startsWith(`${f.key}.`)))) setMore(true); setErrors(e); setTimeout(() => form.current?.querySelector("[aria-invalid=true], .control-error")?.focus(), 0); };
  const save = async (e) => {
    e.preventDefault(); e.stopPropagation();
    const found = check(list, values, ctx);
    if (Object.keys(found).length) { showErrors(found); return toast.error(t("Please check the marked fields")); }
    setBusy(true);
    try {
      let body = serialize(list, values, ctx, { before: isNew ? undefined : initial });
      if (transform) body = transform(body, values, ctx);
      const res = await sender(method, typeof url === "function" ? url(values) : url, body, { key: method === "post" ? key.current : undefined });
      if (!res) return setBusy(false);
      flag.current = false;
      setBase(values);
      if (res.message) toast.success(res.message);
      onDone?.(res.data, values);
    } catch (error) {
      showErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error));
      setBusy(false);
      return;
    }
    setBusy(false);
  };
  return (
    <form ref={form} onSubmit={save} noValidate className="flex min-h-full flex-col">
      <div className={`flex-1 ${padded ? "p-5" : ""}`}>
        <Fields fields={shown} row={values} setRow={setRow} errors={errors} />
        {extras >= 3 && <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-stone-300 text-sm font-medium text-teal-800 hover:border-teal-700 hover:bg-teal-50"><Plus aria-hidden className={`size-4 ${more ? "rotate-45" : ""}`} />{t(more ? "Show fewer boxes" : "Show more boxes")}{!more && ` (${extras})`}</button>}
        {extra && <div className="mt-5">{extra(values, ctx, setRow)}</div>}
      </div>
      <div className={`flex justify-end gap-2 ${padded ? "sticky bottom-0 border-t border-stone-200 bg-white px-5 py-3" : "mt-5"}`}>
        {onCancel && <Button variant="secondary" size={large ? "xl" : "md"} onClick={onCancel}>{t("Cancel")}</Button>}
        {showSave && <Button type="submit" size={large ? "xl" : "md"} loading={busy} className={large ? "flex-1" : ""}>{t(submit)}</Button>}
      </div>
    </form>
  );
}
export function FormDrawer({ title, subtitle, onClose, size, onDone, ...form }) {
  const dirty = useRef(false), { t } = useTranslation();
  const close = async () => { if (!dirty.current || (await confirm({ title: "Discard your changes?", text: "What you typed here will be lost.", action: "Discard" }))) { dirty.current = false; onClose(); } };
  return <Drawer title={t(title)} subtitle={subtitle} size={size} onClose={close}><Form {...form} dirtyRef={dirty} onCancel={close} onDone={(d, v) => { onClose(); onDone?.(d, v); }} /></Drawer>;
}
