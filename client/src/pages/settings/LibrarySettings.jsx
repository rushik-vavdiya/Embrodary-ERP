import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { Load } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { useApi } from "../../store/index.js";

const TYPES = { number: "number", money: "money", text: "text", select: "select", color: "color", boolean: "bool", library: "lib" };
const label = (f) => f.label;
const config = (type, def) => ({
  title: def.label, url: "/library", params: { type }, module: "library", archive: true, add: "Add", importType: `library:${type}`, size: "lg", timeline: false,
  defaults: { active: true },
  columns: [
    { key: "name", label: "Name", sort: true }, { key: "code", label: "Code" },
    ...def.fields.slice(0, 5).map((f) => ({ key: `attrs.${f.key}`, label: label(f), cost: f.type === "money", type: { money: "money", number: "number", boolean: "bool", select: "status" }[f.type], render: f.type === "color" ? (r) => <span className="inline-block size-5 rounded-full ring-1 ring-black/10" style={{ background: r.attrs?.[f.key] || "transparent" }} /> : undefined })),
  ],
  form: [
    { key: "name", label: "Name", required: true }, { key: "code", label: "Code" }, { key: "nameGu", label: "Name (Gujarati)" }, { key: "nameHi", label: "Name (Hindi)" },
    ...def.fields.map((f) => ({ key: `attrs.${f.key}`, label: f.label, type: TYPES[f.type], unit: f.type === "money" ? "₹" : f.unit, options: f.options, from: f.from, by: "name", span: 2 })),
    { key: "note", label: "Note", span: 6 }, { key: "active", label: "In use", text: "Show in lists", type: "bool" },
  ],
  transform: (body, values) => (values._id ? body : { ...body, type }),
});
export default function LibrarySettings() {
  const { t } = useErp(), [params, setParams] = useSearchParams(), types = useApi("/library/types"), type = params.get("type") || "thread";
  const def = types.data?.[type], page = useMemo(() => def && config(type, def), [type, def]);
  return (
    <Load q={types}>{(all) => (
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-2"><label htmlFor="list" className="text-sm text-stone-600">{t("List")}</label><select id="list" className="control w-64" value={type} onChange={(e) => setParams({ type: e.target.value }, { replace: true })}>{Object.entries(all).map(([key, d]) => <option key={key} value={key}>{t(d.label)}</option>)}</select></div>
        {page && <ResourcePage key={type} embedded config={page} />}
      </div>)}</Load>
  );
}
