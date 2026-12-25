// Unsaved changes: one place that knows whether anything on screen would be lost.
import { useEffect, useRef } from "react";

const open = new Set();
export const hasUnsaved = () => [...open].some((flag) => flag.current);

// Empty, unticked and missing count as the same, so putting a value back is "no change"
const clean = (v) => {
  if (Array.isArray(v)) return v.every((x) => typeof x === "string") ? v.join(", ") || undefined : v.map(clean);
  if (v && typeof v === "object") {
    const entries = Object.keys(v).sort().filter((k) => k !== "_key").map((k) => [k, clean(v[k])]).filter(([, x]) => x !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return v === "" || v === null || v === false || Number.isNaN(v) ? undefined : v;
};
export const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

// Register a form. Returns the flag; set flag.current = false after saving or discarding.
export function useUnsaved(dirty, outer) {
  const own = useRef(false), flag = outer || own;
  flag.current = dirty;
  useEffect(() => { open.add(flag); return () => { open.delete(flag); }; }, [flag]);
  return flag;
}
