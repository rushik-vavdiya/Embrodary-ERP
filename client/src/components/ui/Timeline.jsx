import { useState } from "react";
import { useErp } from "../../context/BusinessProvider.jsx";
import { useApi } from "../../store/index.js";
import { humanise } from "../../../../shared/i18n/index.js";
import { Load } from "./index.jsx";

const show = (v) => (v === null || v === undefined || v === "" ? "–" : typeof v === "object" ? JSON.stringify(v).slice(0, 160) : String(v));
export function Changes({ before, after }) {
  const { t } = useErp(), keys = [...new Set([...Object.keys(before || {}), ...Object.keys(after || {})])].filter((k) => !["_id", "id"].includes(k)).slice(0, 30);
  return <table className="mt-2 w-full table-fixed text-xs"><tbody>{keys.map((k) => <tr key={k} className="border-t border-stone-100 align-top"><td className="w-1/4 py-1 pr-2 break-words text-stone-500">{t(humanise(k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()))}</td><td className="py-1 pr-2 break-words text-stone-500">{show(before?.[k])}</td><td className="py-1 break-words">{show(after?.[k])}</td></tr>)}</tbody></table>;
}
// Who did what to one record, newest first
export default function Timeline({ id }) {
  const { t, code, date } = useErp(), q = useApi(`/system/timeline/${id}`), [open, setOpen] = useState(null);
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{t("Activity")}</h3>
      <Load q={q} rows={3} empty={{ title: "No activity yet" }}>{(data) => (
        <ol className="space-y-3 border-l border-stone-200 pl-4">{data.items.map((a) => (
          <li key={a._id} className="relative text-sm before:absolute before:top-1.5 before:-left-[21px] before:size-2 before:rounded-full before:bg-stone-300">
            <button className="text-left" onClick={() => setOpen(open === a._id ? null : a._id)} aria-expanded={open === a._id}><b className="font-medium">{a.userName || t("System")}</b> · {code(a.action)}<span className="block text-xs text-stone-500">{date(a.createdAt, true)}</span></button>
            {open === a._id && (a.before || a.after) && <Changes before={a.before} after={a.after} />}
          </li>))}</ol>)}</Load>
    </section>
  );
}
