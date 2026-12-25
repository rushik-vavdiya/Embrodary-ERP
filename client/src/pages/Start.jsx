// Home of the website view: a title card with group tabs, then every screen as a card with its add button
import { useState } from "react";
import { Link } from "react-router-dom";
import { LayoutGrid, Plus } from "lucide-react";
import { NAV } from "../config/nav.js";
import { useErp } from "../context/BusinessProvider.jsx";
import { ADD, canAdd } from "../site/actions.js";
import { TOPICS } from "../site/content.js";
import { useSite } from "../site/shared.jsx";

export default function Start() {
  const { can, business } = useErp(), { t, language, rich } = useSite(), [only, setOnly] = useState("");
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => TOPICS[i.to] && (!i.module || can(i.module, i.action))) })).filter((g) => g.items.length);
  const tab = (key, label) => <button key={key} type="button" aria-pressed={only === key} onClick={() => setOnly(key)} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium ${only === key ? "border-teal-700 text-teal-900" : "border-transparent text-stone-500 hover:text-stone-900"}`}>{t(label)}</button>;
  return (
    <div className="space-y-6">
      <header className="panel overflow-hidden">
        <div className="flex items-center gap-4 p-4 sm:p-6">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><LayoutGrid aria-hidden className="size-6" /></span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{t("What do you want to do?")}</h1>
            <p className="mt-1 truncate text-sm text-stone-600">{business?.name}</p>
          </div>
        </div>
        <div className="flex gap-1 overflow-x-auto border-t border-stone-200 px-2 sm:px-4">{tab("", "All")}{groups.map((g) => tab(g.label, g.label))}</div>
      </header>
      {groups.filter((g) => !only || g.label === only).map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-sm font-semibold text-stone-500">{t(g.label)}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {g.items.map((item) => (
              <div key={item.to} data-card={item.to} className="panel flex flex-col p-4 transition hover:border-teal-700">
                <Link to={item.to} className="flex flex-1 gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-50"><item.icon aria-hidden className="size-5 text-teal-700" /></span>
                  <span className="min-w-0"><span className="block font-semibold">{t(item.label)}</span><span className="mt-1 line-clamp-2 text-sm leading-relaxed text-stone-600">{rich(TOPICS[item.to][language].what)}</span></span>
                </Link>
                <div className="mt-4 flex gap-2">
                  {canAdd(can, item) && <Link to={ADD[item.to][1]} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3 text-center text-sm font-medium text-white hover:bg-teal-800"><Plus aria-hidden className="size-4 shrink-0" />{t(ADD[item.to][0])}</Link>}
                  <Link to={item.to} className={`inline-flex min-h-10 items-center justify-center rounded-md border border-stone-300 px-4 text-sm font-medium hover:border-teal-700 ${canAdd(can, item) ? "" : "flex-1"}`}>{t("Open")}</Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
