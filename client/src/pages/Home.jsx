import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Button from "../components/Button.jsx";
import { NAV } from "../config/nav.js";
import { useAuth } from "../context/AuthContext.js";
import useAuthModal from "../hooks/useAuthModal.js";
import { landing } from "../lib/view.js";
import { GROUPS, TOPICS } from "../site/content.js";
import { Cards, Flow, Section, useSite } from "../site/shared.jsx";

// A run of satin stitches along a curve: the one picture on this page
const petals = Array.from({ length: 12 }, (_, i) => i * 30);
const Motif = () => (
  <svg viewBox="-110 -110 220 220" className="w-full max-w-md" aria-hidden="true">
    {petals.map((a) => <g key={a} transform={`rotate(${a})`}>{Array.from({ length: 26 }, (_, i) => { const y = -28 - i * 2.6, w = 13 * Math.sin((Math.PI * (i + 0.6)) / 26.6); return <line key={i} x1={-w} y1={y + 2} x2={w} y2={y - 2} stroke={a % 60 ? "#0f766e" : "#c2410c"} strokeWidth="1.7" strokeLinecap="round" />; })}</g>)}
    {Array.from({ length: 40 }, (_, i) => <line key={i} x1={Math.cos((i * Math.PI) / 20) * 11} y1={Math.sin((i * Math.PI) / 20) * 11} x2={Math.cos((i * Math.PI) / 20) * 21} y2={Math.sin((i * Math.PI) / 20) * 21} stroke="#ca8a04" strokeWidth="1.8" strokeLinecap="round" />)}
  </svg>
);
// The front page of the website. Logged-in people can read it too.
export default function Home() {
  const { user } = useAuth(), { openAuth } = useAuthModal(), { t, language, words, rich } = useSite();
  const start = user
    ? <Link to={landing(user.role)} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800">{words.dashboard}<ArrowRight className="size-4" /></Link>
    : <><Button size="lg" onClick={() => openAuth("register")}>{t("Register your business")}</Button><Button size="lg" variant="secondary" onClick={() => openAuth("login")}>{t("Log in")}</Button></>;
  return (
    <div lang={language}>
      <div className="mx-auto grid max-w-[1600px] items-center gap-8 px-4 py-8 text-center sm:px-8 sm:py-16 md:grid-cols-[1.2fr_1fr] md:text-left lg:py-20">
        <div>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl">{words.heroTitle}</h1>
          <p className="mx-auto mt-4 max-w-lg leading-relaxed text-stone-600 md:mx-0">{words.heroText}</p>
          <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center md:justify-start">{start}<Link to="/features" className="px-2 text-sm font-medium text-teal-800 hover:underline">{words.see}</Link></div>
        </div>
        <div className="flex justify-center max-md:order-first"><div className="w-40 sm:w-56 md:w-full md:max-w-md"><Motif /></div></div>
      </div>
      <Section tone title={words.flow} text={words.flowText}><Flow /><p className="mt-5 text-sm text-stone-600">{rich(words.support)}</p></Section>
      <Section title={words.manage} text={words.manageText}>
        <div className="space-y-12">
          {NAV.map((g) => (
            <div key={g.label}>
              <h3 className="text-lg font-semibold">{t(g.label)}</h3>
              <p className="mt-1 mb-4 text-sm text-stone-600">{GROUPS[g.label][language === "gu" ? 1 : 0]}</p>
              <Cards items={g.items.filter((i) => TOPICS[i.to])} />
            </div>
          ))}
        </div>
      </Section>
      <Section tone title={words.who}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{words.roles.map(([role, text]) => <div key={role} className="rounded-xl border border-stone-200 bg-white p-5"><p className="font-semibold">{role}</p><p className="mt-1.5 text-sm leading-relaxed text-stone-600">{text}</p></div>)}</div>
      </Section>
      <Section title={words.faq}>
        <div className="max-w-[1600px] divide-y divide-stone-200 rounded-xl border border-stone-200">{words.questions.map(([q, a]) => <details key={q} className="px-5 py-4"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-sm text-stone-600">{a}</p></details>)}</div>
      </Section>
      {!user && (
        <div className="bg-teal-900 px-5 py-14 text-center text-white">
          <h2 className="text-2xl font-semibold">{words.ready}</h2>
          <p className="mx-auto mt-2 max-w-md text-teal-100">{words.readyText}</p>
          <Button size="lg" variant="secondary" className="mt-6" onClick={() => openAuth("register")}>{t("Register your business")}</Button>
        </div>
      )}
    </div>
  );
}
