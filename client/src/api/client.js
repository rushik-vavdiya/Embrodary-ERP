import axios from "axios";
import { lang } from "../lib/i18n.js";

// The access token lives only in memory (not localStorage), so page scripts
// cannot steal it from storage. The refresh token is an httpOnly cookie.
let accessToken = null;
let refreshTimer = null;
let refreshPromise = null;
let onSessionEnd = () => {};
let onUserChange = () => {};

export const api = axios.create({ baseURL: "/api/v1", withCredentials: true });

// AuthProvider registers what to do when the session ends or the user changes
export const setAuthHandlers = ({ sessionEnd, userChange }) => {
  onSessionEnd = sessionEnd;
  onUserChange = userChange;
};

// Reads "exp" from the JWT so we can refresh one minute before it expires
const secondsLeft = (token) => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp - Date.now() / 1000;
  } catch {
    return 0;
  }
};

export const getAccessToken = () => accessToken;
export const setAccessToken = (token) => {
  accessToken = token;
  clearTimeout(refreshTimer);
  if (token) {
    const wait = Math.max(5, secondsLeft(token) - 60) * 1000;
    refreshTimer = setTimeout(() => refreshSession().catch(() => {}), wait);
  }
};

// Gets a new access token using the refresh cookie.
// - One request at a time in this tab (refreshPromise)
// - One request at a time across tabs (navigator.locks), so two tabs never
//   use the same refresh token at once
export const refreshSession = () => {
  if (!refreshPromise) {
    const run = async () => {
      const { data } = await axios.post("/api/v1/auth/refresh", null, { withCredentials: true, headers: { "Accept-Language": lang() } });
      setAccessToken(data.data.accessToken);
      onUserChange(data.data.user);
      return data.data;
    };
    const locked = navigator.locks
      ? () => navigator.locks.request("auth-refresh", run)
      : run;

    refreshPromise = locked()
      .catch((error) => {
        setAccessToken(null);
        onSessionEnd();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

// Add "Authorization: Bearer <token>" to every request
api.interceptors.request.use((config) => {
  config.headers["Accept-Language"] = lang(); // server messages come back in this language
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// If the token expired, refresh once and repeat the request
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const expired = error.response?.status === 401 && error.response.data?.code === "TOKEN_EXPIRED";

    if (expired && !original._retried) {
      original._retried = true;
      await refreshSession();
      return api(original);
    }
    throw error;
  }
);
