import { Link } from "react-router-dom";
import { Panel, Stat, Table } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";

const CASH = {
  from_customers: "Received from customers", to_suppliers: "Paid to suppliers", expenses_paid: "Expenses paid", machines_bought: "Machines and equipment bought",
  salaries_paid: "Salaries paid", staff_advances: "Staff advances", loans_received: "Loan received", loan_emi: "Loan EMI", owner_put_in: "Owner put money in",
  owner_took_out: "Owner took money out", other_income: "Other income", other: "Other",
};
const two = [{ key: "a", label: "" }, { key: "b", label: "", right: true }];

// Profit or loss, every cost, money in and out, and investment. All amounts are exact (to the paisa).
export default function MoneySummary({ money_: m, from, to }) {
  const { t, money, num, code } = useErp(), loss = m.netProfit < 0, inv = m.investment, p = m.pending;
  const rows = (list) => list.map(([a, b, bold]) => ({ _id: a, a: t(a), b: money(b), bold }));
  const missing = [
    p.draftInvoices?.count && { to: "/invoices?status=draft", text: t("{{count}} draft invoices are not counted in sales ({{amount}})", { count: num(p.draftInvoices.count), amount: money(p.draftInvoices.amount) }) },
    p.draftSalaries?.count && { to: "/payroll", text: t("{{count}} salaries are not posted, so they are not in cost ({{amount}})", { count: num(p.draftSalaries.count), amount: money(p.draftSalaries.amount) }) },
    p.noBill?.count && { to: `/expenses?proof=missing&status=posted&from=${from}&to=${to}`, text: t("{{count}} expenses have no bill attached ({{amount}})", { count: num(p.noBill.count), amount: money(p.noBill.amount) }) },
  ].filter(Boolean);
  return (
    <section className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label={t("Money earned")} value={money(m.revenue + m.otherIncome)} hint={t("Sales and other income")} />
        <Stat label={t("Total cost")} value={money(m.totalCost)} hint={t("Every cost in this period")} />
        <Stat label={t(loss ? "Loss" : "Profit")} value={money(Math.abs(m.netProfit))} tone={loss ? "bad" : "good"} hint={m.revenue > 0 ? `${num((m.netProfit / m.revenue) * 100, 1)}% ${t("of sales")}` : t("No sales in this period")} to={`/accounts?tab=profit&from=${from}&to=${to}`} />
        <Stat label={t("Total investment")} value={money(inv.total)} hint={t("Owner money and loans, from the start")} />
      </div>
      {!!missing.length && <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><p className="font-medium">{t("Check these before trusting the profit figure")}</p><ul className="mt-1 list-disc pl-5">{missing.map((x) => <li key={x.to}><Link className="underline" to={x.to}>{x.text}</Link></li>)}</ul></div>}
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title={t("How profit is calculated")}><Table columns={two} rows={rows([["Sales", m.revenue], ["Other income", m.otherIncome], ["Production cost", -m.direct], ["Running expenses", -m.operating], ["Loan interest", -m.finance], ["Tax", -m.tax], [loss ? "Net loss" : "Net profit", m.netProfit, true]])} /></Panel>
        <Panel title={t("Where the money was spent")}>
          <Table empty="No costs in this period" rows={m.costs.map((c, i) => ({ _id: i, ...c }))} foot={{ name: t("Total cost"), amount: money(m.totalCost) }} columns={[{ key: "name", label: "Cost", render: (c) => t(code(c.name)) }, { key: "share", label: "Share", right: true, render: (c) => (m.totalCost > 0 ? `${num((c.amount / m.totalCost) * 100, 1)}%` : "–") }, { key: "amount", label: "Amount", right: true, render: (c) => money(c.amount) }]} />
        </Panel>
        <Panel title={t("Investment")} note={t("For the whole business, from the start up to the end date")}>
          <Table columns={two} rows={rows([["Owner money and opening stock", inv.ownerIn], ["Owner took money out", -inv.ownerOut], ["Loans taken", inv.loanTaken], ["Total investment", inv.total, true], ["Loan still to pay", inv.loanLeft], ["Machines and equipment bought", inv.machinesBought], [inv.profitSoFar < 0 ? "Loss from the start" : "Profit from the start", inv.profitSoFar]])} />
        </Panel>
      </div>
      <Panel title={t("Money in and out (cash, bank and UPI)")} note={t("Credit is money that came in. Debit is money that went out. Money moved between your own accounts is not counted.")} flush>
        <Table empty="No money moved in this period" rows={m.cash.rows.map((r) => ({ _id: r.key, ...r }))} foot={{ key: t("Total"), in: money(m.cash.in), out: money(m.cash.out) }} columns={[{ key: "key", label: "Particulars", render: (r) => t(CASH[r.key]) }, { key: "in", label: "Money in (credit)", right: true, render: (r) => (r.in ? money(r.in) : "–") }, { key: "out", label: "Money out (debit)", right: true, render: (r) => (r.out ? money(r.out) : "–") }]} />
        <p className="border-t border-stone-200 px-4 py-3 text-sm text-stone-600">{t("Difference in this period")}: <b>{money(m.cash.in - m.cash.out)}</b> · {t("Balance in all accounts now")}: <b>{money(m.cash.balance)}</b></p>
      </Panel>
    </section>
  );
}
