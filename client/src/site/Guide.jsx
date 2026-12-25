// "How it works": the steps first, then one closed line per question (why, who, when…).
// A side panel on the website pages; the app shows the same body in a drawer.
import { ChevronDown } from "lucide-react";
import { useSite } from "./shared.jsx";
import { TOPICS } from "./content.js";
import { DETAILS } from "./details.js";
import { whoWhere } from "./who.js";

export function GuideBody({ path }) {
  const { t, language, words, rich } = useSite(), topic = TOPICS[path]?.[language], more = DETAILS[path]?.[language];
  if (!topic) return null;
  const who = whoWhere(path), names = (list) => list.map((n) => t(n)).join(", ");
  const rows = more && who ? [
    [words.benefit, more.benefit],
    [words.who, [who.work.length && `${words[who.action === "edit" ? "changes" : "adds"]}: ${names(who.work)}.`, who.see.length && `${words[who.work.length ? "sees" : "seeOnly"]}: ${names(who.see)}.`, words.byDefault].filter(Boolean).join(" ")],
    [words.when, more.when],
    [words.where, who.menu.map((n) => t(n)).join(" → ")],
    [words.give, more.give],
    [words.get, more.get],
    [words.goes, more.goes],
  ] : [];
  return (
    <div lang={language}>
      <p className="mt-3 text-sm leading-relaxed text-stone-600">{rich(topic.what)}</p>
      <ol className="mt-4 space-y-3">
        {topic.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm leading-relaxed text-stone-700"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">{i + 1}</span><span>{rich(s)}</span></li>)}
      </ol>
      {rows.length > 0 && (
        <div className="mt-4 divide-y divide-stone-100 border-t border-stone-200">
          {rows.map(([title, text]) => (
            <details key={title} className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium">{title}<ChevronDown aria-hidden className="size-4 shrink-0 text-stone-400 transition group-open:rotate-180" /></summary>
              <p className="pb-3 text-sm leading-relaxed text-stone-600">{text}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Guide({ path, top = "top-20", children }) {
  const { language, words } = useSite();
  if (!TOPICS[path]) return null;
  const body = <><GuideBody path={path} />{children}</>;
  return (
    <div lang={language} data-guide className="no-print mb-5 xl:order-last xl:mb-0">
      <details className="panel p-4 xl:hidden"><summary className="cursor-pointer text-sm font-semibold">{words.stepsTitle}</summary>{body}</details>
      <aside className={`panel sticky hidden max-h-[calc(100vh-7rem)] overflow-y-auto p-5 xl:block ${top}`}><h2 className="font-semibold">{words.stepsTitle}</h2>{body}</aside>
    </div>
  );
}
export const WITH_GUIDE = "xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-6";
