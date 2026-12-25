import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { t } from "../lib/i18n.js";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

// Accessible popup: Escape / backdrop click closes, focus stays inside, page does not scroll.
export default function Modal({ open, onClose, labelledBy, children, width = "max-w-[420px]" }) {
  const panelRef = useRef(null);
  // Latest onClose without re-running the effect (that would move focus while typing)
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    document.body.style.overflow = "hidden";

    // Focus the first empty input (or the first button) inside the popup
    const panel = panelRef.current;
    const inputs = [...(panel?.querySelectorAll("input:not([type=hidden]):not([type=file]):not([type=checkbox])") || [])];
    const first = inputs.find((el) => !el.value) || inputs[0] || panel?.querySelector(FOCUSABLE);
    first?.focus();

    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); onCloseRef.current(); }
      if (e.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstItem) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && document.activeElement === lastItem) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
    // labelledBy changes when the popup shows a different form: focus its first field
  }, [open, labelledBy]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 animate-fade-in bg-stone-950/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex min-h-full items-end justify-center p-0 sm:items-center sm:p-6">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          className={`relative w-full ${width} animate-pop-in rounded-t-2xl bg-white px-6 pt-7 pb-6 shadow-[0_24px_60px_-20px_rgba(28,25,23,0.35)]
            ring-1 ring-stone-900/5 sm:rounded-xl sm:px-8 sm:pt-9 sm:pb-8`}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 rounded-md p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label={t("Close")}
          >
            <X className="size-4.5" />
          </button>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
