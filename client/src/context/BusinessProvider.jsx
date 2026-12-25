import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import { dayKey, formatDate, formatMoney, formatNumber } from "../../../shared/format.js";
import { api, getAccessToken, refreshSession } from "../api/client.js";
import { code } from "../lib/i18n.js";
import { clearData, refreshData, useApi } from "../store/index.js";
import { ROLES } from "../config/roles.js";
import { useAuth } from "./AuthContext.js";

const Context = createContext(null);
// const { can, money, date, business, settings } = useErp();
export const useErp = () => useContext(Context);

export default function BusinessProvider({ children }) {
  const { user } = useAuth(), { t, i18n } = useTranslation(), language = i18n.language;
  const active = !!user?.businessId && !user.mustChangePassword, id = user?.id;
  const { data: profile, isLoading, error, refetch } = useApi("/business/profile", undefined, { skip: !active });

  // Another person's records must not stay in memory after a new login
  const last = useRef(id);
  useEffect(() => { if (last.current && last.current !== id) clearData(); last.current = id; }, [id]);
  // Server texts (alerts, reports) are fetched again in the new language
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else refreshData(); }, [language]);
  useLive(active ? id : null);

  const formats = useCallback(() => {
    const b = profile?.business || {}, timeZone = b.timeZone || "Asia/Kolkata", currency = b.currency || "INR";
    return {
      money: (v, decimals) => (v === undefined || v === null ? "" : formatMoney(v, { currency, decimals })), num: (v, digits) => (v === undefined || v === null ? "" : formatNumber(v, digits)),
      // A plain calendar day has no time zone; a timestamp is shown in the business's zone
      date: (v, time) => formatDate(v, { lang: language, timeZone: /^\d{4}-\d{2}-\d{2}$/.test(v) ? "UTC" : timeZone, time }), today: dayKey(new Date(), timeZone), timeZone,
    };
  }, [profile, language]);
  const value = useMemo(() => {
    const permissions = profile?.permissions || {}, can = (module, action = "view") => !!permissions[module]?.includes(action);
    return { ...formats(), t, code, language, user, business: profile?.business, settings: profile?.settings, branches: profile?.branches || [], can, isOwner: user?.role === ROLES.OWNER, seesMoney: ["costing", "invoices", "quotations"].some((m) => can(m)), loading: active && isLoading, error, refetch };
  }, [formats, profile, t, language, user, active, isLoading, error, refetch]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

// Live updates: someone else's change refreshes this screen; alerts pop up at once
function useLive(userId) {
  const { t } = useTranslation(), tr = useRef(t);
  tr.current = t;
  useEffect(() => {
    if (!userId || import.meta.env.MODE === "test") return;
    const socket = io({ path: "/api/socket", auth: (cb) => cb({ token: getAccessToken() }), reconnectionDelayMax: 15000 });
    let timer, connected = false;
    const soon = () => { clearTimeout(timer); timer = setTimeout(refreshData, 350); };
    socket.on("connect", () => { if (connected) soon(); connected = true; });
    socket.on("changed", ({ topic }) => { if (topic === "session") refreshSession().catch(() => {}); soon(); });
    socket.on("notification", async ({ severity }) => {
      soon();
      const { data } = await api.get("/notifications", { params: { limit: 1, unread: true } }).catch(() => ({ data: {} }));
      const n = data.data?.items?.[0];
      if (n) (severity === "error" ? toast.error : toast)(n.message, { id: n._id, duration: 6000 });
    });
    // The server ends a connection when its token expires; come back with the new one
    socket.on("disconnect", (reason) => { if (reason === "io server disconnect") setTimeout(() => refreshSession().then(() => socket.connect()).catch(() => {}), 1500); });
    return () => { clearTimeout(timer); socket.close(); };
  }, [userId]);
}
