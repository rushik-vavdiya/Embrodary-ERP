import { useState } from "react";
import Button from "../../components/Button.jsx";
import { Panel, Table, Tabs } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";

const FIRST = 15;
// Which machine made how much, on which date, and who ran it
export default function ProductionDetails({ work }) {
  const { t, num, money, date, seesMoney } = useErp(), [tab, setTab] = useState("date"), [all, setAll] = useState(false);
  const n = (key, label) => ({ key, label, right: true, render: (r) => num(r[key]) }), m = (key, label) => ({ key, label, right: true, render: (r) => money(r[key]) });
  const who = work.showNames ? [{ key: "people", label: "Who", render: (r) => r.people.join(", ") || "–" }] : [];
  const made = [n("pieces", "Good pieces"), n("rejects", "Rejects"), n("stitches", "Machine stitches"), n("hours", "Hours")];
  const value = seesMoney ? [m("earned", "Work value"), m("cost", "Running cost")] : [];
  const views = {
    date: { label: "By date", rows: work.dates, columns: [{ key: "day", label: "Date", render: (r) => date(r.day) }, { key: "machine", label: "Machine" }, n("workers", "Employees"), ...who, ...made] },
    machine: { label: "By machine", rows: work.machines, columns: [{ key: "code", label: "Machine", render: (r) => <><b className="font-medium">{r.code}</b> <span className="text-stone-500">{r.name}</span></> }, n("workers", "Employees"), ...who, n("days", "Days worked"), ...made, ...value] },
    ...(work.showNames && { employee: { label: "By employee", rows: work.employees, columns: [{ key: "name", label: "Employee" }, { key: "machines", label: "Machines", render: (r) => r.machines.join(", ") }, n("days", "Days worked"), ...made, ...value] } }),
  };
  const view = views[tab] || views.date, rows = all ? view.rows : view.rows.slice(0, FIRST);
  return (
    <Panel title={t("Production details")} note={seesMoney ? t("Work value and running cost are estimates from order rates. Profit uses only invoices and recorded costs.") : undefined} flush>
      <div className="px-4 [&>[role=tablist]]:mb-0 [&>[role=tablist]]:overflow-y-hidden"><Tabs value={views[tab] ? tab : "date"} onChange={(k) => { setTab(k); setAll(false); }} items={Object.entries(views).map(([key, v]) => ({ key, label: t(v.label) }))} /></div>
      <Table empty="No records in this period" rows={rows} columns={view.columns} />
      {view.rows.length > FIRST && <div className="border-t border-stone-200 p-3 text-center"><Button size="sm" variant="secondary" onClick={() => setAll(!all)}>{all ? t("Show less") : t("Show all {{count}} rows", { count: num(view.rows.length) })}</Button></div>}
      {tab === "date" && work.moreDates && <p className="px-4 pb-3 text-xs text-stone-500">{t("Only the latest 500 rows are listed. Choose a shorter period to see the rest.")}</p>}
    </Panel>
  );
}
