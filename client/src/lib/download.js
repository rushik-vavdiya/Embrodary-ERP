import { api } from "../api/client.js";

const nameFrom = (header = "") => { const m = header.match(/filename\*=UTF-8''([^;]+)/); return m ? decodeURIComponent(m[1]) : header.match(/filename="([^"]+)"/)?.[1] || "file"; };
// The server's error arrives as a blob too; turn it back into a normal error
const unwrap = async (error) => { if (error.response?.data instanceof Blob) { try { error.response.data = JSON.parse(await error.response.data.text()); } catch { /* not JSON */ } } throw error; };
const fetchBlob = (url, params, body) => api.request({ url, params, data: body, method: body ? "post" : "get", responseType: "blob" }).catch(unwrap);

export const saveBlob = (blob, name) => {
  const link = document.createElement("a"), url = URL.createObjectURL(blob);
  link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
export const download = async (url, params, body) => { const res = await fetchBlob(url, params, body); const name = nameFrom(res.headers["content-disposition"]); saveBlob(res.data, name); return name; };
// PDFs open in a new tab. The tab is opened first, inside the click, so it is not blocked.
export const openPdf = async (url, params) => {
  const tab = window.open("", "_blank");
  try {
    const res = await fetchBlob(url, params), link = URL.createObjectURL(res.data);
    if (tab) tab.location = link; else saveBlob(res.data, nameFrom(res.headers["content-disposition"]));
    setTimeout(() => URL.revokeObjectURL(link), 300000);
  } catch (error) { tab?.close(); throw error; }
};
export const blobUrl = async (url) => URL.createObjectURL((await fetchBlob(url)).data);
