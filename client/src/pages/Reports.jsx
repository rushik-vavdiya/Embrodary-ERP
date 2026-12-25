import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import usePeriod, { useBranch } from "../components/ui/Period.jsx";
import { Action, Badge, Load, PageHeader, Panel, Table } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { download } from "../lib/download.js";
import { useApi } from "../store/index.js";

export default function Reports() {
  const { t, num, money, date, code, can } = useErp(), [params, setParams] = useSearchParams(), list = useApi("/reports"), key = params.get("key") || list.data?.[0]?.key;
  const [from, to, period] = usePeriod("month"), [branchId, branch] = useBranch(), q = useApi(key ? `/reports/${key}` : null, { from, to, branchId });
  const show = (c, row) => {
    const v = c.key.split(".").reduce((o, k) => o?.[k], row);
    if (v === undefined || v === null || v === "") return "–";
    if (c.type === "money") return money(v);
    if (c.type === "number") return num(v);
    if (c.type === "percent") return `${num(v, 1)}%`;
    if (c.type === "date") return date(v);
    if (c.type === "status") return <Badge value={v} />;
    return typeof v === "string" ? t(v) : v;
  };
  const exportAs = (format) => () => download(`/reports/${key}/export`, { from, to, branchId, format }).then(() => null);
  return (
    <>
      <PageHeader title={t("Reports")} subtitle={t("Every figure is counted from your records")}>{can("reports", "export") && ["xlsx", "pdf", "csv"].map((f) => <Action key={f} icon={Download} run={exportAs(f)}>{{ xlsx: "Excel", pdf: "PDF", csv: "CSV" }[f]}</Action>)}</PageHeader>
      <Load q={list} empty={{ title: "No reports for your role" }}>{(reports) => (
        <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label={t("Reports")} className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {reports.map((r) => <button key={r.key} aria-current={r.key === key ? "page" : undefined} onClick={() => setParams((o) => { const n = new URLSearchParams(o); n.set("key", r.key); return n; }, { replace: true })} className={`shrink-0 rounded-md px-3 py-2 text-left text-sm whitespace-nowrap lg:whitespace-normal ${r.key === key ? "bg-teal-50 font-medium text-teal-900" : "text-stone-600 hover:bg-stone-100"}`}>{t(r.label)}</button>)}
          </nav>
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">{period}{branch}</div>
            <Load q={q}>{(d) => (
              <Panel flush title={t(d.title)} note={d.note && t(d.note)}>
                <Table rows={d.rows} keyOf={(r, i) => i} empty="No records in this period" foot={d.columns.some((c) => c.total) ? Object.fromEntries(d.columns.filter((c) => c.total).map((c) => { const s = d.rows.reduce((a, r) => a + (r.bold ? 0 : r[c.key] || 0), 0); return [c.key, c.type === "money" ? money(s) : num(s)]; })) : undefined} columns={d.columns.map((c) => ({ key: c.key, label: c.label, right: ["money", "number", "percent"].includes(c.type), render: (r) => (c.type === "status" && c.key === "label" ? t(code(r[c.key])) : show(c, r)) }))} />
              </Panel>)}</Load>
          </div>
        </div>)}</Load>
    </>
  );
}
