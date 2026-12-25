// Website view: one bar under the header with the way back, the pages of the same group and the help button
import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowLeft, CircleHelp } from "lucide-react";
import { useTranslation } from "react-i18next";
import Drawer from "../components/ui/Drawer.jsx";
import { TOPICS } from "../site/content.js";
import { GuideBody } from "../site/Guide.jsx";
import { useSite } from "../site/shared.jsx";

export default function PageGuide({ groups }) {
  const { pathname } = useLocation(), { t } = useTranslation(), { words } = useSite(), [help, setHelp] = useState(null);
  const path = `/${pathname.split("/")[1]}`, group = groups.find((g) => g.items.some((i) => i.to === path));
  if (path === "/start") return null;
  return (
    <div className="no-print border-t border-stone-100">
      <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link to="/start" aria-label={t("All pages")} title={t("All pages")} className="-ml-2 shrink-0 rounded-md p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"><ArrowLeft aria-hidden className="size-4" /></Link>
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {group?.items.filter((i) => TOPICS[i.to]).map((i) => <NavLink key={i.to} to={i.to} className={({ isActive }) => `shrink-0 border-b-2 px-3 py-3 text-sm font-medium ${isActive ? "border-teal-700 text-teal-900" : "border-transparent text-stone-500 hover:text-stone-900"}`}>{t(i.label)}</NavLink>)}
        </nav>
        {TOPICS[path] && <button type="button" onClick={() => setHelp(pathname)} className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-teal-800 hover:bg-teal-50"><CircleHelp aria-hidden className="size-4" /><span className="max-sm:sr-only">{words.stepsTitle}</span></button>}
      </div>
      {help === pathname && <Drawer title={words.stepsTitle} onClose={() => setHelp(null)}><div className="px-5 pb-5"><GuideBody path={path} /></div></Drawer>}
    </div>
  );
}
