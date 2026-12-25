import { Suspense, useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PageLoader } from "../components/Spinner.jsx";
import { NAV } from "../config/nav.js";
import { TOPICS, slug } from "../site/content.js";
import SiteHeader from "./SiteHeader.jsx";

// Header and footer of the public website
export default function SiteLayout() {
  const { t } = useTranslation(), { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />
      <main className="flex-1"><Suspense fallback={<PageLoader />}><Outlet /></Suspense></main>
      <footer className="border-t border-stone-200 bg-stone-50">
        <div className="mx-auto grid max-w-[1600px] grid-cols-2 gap-8 px-5 py-10 sm:grid-cols-3 sm:px-8 lg:grid-cols-5">
          {NAV.map((g) => (
            <div key={g.label}>
              <p className="mb-2 text-sm font-semibold">{t(g.label)}</p>
              <ul className="space-y-1.5">{g.items.filter((i) => TOPICS[i.to]).map((i) => <li key={i.to}><Link to={`/features/${slug(i.to)}`} className="text-sm text-stone-600 hover:text-teal-800">{t(i.label)}</Link></li>)}</ul>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
