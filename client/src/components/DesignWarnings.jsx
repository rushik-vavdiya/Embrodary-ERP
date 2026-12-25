import { AlertTriangle } from "lucide-react";
import { useErp } from "../context/BusinessProvider.jsx";

const TEXT = {
  OUT_OF_FRAME: "{{count}} stitches are outside the frame. Export is blocked until they are inside.", TOO_DENSE: "Stitching is very dense in some places. Thread may break.",
  TOO_SHORT: "{{count}} stitches are very short", TOO_LONG: "{{count}} stitches are longer than allowed", RESIZED_IMPORT: "An imported file was resized. Its stitch density changed.",
};
export default function DesignWarnings({ warnings }) {
  const { t, num } = useErp();
  if (!warnings?.length) return null;
  return <ul className="space-y-1.5">{warnings.map((w) => <li key={w.code} className={`flex gap-2 rounded-md border px-3 py-2 text-sm ${w.level === "error" || w.code === "OUT_OF_FRAME" ? "border-red-300 bg-red-50 text-red-800" : "border-amber-300 bg-amber-50 text-amber-900"}`}><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{t(TEXT[w.code] || w.code, { count: num(w.count) })}</li>)}</ul>;
}
