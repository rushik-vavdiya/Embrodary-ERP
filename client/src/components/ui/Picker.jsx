import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronsUpDown, Loader2, X } from "lucide-react";
import { useApi } from "../../store/index.js";
import { useErp } from "../../context/BusinessProvider.jsx";

const nameSub = (sub) => ({ label: (d) => d.name, sub: sub || ((d) => d.code) });
// Where each kind of picker reads its choices
export const SOURCES = {
  party: { url: "/parties", ...nameSub((d) => [d.code, d.city].filter(Boolean).join(" · ")) },
  supplier: { url: "/parties", params: { kinds: "supplier" }, ...nameSub() },
  subcontractor: { url: "/parties", params: { kinds: "subcontractor,job_worker,contractor" }, ...nameSub() },
  transporter: { url: "/parties", params: { kinds: "transporter" }, ...nameSub() },
  employee: { url: "/hr/employees", ...nameSub((d) => [d.code, d.designation].filter(Boolean).join(" · ")) },
  machine: { url: "/machines", label: (d) => `${d.code} · ${d.name}`, sub: (d) => (d.heads ? `${d.heads} × ${d.needles}` : "") },
  order: { url: "/orders", label: (d) => d.number, sub: (d) => d.partyId?.name || "" },
  openOrder: { url: "/orders", params: { group: "pending" }, label: (d) => d.number, sub: (d) => [d.partyId?.name, d.items?.[0]?.description].filter(Boolean).join(" · ") },
  design: { url: "/designs", label: (d) => d.name, sub: (d, c) => [d.code, d.stats?.stitches && c.num(d.stats.stitches), c.code(d.status)].filter(Boolean).join(" · ") },
  item: { url: "/inventory/items", label: (d) => d.name, sub: (d, c) => [d.code, d.qty !== undefined && `${c.num(d.qty)} ${d.unit}`].filter(Boolean).join(" · ") },
  warehouse: { url: "/inventory/warehouses", ...nameSub(() => "") },
  account: { url: "/accounts", label: (d) => d.name, sub: (d, c) => (d.balance === undefined ? c.code(d.type) : c.money(d.balance)) },
  shift: { url: "/hr/shifts", label: (d) => d.name, sub: (d) => `${d.start}–${d.end}` },
  rateCard: { url: "/parties/rate-cards", label: (d) => d.name, sub: (d, c) => `${c.code(d.method)} ${c.money(d.rate)}` },
};

// Search box that picks a record. `value` is the record (or its id); onChange gets the record or null.
export default function Picker({ source, value, onChange, params, placeholder, disabled, invalid, id, clearable = true, label }) {
  const s = SOURCES[source], ctx = useErp(), { t } = useTranslation(), listId = useId();
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [typed, setTyped] = useState(""), [at, setAt] = useState(0), box = useRef(null), input = useRef(null);
  useEffect(() => { const timer = setTimeout(() => setQ(typed), 220); return () => clearTimeout(timer); }, [typed]);
  const loose = typeof value === "string" && value ? value : null;
  const one = useApi(loose ? `${s.url}/${loose}` : null);
  const list = useApi(open ? s.url : null, { ...s.params, ...params, q, limit: 25 });
  const rows = list.data?.items || (Array.isArray(list.data) ? list.data : []), doc = loose ? one.data : value;
  useEffect(() => { setAt(0); }, [q, open]);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  const text = doc?._id ? (s.label(doc) || doc.name || doc.number || "") : "";
  const pick = (d) => { onChange(d); setOpen(false); setTyped(""); };
  const onKey = (e) => {
    if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); if (open) setAt((i) => Math.min(rows.length - 1, i + 1)); else setOpen(true); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter" && open) { e.preventDefault(); if (rows[at]) pick(rows[at]); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div ref={box} className="relative">
      <input ref={input} id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-label={label} autoComplete="off" disabled={disabled} aria-invalid={!!invalid}
        className={`control pr-14 ${invalid ? "control-error" : ""}`} placeholder={text || placeholder || t("Search…")} value={open ? typed : text}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(e) => { setTyped(e.target.value); setOpen(true); }} onKeyDown={onKey} />
      <span className="absolute inset-y-0 right-0 flex items-center gap-0.5 pr-2 text-stone-400">
        {list.isFetching && open && <Loader2 className="size-4 animate-spin" />}
        {clearable && doc?._id && !disabled && <button type="button" tabIndex={-1} aria-label={t("Clear")} onClick={() => pick(null)} className="rounded p-1 hover:text-stone-700"><X className="size-3.5" /></button>}
        <ChevronsUpDown className="pointer-events-none size-4" />
      </span>
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full min-w-56 overflow-y-auto rounded-md border border-stone-200 bg-white py-1 shadow-lg">
          {list.error ? <li className="px-3 py-2 text-sm text-red-700">{list.error.message}</li> : !rows.length && !list.isFetching ? <li className="px-3 py-2 text-sm text-stone-500">{t("No matches")}</li> : rows.map((d, i) => (
            <li key={d._id} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(d); }} className={`cursor-pointer px-3 py-2 ${i === at ? "bg-teal-50" : ""}`}>
              <span className="block truncate text-sm">{s.label(d)}</span>
              {s.sub(d, ctx) && <span className="block truncate text-xs text-stone-500">{s.sub(d, ctx)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
