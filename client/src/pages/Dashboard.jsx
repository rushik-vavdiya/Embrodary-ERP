import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import Chart from "../components/ui/Chart.jsx";
import usePeriod, { useBranch } from "../components/ui/Period.jsx";
import { Badge, Empty, Load, PageHeader, Panel, Stat, Table } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { useApi } from "../store/index.js";
import { BillBox } from "../resources/money.jsx";
import MoneySummary from "./dashboard/MoneySummary.jsx";
import ProductionDetails from "./dashboard/ProductionDetails.jsx";

const Goal = ({ label, value, target, num }) => (target > 0 ? <div className="mt-3"><div className="flex justify-between text-xs text-stone-500"><span>{label}</span><span className="tabular-nums">{num(value)} / {num(target)}</span></div><div className="mt-1 h-1.5 rounded-full bg-stone-200" role="progressbar" aria-label={label} aria-valuenow={Math.round((value / target) * 100)}><div className="h-full rounded-full bg-teal-700" style={{ width: `${Math.min(100, (value / target) * 100)}%` }} /></div></div> : null);
export default function Dashboard() {
  const { t, num, money, date, code, user, can } = useErp(), [from, to, period] = usePeriod("month"), [branchId, branch] = useBranch(), q = useApi("/dashboard", { from, to, branchId });
  const day = (d) => date(d).replace(/,?\s?\d{4}$/, ""), month = (m) => date(`${m}-01`).replace(/^\d+\s/, "");
  return (
    <>
      <PageHeader title={t("Dashboard")} subtitle={t("Welcome, {{name}}", { name: user.name.split(" ")[0] })}>{branch}{period}</PageHeader>
      <Load q={q} rows={10}>{(d) => (
        <div className="space-y-5">
          {d.money && <MoneySummary money_={d.money} from={from} to={to} />}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {d.production && <Stat label={t("Pieces today")} value={num(d.production.today.pieces)} hint={`${num(d.production.today.machineStitches)} ${t("machine stitches")}`} to="/production" />}
            {d.production && <Stat label={t("Pieces in this period")} value={num(d.production.period.pieces)} hint={`${num(d.production.period.rejects)} ${t("rejected")}`} />}
            {d.machines && <Stat label={t("Machines running")} value={`${num(d.machines.by.running || 0)} / ${num(d.machines.total)}`} hint={d.machines.by.breakdown ? `${num(d.machines.by.breakdown)} ${t("broken down")}` : d.machines.utilisation !== undefined && `${num(d.machines.utilisation, 0)}% ${t("in use")}`} tone={d.machines.by.breakdown ? "bad" : undefined} to="/floor" />}
            {d.staff && <Stat label={t("Staff present")} value={`${num(d.staff.present)} / ${num(d.staff.total)}`} to="/attendance" />}
            {d.orders && <Stat label={t("Orders in work")} value={num(d.orders.pending)} hint={d.orders.delayed ? `${num(d.orders.delayed)} ${t("late")}` : t("None late")} tone={d.orders.delayed ? "bad" : undefined} to="/orders?group=pending" />}
            {d.dues && <Stat label={t("To receive")} value={money(d.dues.receivable, 0)} hint={d.dues.overdue ? `${money(d.dues.overdue, 0)} ${t("overdue")}` : t("Nothing overdue")} tone={d.dues.overdue ? "bad" : undefined} to="/dues" />}
            {d.dues && <Stat label={t("To pay")} value={money(d.dues.payable, 0)} to="/dues?type=payable" />}
          </div>
          {d.production && <ProductionDetails work={d.production.work} />}
          <div className="grid gap-5 xl:grid-cols-3">
            {d.production && <Chart className="xl:col-span-2" title={t("Good pieces per day")} data={d.production.daily} x="day" labelOf={day} series={[{ key: "pieces", name: "Good pieces" }]} format={num} target={d.production.targets.dailyPieces} />}
            {d.production && <Panel title={t("This period")}><Table rows={[["Good pieces", d.production.period.pieces], ["Rejects", d.production.period.rejects], ["Stitches", d.production.period.stitches], ["Machine stitches", d.production.period.machineStitches]].map(([a, b]) => ({ _id: a, a: t(a), b: num(b) }))} columns={[{ key: "a", label: "" }, { key: "b", label: "", right: true }]} />{d.production.month && <><Goal label={t("Pieces today")} value={d.production.today.pieces} target={d.production.targets.dailyPieces} num={num} /><Goal label={t("Machine stitches this month")} value={d.production.month.machineStitches} target={d.production.targets.monthlyStitches} num={num} /></>}</Panel>}
          </div>
          {d.money && <Chart title={t("Sales, cost and profit by month")} data={d.money.months.map((m) => ({ ...m, cost: m.revenue - m.net }))} x="month" labelOf={month} kind="line" money format={(v) => money(v, 0)} series={[{ key: "revenue", name: "Sales" }, { key: "cost", name: "All costs" }, { key: "net", name: "Net profit" }]} />}
          {can("expenses") && <RecentBills from={from} to={to} />}
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {d.orders && <Chart title={t("Orders by stage")} data={d.orders.stages} x="stage" labelOf={code} kind="rank" series={[{ key: "count", name: "Orders" }]} format={num} />}
            {d.orders && <Panel title={t("Due next")} flush><Table rows={d.orders.due} empty="No orders with a due date" columns={[{ key: "number", label: "Order", render: (o) => <Link className="link" to={`/orders/${o._id}`}>{o.number}</Link> }, { key: "party", label: "Customer" }, { key: "dueDay", label: "Due", render: (o) => <span className={o.dueDay < d.today ? "font-medium text-red-700" : ""}>{date(o.dueDay)}</span> }, { key: "stage", label: "Stage", render: (o) => <Badge value={o.stage} /> }]} /></Panel>}
            {d.machines?.downtime && <Chart title={t("Why machines stood still (minutes)")} data={d.machines.downtime} x="reason" labelOf={code} kind="rank" series={[{ key: "minutes", name: "Minutes", color: 1 }]} format={num} />}
            {d.topCustomers && <Chart title={t("Top customers")} data={d.topCustomers} x="name" kind="rank" money series={[{ key: "total", name: "Sales" }]} format={(v) => money(v, 0)} />}
            {d.lowStock && <Panel title={t("Low stock")} flush>{d.lowStock.length ? <Table rows={d.lowStock} columns={[{ key: "name", label: "Item", render: (i) => <Link className="link" to={`/inventory/${i._id}`}>{i.name}</Link> }, { key: "qty", label: "In stock", right: true, render: (i) => <span className="inline-flex items-center gap-1"><AlertTriangle className="size-3.5 text-amber-600" />{num(i.qty)} {i.unit}</span> }, { key: "minStock", label: "Minimum stock", right: true, render: (i) => num(i.minStock) }]} /> : <Empty title="Everything is above its minimum" />}</Panel>}
            {d.activity && <Panel title={t("Recent activity")} flush className="lg:col-span-2 xl:col-span-1"><ul className="divide-y divide-stone-100">{d.activity.map((a) => <li key={a._id} className="px-4 py-2.5 text-sm"><b className="font-medium">{a.userName || t("System")}</b> · {code(a.action)} · {a.label || code(a.entity)}<span className="block text-xs text-stone-500">{date(a.createdAt, true)}</span></li>)}</ul></Panel>}
          </div>
        </div>
      )}</Load>
    </>
  );
}
// The upload buttons, with the latest expenses and whether each one has its bill
function RecentBills({ from, to }) {
  const { t, money, date } = useErp(), q = useApi("/expenses", { from, to, status: "posted", limit: 8 });
  return (
    <div>
      <BillBox />
      <Panel title={t("Latest expenses and their bills")} flush actions={<Link className="link text-sm" to="/expenses">{t("All expenses")}</Link>}>
        <Load q={q} rows={4}>{(d) => <Table rows={d.items} empty="No expenses in this period" columns={[{ key: "day", label: "Date", render: (e) => date(e.day) }, { key: "category", label: "Category", render: (e) => t(e.category) }, { key: "notes", label: "Notes" }, { key: "total", label: "Total", right: true, render: (e) => money(e.total) }, { key: "bills", label: "Bill proof", render: (e) => <Badge tone={e.bills?.length ? "green" : "amber"}>{t(e.bills?.length ? "Added" : "Missing")}</Badge> }]} />}</Load>
      </Panel>
    </div>
  );
}
