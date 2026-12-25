// Two ways to use the same screens: "website" (big buttons, no side menu) or "dashboard"
import { useSyncExternalStore } from "react";
import { homeForRole } from "../context/AuthContext.js";

const read = () => { try { return localStorage.getItem("view") === "dashboard" ? "dashboard" : "website"; } catch { return "website"; } };
let view = read();
const listeners = new Set();
export const setView = (next) => {
  view = next;
  try { localStorage.setItem("view", next); } catch { /* private mode */ }
  listeners.forEach((f) => f());
};
export const useView = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => view);
// Where a person lands after login. Operators and the platform admin keep their own screen.
export const landing = (role) => (view === "website" && !["operator", "super_admin"].includes(role) ? "/start" : homeForRole(role));
