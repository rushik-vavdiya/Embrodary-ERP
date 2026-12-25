// Website header. Wide screens: one row with a "Features" panel. Narrow screens: a menu button.
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, Menu, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Button from "../components/Button.jsx";
import { APP_NAME } from "../config/app.js";
import { NAV } from "../config/nav.js";
import { useAuth } from "../context/AuthContext.js";
import useAuthModal from "../hooks/useAuthModal.js";
import { LANGUAGE_NAMES } from "../lib/i18n.js";
import MegaMenu, { PageLink } from "../site/MegaMenu.jsx";
import { landing } from "../lib/view.js";
import { TOPICS, slug } from "../site/content.js";
import { useSite } from "../site/shared.jsx";

const GROUPS = NAV.map((g) => ({ ...g, items: g.items.filter((i) => TOPICS[i.to]) }));

const Mark = () => (
  <svg aria-hidden="true" viewBox="-12 -12 24 24" className="size-8 shrink-0 rounded-lg bg-teal-700 p-1 text-white">
    {Array.from({ length: 8 }, (_, i) => <line key={i} x1="0" y1="-4" x2="0" y2="-10" transform={`rotate(${i * 45})`} stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />)}
  </svg>
);

const feature = (path) => `/features/${slug(path)}`;

export default function SiteHeader() {
  const { user } = useAuth(), { openAuth } = useAuthModal(), { words } = useSite(), { t, i18n } = useTranslation(), { pathname, search } = useLocation();
  const [open, setOpen] = useState(false); // the small-screen menu
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "text-teal-800" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"}`;
  const language = <select aria-label={t("Language")} value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)} className="control h-10 w-auto py-0">{Object.entries(LANGUAGE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>;
  const account = user
    ? <Link to={landing(user.role)} className="inline-flex min-h-10 items-center justify-center rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">{words.dashboard}</Link>
    : <><Button variant="secondary" onClick={() => openAuth("login")}>{t("Log in")}</Button><Button onClick={() => openAuth("register")}>{t("Register your business")}</Button></>;
  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur" onClick={(e) => e.target.closest("a") && setOpen(false)}>
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-6 px-4 sm:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2.5 font-semibold"><Mark /><span className="truncate">{APP_NAME}</span></Link>
        <nav aria-label={t("Main menu")} className="hidden items-center gap-1 lg:flex">
          <NavLink to="/" end className={link}>{words.home}</NavLink>
          <MegaMenu label={words.features} groups={GROUPS} to={feature} active={pathname.startsWith("/features")} footer={<Link to="/features" className="text-sm font-medium text-teal-800 hover:underline">{words.see}</Link>} />
          <NavLink to="/how-it-works" className={link}>{words.howNav}</NavLink>
        </nav>
        <div className="ml-auto hidden items-center gap-2 lg:flex">{language}{account}</div>
        <button type="button" aria-label={t(open ? "Close" : "Open the menu")} aria-expanded={open} onClick={() => setOpen(!open)} className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-lg border border-stone-200 lg:hidden">{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
      </div>

      {open && <div aria-hidden="true" className="fixed inset-x-0 top-16 bottom-0 h-screen animate-fade-in bg-stone-950/30 lg:hidden" onClick={() => setOpen(false)} />}

      {open && (
        <div data-panel className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-stone-200 bg-white px-4 py-4 shadow-xl sm:px-8 lg:hidden">
          <nav aria-label={t("Main menu")} className="grid gap-1">
            {[["/", words.home], ["/features", words.features], ["/how-it-works", words.howNav]].map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `rounded-lg px-3 py-3 font-medium ${isActive ? "bg-teal-50 text-teal-900" : "hover:bg-stone-50"}`}>{label}</NavLink>)}
          </nav>
          <div className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200">
            {GROUPS.map((g) => (
              <details key={g.label} name="header-menu" className="group px-3">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-medium">{t(g.label)}<ChevronDown aria-hidden className="size-4 text-stone-400 transition group-open:rotate-180" /></summary>
                <div className="grid gap-x-3 pb-3 sm:grid-cols-2">{g.items.map((i) => <PageLink key={i.to} item={i} to={feature} />)}</div>
              </details>
            ))}
          </div>
          <div className="mt-4 grid gap-2 sm:flex sm:justify-end">{language}{account}</div>
        </div>
      )}
    </header>
  );
}
