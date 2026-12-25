import { configureStore } from "@reduxjs/toolkit";
import { createApi } from "@reduxjs/toolkit/query/react";
import { api } from "../api/client.js";
import { getErrorCode, getErrorMessage, getFieldErrors } from "../utils/errors.js";

// Server data lives in RTK Query, read through the same axios client as login.
// Records in this app are linked (an entry changes stock, orders and money), so any
// change refreshes every open list instead of guessing which ones were touched.
const baseQuery = async ({ url, params }) => {
  try {
    const res = await api.get(url, { params });
    return { data: res.data.data ?? null };
  } catch (error) {
    return { error: { status: error.response?.status || 0, message: getErrorMessage(error), code: getErrorCode(error), fields: getFieldErrors(error) } };
  }
};
export const erp = createApi({
  reducerPath: "erp", baseQuery, tagTypes: ["Data"], keepUnusedDataFor: 60, refetchOnReconnect: true,
  endpoints: (build) => ({ get: build.query({ query: (arg) => arg, providesTags: ["Data"] }) }),
});
export const store = configureStore({ reducer: { [erp.reducerPath]: erp.reducer }, middleware: (m) => m().concat(erp.middleware) });
export const refreshData = () => store.dispatch(erp.util.invalidateTags(["Data"]));
export const clearData = () => store.dispatch(erp.util.resetApiState());

// const { data, isLoading, error } = useApi("/orders", { stage: "production" })
export const useApi = (url, params, options = {}) => erp.useGetQuery({ url, params: clean(params) }, { skip: !url || options.skip, refetchOnMountOrArgChange: true, ...options });
const clean = (p) => (p ? Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== "")) : undefined);

export const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
// Every change goes through here. `key` makes a double click harmless.
export const send = async (method, url, body, { key, refresh = true } = {}) => {
  const res = await api.request({ method, url, data: body, headers: key ? { "Idempotency-Key": key } : {} });
  if (refresh) refreshData();
  return { data: res.data?.data, message: res.data?.message };
};
export const postFile = (url, file, fields = {}, options) => {
  const body = new FormData();
  Object.entries(fields).forEach(([k, v]) => body.append(k, v));
  body.append("file", file);
  return send("post", url, body, options);
};
