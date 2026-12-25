import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Download, Plus, Undo2 } from "lucide-react";
import Button from "../../components/Button.jsx";
import { FormDrawer } from "../../components/ui/Form.jsx";
import Picker from "../../components/ui/Picker.jsx";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import usePeriod, { useBranch } from "../../components/ui/Period.jsx";
import { Action, Load, PageHeader, Panel, Stat, Table, Tabs } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { download } from "../../lib/download.js";
import { accounts } from "../../resources/money.jsx";
import { useApi } from "../../store/index.js";

const ENTRY_TYPES = [{ value: "transfer", label: "Move between accounts" }, { value: "capital", label: "Owner puts money in" }, { value: "drawing", label: "Owner takes money out" }, { value: "other_income", label: "Other income" }];
export default function Accounts() {
  const { t, can, today } = useErp(), [params, setParams] = useSearchParams(), tab = params.get("tab") || "accounts", [form, setForm] = useState(() => (params.has("new") && can("accounts", "create") ? "entry" : null));
  const open = (k) => setParams(k === "accounts" ? {} : { tab: k }, { replace: true });
  return (
    <>
      <PageHeader title={t("Accounts and profit")} subtitle={t("Cash, bank and UPI balances, statements, day book and profit")}>
        {can("accounts", "create") && <><Button size="sm" variant="secondary" onClick={() => setForm("entry")}><Plus className="size-4" />{t("New entry")}</Button><Button size="sm" variant="secondary" onClick={() => setForm("depreciation")}>{t("Post depreciation")}</Button></>}
      </PageHeader>
      <Tabs value={tab} onChange={open} items={[{ key: "accounts", label: t("Accounts") }, { key: "statement", label: t("Statement") }, { key: "daybook", label: t("Day book") }, { key: "profit", label: t("Profit and loss") }]} />
      {tab === "accounts" && <ResourcePage embedded config={accounts} />}
      {tab === "statement" && <Statement />}
      {tab === "daybook" && <DayBook />}
      {tab === "profit" && <ProfitLoss />}
      {form === "entry" && <FormDrawer title="New entry" url="/accounts/entries" initial={{ type: "transfer", day: today }} onClose={() => setForm(null)} fields={[{ key: "type", label: "Type", type: "select", options: ENTRY_TYPES, required: true }, { key: "day", label: "Date", type: "date", required: true }, { key: "accountId", label: "Account", type: "pick", source: "account", required: true }, { key: "toAccountId", label: "To account", type: "pick", source: "account", required: true, show: (r) => r.type === "transfer" }, { key: "amount", label: "Amount", unit: "₹", type: "money", required: true }, { key: "notes", label: "Note", span: 6 }]} />}
      {form === "depreciation" && <FormDrawer title="Post depreciation" url="/accounts/depreciation" initial={{ month: today.slice(0, 7) }} submit="Post" onClose={() => setForm(null)} fields={[{ key: "month", label: "Month", type: "month", required: true, span: 6, hint: "The cost of each machine is spread over its life. Posted once for each month." }]} />}
    </>
  );
}
function Statement() {
  const { t, money, date, can } = useErp(), [params, setParams] = useSearchParams(), [from, to, period] = usePeriod("year"), accountId = params.get("accountId"), partyId = params.get("partyId"), who = partyId ? "party" : "account";
  const set = (values) => setParams((o) => { const n = new URLSearchParams(o); Object.entries(values).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); return n; }, { replace: true });
  const q = useApi(accountId || partyId ? "/accounts/statement" : null, { accountId, partyId, from, to });
  return (
    <Panel flush>
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">
        <select aria-label={t("Statement of")} className="control h-9 w-auto py-0" value={who} onChange={(e) => set(e.target.value === "party" ? { accountId: null, partyId: "" } : { partyId: null, accountId: "" })}><option value="account">{t("Account")}</option><option value="party">{t("Party")}</option></select>
        <div className="w-60"><Picker source={who} value={partyId || accountId || null} label={t(who === "party" ? "Party" : "Account")} onChange={(d) => set(who === "party" ? { partyId: d?._id, accountId: null } : { accountId: d?._id, partyId: null })} /></div>
        {period}
      </div>
      {!accountId && !partyId ? <p className="p-8 text-center text-sm text-stone-500">{t("Choose an account or a party")}</p> : <Load q={q}>{(d) => (
        <>
          <p className="px-4 py-2.5 text-sm text-stone-600">{t("Opening balance")}: <b>{money(d.opening)}</b> · {t("Closing balance")}: <b>{money(d.closing)}</b></p>
          <Table rows={d.rows} keyOf={(r, i) => i} empty="No entries in this period" columns={[{ key: "day", label: "Date", render: (r) => date(r.day) }, { key: "number", label: "Number" }, { key: "narration", label: "Particulars", render: (r) => <span className={r.reversed ? "text-stone-400 line-through" : ""}>{r.narration}</span> }, { key: "debit", label: "Debit", right: true, render: (r) => (r.debit ? money(r.debit) : "") }, { key: "credit", label: "Credit", right: true, render: (r) => (r.credit ? money(r.credit) : "") }, { key: "balance", label: "Balance", right: true, render: (r) => money(r.balance) }]} />
          {partyId && can("accounts") && <p className="px-4 py-3 text-xs text-stone-500">{t("Plus means they owe you. Minus means you owe them.")}</p>}
        </>)}</Load>}
    </Panel>
  );
}
function DayBook() {
  const { t, money, date, code, can } = useErp(), [from, to, period] = usePeriod("today"), [page, setPage] = useState(1), q = useApi("/accounts/day-book", { from, to, page });
  return (
    <Panel flush>
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3">{period}</div>
      <Load q={q}>{(d) => (
        <>
          <Table empty="No entries in this period" rows={d.items} columns={[{ key: "day", label: "Date", render: (e) => date(e.day) }, { key: "narration", label: "Particulars", render: (e) => <><span className="font-medium">{e.narration}</span><span className="block text-xs text-stone-500">{e.lines.map((l) => `${l.partyId?.name || l.accountId?.name || code(l.code)} ${l.debit ? `${t("Debit")} ${money(l.debit)}` : `${t("Credit")} ${money(l.credit)}`}`).join(" · ")}</span></> }, { key: "amount", label: "Amount", right: true, render: (e) => money(e.lines.reduce((s, l) => s + l.debit, 0)) }, { key: "x", label: "", right: true, render: (e) => ["Entry", "Depreciation"].includes(e.refType) && !e.reversedBy && !e.reversalOf && can("accounts", "approve") && <Action icon={Undo2} url={`/accounts/entries/${e._id}/reverse`} ask={{ title: "Reverse this entry?", reason: true }}>{t("Reverse")}</Action> }]} />
          {d.pages > 1 && <div className="flex items-center justify-end gap-2 px-4 py-2 text-sm"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("Previous page")}</Button>{d.page} / {d.pages}<Button size="sm" variant="secondary" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>{t("Next page")}</Button></div>}
        </>)}</Load>
    </Panel>
  );
}
function ProfitLoss() {
  const { t, money, code, can } = useErp(), [from, to, period] = usePeriod("month"), [branchId, branch] = useBranch(), q = useApi("/accounts/profit-and-loss", { from, to, branchId });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">{period}{branch}{can("reports", "export") && <Action icon={Download} run={() => download("/reports/profit_and_loss/export", { from, to, branchId, format: "pdf" }).then(() => null)}>PDF</Action>}</div>
      <Load q={q}>{(p) => {
        const part = (g) => p.lines.filter((l) => l.group === g).map((l) => ({ a: t(l.category || code(l.code)), b: l.amount }));
        const rows = [...part("revenue"), { a: t("Sales"), b: p.revenue, bold: true }, ...part("direct"), { a: t("Gross profit"), b: p.grossProfit, bold: true }, ...part("operating"), { a: t("Operating profit"), b: p.operatingProfit, bold: true }, ...part("other_income"), ...part("finance"), ...part("tax"), { a: t("Net profit"), b: p.netProfit, bold: true }];
        return (
          <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
            <div className="space-y-3"><Stat label={t("Sales")} value={money(p.revenue)} /><Stat label={t("All costs")} value={money(p.totalCost)} /><Stat label={t("Net profit")} value={money(p.netProfit)} tone={p.netProfit < 0 ? "bad" : "good"} /><p className="text-xs text-stone-500">{t("Machine purchases and loan principal are not costs, so they are not here.")}</p></div>
            <Panel flush title={t("Profit and loss")}><Table rows={rows.map((r, i) => ({ ...r, _id: i }))} columns={[{ key: "a", label: "Particulars" }, { key: "b", label: "Amount", right: true, render: (r) => money(r.b) }]} /></Panel>
          </div>);
      }}</Load>
      <p className="mt-4 text-sm"><Link className="link" to="/reports">{t("More reports")}</Link></p>
    </>
  );
}
