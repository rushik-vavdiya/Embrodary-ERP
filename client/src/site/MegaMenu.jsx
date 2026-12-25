// One header button that opens every page, grouped in columns. Used by both headers.
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

export const PageLink = ({ item, to }) => {
  const { t } = useTranslation(), Icon = item.icon;
  return <NavLink to={to(item.to)} className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm ${isActive ? "bg-teal-50 font-medium text-teal-900" : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"}`}><Icon aria-hidden className="size-4 shrink-0 text-teal-700" />{t(item.label)}</NavLink>;
};

export default function MegaMenu({ label, groups, to = (path) => path, active, className, footer }) {
  const { t } = useTranslation(), { pathname, search } = useLocation(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${active ? "text-teal-800" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"} ${className || ""}`}>{label}<ChevronDown aria-hidden className={`size-4 transition ${open ? "rotate-180" : ""}`} /></button>
      {open && (
        <>
          <div aria-hidden="true" className="fixed inset-x-0 top-16 bottom-0 h-screen animate-fade-in bg-stone-950/30" onClick={() => setOpen(false)} />
          <div data-panel onClick={(e) => e.target.closest("a") && setOpen(false)} className="absolute inset-x-0 top-full hidden max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-stone-200 bg-white text-left shadow-xl lg:block">
            <div className="mx-auto grid max-w-[1600px] grid-cols-5 gap-x-4 gap-y-6 px-8 py-6">
              {groups.map((g) => <div key={g.label}><p className="mb-1 px-2 text-xs font-semibold text-stone-400">{t(g.label)}</p>{g.items.map((i) => <PageLink key={i.to} item={i} to={to} />)}</div>)}
            </div>
            {footer && <div className="border-t border-stone-100 bg-stone-50 py-3 text-center">{footer}</div>}
          </div>
        </>
      )}
    </>
  );
}
