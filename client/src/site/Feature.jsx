// The page of one screen: a title card, then the add form, with the steps in a sticky panel on the right
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CircleCheck, Plus } from "lucide-react";
import Button from "../components/Button.jsx";
import { PageLoader } from "../components/Spinner.jsx";
import Form from "../components/ui/Form.jsx";
import { NAV } from "../config/nav.js";
import { useAuth } from "../context/AuthContext.js";
import { useErp } from "../context/BusinessProvider.jsx";
import useAuthModal from "../hooks/useAuthModal.js";
import { setView } from "../lib/view.js";
import { ADD } from "./actions.js";
import { TOPICS, slug } from "./content.js";
import { FORMS, LINKS } from "./forms.js";
import { SCREENS, screenOf, useSite } from "./shared.jsx";
import Guide, { WITH_GUIDE } from "./Guide.jsx";

const big = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium";
const solid = `${big} bg-teal-700 text-white hover:bg-teal-800`, line = `${big} border border-stone-300 bg-white hover:border-teal-700`;

// Goes to a screen of the app; a visitor logs in first and then lands there
function Go({ to, className, children }) {
  const { user } = useAuth(), { openAuth } = useAuthModal();
  if (user) return <Link to={to} onClick={() => setView("website")} className={className}>{children}</Link>;
  return <button onClick={() => { setView("website"); openAuth("login", { from: to }); }} className={className}>{children}</button>;
}

function AddForm({ screen, config }) {
  const ctx = useErp(), { user } = useAuth(), { openAuth } = useAuthModal(), { t, words } = useSite(), [round, setRound] = useState(0);
  if (!user) {
    const fields = Array.isArray(config.form) ? config.form.filter((f) => f.label && !f.show && !f.virtual && f.type !== "note").slice(0, 8) : [];
    return (
      <>
        {fields.length > 0 && <ul className="mb-5 flex flex-wrap gap-2">{fields.map((f) => <li key={f.key} className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-700">{t(f.label)}{f.required && <span className="text-red-700"> *</span>}</li>)}</ul>}
        <div className="rounded-lg bg-teal-50 p-5 text-center">
          <p className="text-sm text-teal-900">{words.loginText}</p>
          <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row"><Button size="lg" onClick={() => openAuth("login")}>{t("Log in")}</Button><Button size="lg" variant="secondary" onClick={() => openAuth("register")}>{t("Register your business")}</Button></div>
        </div>
      </>
    );
  }
  if (!ctx.business || !ctx.settings) return <PageLoader />;
  if (config.module && !ctx.can(config.module, "create")) return <p>{words.noPerm}</p>;
  const initial = { ...(typeof config.defaults === "function" ? config.defaults(ctx) : config.defaults) };
  return (
    <>
      {round > 0 && <p role="status" className="mb-5 flex items-center gap-2 rounded-lg bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"><CircleCheck className="size-5 shrink-0" />{words.saved}<Link to={screen.to} onClick={() => setView("website")} className="ml-auto underline">{words.seeList}</Link></p>}
      <Form key={`${screen.to}${round}`} short padded={false} fields={config.form} initial={initial} url={config.url} transform={config.transform} extra={config.formExtra} submit="Save" onDone={() => setRound((n) => n + 1)} />
    </>
  );
}

export default function Feature() {
  const { topic } = useParams(), { t, language, words, rich } = useSite();
  const screen = SCREENS.find((s) => slug(s.to) === topic);
  if (!screen) return <div className="mx-auto max-w-2xl space-y-3 px-5 py-16"><Link to="/features" className="link">{words.all}</Link><p>{words.none}</p></div>;
  const { what } = TOPICS[screen.to][language], config = FORMS[screen.to], add = ADD[screen.to], Icon = screen.icon;
  const tabs = NAV.find((g) => g.items.includes(screen)).items.filter((i) => TOPICS[i.to]);
  const [before, after] = LINKS[screen.to] || [[], []];
  const links = [[words.first, before], [words.then, after]].filter(([, list]) => list.length);
  return (
    <div lang={language} className="min-h-full bg-stone-50">
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-8 sm:py-8">
        <Link to="/features" className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-teal-800 hover:underline"><ArrowLeft aria-hidden className="size-4" />{words.all}</Link>
        <header className="panel mb-5 overflow-hidden">
          <div className="flex flex-wrap items-center gap-4 p-4 sm:p-6">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Icon aria-hidden className="size-6" /></span>
            <div className="min-w-0 flex-1 basis-60">
              <h1 className="text-2xl font-semibold tracking-tight">{t(screen.label)}</h1>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">{rich(what)}</p>
            </div>
            <Go to={screen.to} className={`${line} max-sm:w-full`}>{config ? words.seeList : t("Open")}</Go>
          </div>
          {tabs.length > 1 && <nav className="flex gap-1 overflow-x-auto border-t border-stone-200 px-2 sm:px-4">{tabs.map((i) => <Link key={i.to} to={`/features/${slug(i.to)}`} aria-current={i === screen ? "page" : undefined} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-medium ${i === screen ? "border-teal-700 text-teal-900" : "border-transparent text-stone-500 hover:text-stone-900"}`}>{t(i.label)}</Link>)}</nav>}
        </header>

        <div className={WITH_GUIDE}>
          <Guide path={screen.to} top="top-20">
            {links.map(([title, list]) => (
              <div key={title} className="mt-4 border-t border-stone-200 pt-4">
                <h3 className="mb-2 text-xs font-semibold text-stone-500">{title}</h3>
                <div className="flex flex-wrap gap-2">{list.map((path) => { const s = screenOf(path); return <Link key={path} to={`/features/${slug(path)}`} className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 px-3 py-1.5 text-sm hover:border-teal-700"><s.icon aria-hidden className="size-4 text-teal-700" />{t(s.label)}</Link>; })}</div>
              </div>
            ))}
          </Guide>
          <section className="panel min-w-0 self-start p-4 sm:p-6">
            {config ? (
              <>
                <h2 className="text-lg font-semibold">{t(add[0])}</h2>
                <p className="mt-1 mb-5 text-sm text-stone-500">{words.must}</p>
                <AddForm key={screen.to} screen={screen} config={config} />
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">{t(add ? add[0] : screen.label)}</h2>
                <p className="mt-1 text-sm text-stone-500">{add ? words.openFull : rich(what)}</p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  {add && <Go to={add[1]} className={solid}><Plus aria-hidden className="size-4" />{t(add[0])}</Go>}
                  <Go to={screen.to} className={add ? line : solid}>{t("Open")}</Go>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
