// Small pieces used by every website page
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { NAV } from "../config/nav.js";
import { FLOW, TEXT, TOPICS, slug } from "./content.js";

export const SCREENS = NAV.flatMap((g) => g.items).filter((i) => TOPICS[i.to]);
export const screenOf = (path) => SCREENS.find((s) => s.to === path);

// Website words are in English and Gujarati; {Button name} follows the chosen language
export function useSite() {
  const { t, i18n } = useTranslation(), language = i18n.language === "gu" ? "gu" : "en";
  const rich = (text) => text.split(/\{([^}]+)\}/).map((part, i) => (i % 2 ? <b key={i} className="font-semibold text-stone-900">{t(part)}</b> : part));
  return { t, language, words: TEXT[language], rich };
}

export const Section = ({ title, text, tone, children }) => (
  <section className={tone ? "bg-stone-50" : ""}>
    <div className="mx-auto max-w-[1600px] px-5 py-10 sm:px-8 sm:py-16">
      {title && <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>}
      {text && <p className="mt-2 max-w-2xl text-stone-600">{text}</p>}
      <div className="mt-8">{children}</div>
    </div>
  </section>
);

export function Flow() {
  const { t } = useSite();
  return (
    <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
      {FLOW.map((path, i) => <li key={path}><Link to={`/features/${slug(path)}`} className="flex h-full items-center gap-3 rounded-xl border border-stone-200 bg-white p-3 text-sm font-medium hover:border-teal-700"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-700 font-semibold text-white">{i + 1}</span>{t(screenOf(path).label)}</Link></li>)}
    </ol>
  );
}

export function Cards({ items }) {
  const { t, language, rich } = useSite();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={`/features/${slug(to)}`} className="flex gap-4 rounded-xl border border-stone-200 bg-white p-4 transition hover:border-teal-700 hover:shadow-md sm:block sm:p-5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-teal-50"><Icon aria-hidden className="size-5 text-teal-700" /></span>
          <span className="min-w-0 sm:mt-4 sm:block">
            <span className="block font-semibold">{t(label)}</span>
            <span className="mt-1 block text-sm leading-relaxed text-stone-600">{rich(TOPICS[to][language].what)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export const Steps = ({ steps }) => {
  const { rich } = useSite();
  return <ol className="space-y-3">{steps.map((text, i) => <li key={i} className="flex gap-3 rounded-lg border border-stone-200 bg-white p-4"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm font-semibold text-white">{i + 1}</span><span className="leading-relaxed text-stone-600">{rich(text)}</span></li>)}</ol>;
};
