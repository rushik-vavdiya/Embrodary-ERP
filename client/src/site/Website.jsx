// Website pages: all features, one feature, and how the system works
import { Link } from "react-router-dom";
import { NAV } from "../config/nav.js";
import { FLOW, GROUPS, TOPICS, slug } from "./content.js";
import { Cards, Flow, Section, Steps, screenOf, useSite } from "./shared.jsx";

export function Features() {
  const { t, language, words } = useSite();
  return (
    <div lang={language}>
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
    </div>
  );
}

export function HowItWorks() {
  const { t, language, words, rich } = useSite();
  return (
    <div lang={language}>
      <Section title={words.howTitle} text={words.howText}><Flow /><p className="mt-5 text-sm text-stone-600">{rich(words.support)}</p></Section>
      <div className="mx-auto max-w-[1600px] space-y-10 px-5 pb-16">
        {FLOW.map((path, i) => (
          <section key={path}>
            <h2 className="mb-1 text-xl font-semibold"><span className="mr-2 text-teal-700">{i + 1}.</span><Link to={`/features/${slug(path)}`} className="hover:underline">{t(screenOf(path).label)}</Link></h2>
            <p className="mb-3 text-stone-600">{rich(TOPICS[path][language].what)}</p>
            <Steps steps={TOPICS[path][language].steps} />
          </section>
        ))}
      </div>
    </div>
  );
}
