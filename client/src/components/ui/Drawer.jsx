import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const WIDTH = { md: "max-w-lg", lg: "max-w-3xl", xl: "max-w-6xl" };

// Side panel for forms and details. Escape or the backdrop closes it; focus stays inside.
export default function Drawer({ title, subtitle, onClose, children, size = "md", actions }) {
  const { t } = useTranslation(), id = useId(), panel = useRef(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement, overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e) => {
      if (document.querySelector("[data-drawer]:last-of-type") !== panel.current?.parentElement || e.defaultPrevented) return;
      if (e.key === "Escape" && !document.querySelector("[aria-labelledby=confirm-title]")) close.current();
      if (e.key !== "Tab" || document.querySelector("[aria-labelledby=confirm-title]")) return;
      const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null), at = document.activeElement;
      if (!items.length) return;
      if (e.shiftKey && (at === items[0] || at === panel.current)) { e.preventDefault(); items.at(-1).focus(); }
      else if (!e.shiftKey && at === items.at(-1)) { e.preventDefault(); items[0].focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; before?.focus?.(); };
  }, []);
  return createPortal(
    <div data-drawer className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 animate-fade-in bg-stone-950/35" onClick={onClose} />
      <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={`relative flex h-full w-full ${WIDTH[size]} animate-slide-in flex-col bg-white shadow-2xl outline-none`}>
        <header className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4">
          <div className="min-w-0">
            <h2 id={id} className="truncate text-lg font-semibold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            <button type="button" onClick={onClose} aria-label={t("Close")} className="rounded-md p-2 text-stone-500 hover:bg-stone-100"><X className="size-5" /></button>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </section>
    </div>, document.body);
}
