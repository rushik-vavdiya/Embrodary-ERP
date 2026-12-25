import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { Banknote, Bell, Building2, Calculator, CalendarDays, Clock, Database, Factory, FileUp, Hash, IndianRupee, KeyRound, Library, MapPin, ShieldCheck, Users } from "lucide-react";
import Form from "../../components/ui/Form.jsx";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { Load, PageHeader, Panel, Empty } from "../../components/ui/index.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { holidays, shifts } from "../../resources/people.jsx";
import { useApi } from "../../store/index.js";
import { ROLES } from "../../config/roles.js";
import Alerts from "./Alerts.jsx";
import ApiKeys from "./ApiKeys.jsx";
import Backup from "./Backup.jsx";
import CostingSettings from "./CostingSettings.jsx";
import Import from "./Import.jsx";
import LibrarySettings from "./LibrarySettings.jsx";
import Permissions from "./Permissions.jsx";
import { branches, staff } from "./configs.jsx";

const n = (key, label, extra) => ({ key, label, type: "number", span: 2, ...extra });
const bool = (key, label, text) => ({ key, label, text, type: "bool" });
const KINDS = { quotation: "Quotation", order: "Order", challan: "Challan", invoice: "Invoice", credit_note: "Credit note", receipt: "Receipt", payment: "Payment voucher", purchase_order: "Purchase order", bill: "Purchase bill", subcontract: "Subcontract bill", expense: "Expense", production: "Production entry", quality: "Quality check" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const FORMS = {
  business: {
    url: "/business/profile", initial: (ctx) => ctx.business,
    fields: [
      { key: "name", label: "Business name", required: true }, { key: "legalName", label: "Legal name" }, { key: "phone", label: "Phone", type: "phone", span: 2 }, { key: "email", label: "Email", type: "email", span: 2 }, { key: "gstin", label: "GSTIN", span: 2 },
      { key: "address", label: "Address", type: "textarea", rows: 2, span: 6 }, { key: "city", label: "City", span: 2 }, { key: "state", label: "State", span: 2 }, { key: "stateCode", label: "State code", span: 2, hint: "Two digits, as on your GSTIN. It decides CGST/SGST or IGST." },
      { key: "pincode", label: "PIN code", span: 2 }, { key: "pan", label: "PAN", span: 2 }, { key: "timeZone", label: "Time zone", span: 2 }, { key: "bankDetails", label: "Bank details", type: "textarea", rows: 2, hint: "Printed on invoices" }, { key: "upiId", label: "UPI ID" },
    ],
  },
  production: {
    fields: [
      n("production.defaultEfficiency", "Usual efficiency", { unit: "%", scale: 100 }), n("production.setupMinutes", "Setup time", { unit: "min" }), n("production.workMinutesPerDay", "Machine minutes per day", { unit: "min" }),
      n("production.colorChangeSec", "Seconds per colour change", { unit: "s" }), n("production.trimSec", "Seconds per trim", { unit: "s" }), n("production.idleAlertMinutes", "Alert when idle for", { unit: "min" }),
      n("production.overProductionPercent", "Allowed over-production", { unit: "%" }), n("production.monthlyStitchTarget", "Monthly stitch target"), n("production.dailyPieceTarget", "Daily piece target"),
      bool("production.requireQcBeforeDelivery", "Quality check", "Goods need a quality check before delivery"),
    ],
  },
  finance: {
    fields: [
      { key: "fyStartMonth", label: "Financial year starts in", type: "select", options: MONTHS.map((label, i) => ({ value: String(i + 1), label })), required: true, span: 2 },
      n("finance.defaultTaxRate", "Usual GST rate", { unit: "%" }), { key: "finance.defaultHsn", label: "Usual HSN / SAC", span: 2 }, n("finance.defaultPaymentTerms", "Days allowed to pay"),
      bool("finance.roundOffInvoices", "Round off", "Round invoice totals to the nearest rupee"), bool("finance.enforceCreditLimit", "Credit limit", "Stop new invoices above a party's credit limit"),
      { key: "finance.invoiceTerms", label: "Terms printed on invoices", type: "textarea", rows: 3 }, { key: "finance.quotationTerms", label: "Terms printed on quotations", type: "textarea", rows: 3 },
    ],
    transform: (body) => ({ ...body, fyStartMonth: Number(body.fyStartMonth) }),
    initial: (ctx) => ({ finance: ctx.settings.finance, fyStartMonth: String(ctx.settings.fyStartMonth) }),
  },
  payroll: {
    fields: [
      n("payroll.workDaysPerMonth", "Working days in a month"), n("payroll.hoursPerDay", "Hours in a working day"), n("payroll.overtimeMultiplier", "Overtime pays", { unit: "×" }),
      n("payroll.payDay", "Salary pay day", { hint: "Day of the month" }), bool("payroll.paidLeave", "Leave", "Approved leave is paid"),
    ],
  },
  numbering: {
    fields: Object.entries(KINDS).flatMap(([k, label]) => [{ key: `${k}.head`, type: "note", label }, { key: `numbering.${k}.prefix`, label: "Prefix", required: true, span: 2 }, { key: `numbering.${k}.pattern`, label: "Pattern", required: true, span: 2, hint: "Use {prefix}, {fy} and {no}" }, n(`numbering.${k}.pad`, "Digits in the number", { required: true })]),
  },
};
const PAGES = [
  { key: "business", label: "Business", text: "Name, address, GSTIN, bank and UPI", icon: Building2 },
  { key: "branches", label: "Branches", text: "Units and locations", icon: MapPin },
  { key: "users", label: "Users", text: "Logins for your staff", icon: Users, module: "users" },
  { key: "permissions", label: "Roles and permissions", text: "What each role may see and do", icon: ShieldCheck, module: "users" },
  { key: "library", label: "Embroidery library", text: "Threads, frames, fabrics, defects and other lists", icon: Library, module: "library" },
  { key: "costing", label: "Cost rates", text: "How cost per piece is worked out", icon: Calculator },
  { key: "production", label: "Production", text: "Efficiency, setup time and alerts", icon: Factory },
  { key: "finance", label: "Finance and GST", text: "Financial year, tax and terms", icon: IndianRupee },
  { key: "numbering", label: "Document numbers", text: "Prefix and pattern of invoices, orders and more", icon: Hash },
  { key: "payroll", label: "Salary rules", text: "Working days, overtime and pay day", icon: Banknote },
  { key: "shifts", label: "Shifts", text: "Shift names and timings", icon: Clock },
  { key: "holidays", label: "Holidays", text: "Days the unit is closed", icon: CalendarDays, module: "attendance" },
  { key: "alerts", label: "My alerts", text: "Choose which alerts you get", icon: Bell, module: "any" },
  { key: "import", label: "Import data", text: "Bring lists from Excel or CSV", icon: FileUp, module: "any" },
  { key: "api", label: "Machine data API", text: "Keys for machines or gateways that send counts", icon: KeyRound, edit: true },
  { key: "backup", label: "Backup and restore", text: "Download everything, or bring it back", icon: Database, owner: true },
];
const allowed = (p, ctx) => (p.owner ? ctx.user.role === ROLES.OWNER : p.module === "any" || (p.edit ? ctx.can("settings", "edit") : ctx.can(p.module || "settings")));

function SettingsForm({ page }) {
  const ctx = useErp(), { t, settings, business, can } = ctx, def = FORMS[page.key];
  if (!settings || !business) return null;
  const initial = def.initial ? def.initial(ctx) : page.key === "production" ? { production: { ...settings.production, defaultEfficiency: Math.round(settings.production.defaultEfficiency * 1000) / 10 } } : { [page.key]: settings[page.key] };
  return (
    <Panel className="max-w-4xl">
      <Form key={page.key} isNew={false} padded={false} fields={def.fields} initial={initial} url={def.url || "/business/settings"} method="patch" transform={def.transform} />
      {!can("settings", "edit") && <p className="mt-3 text-sm text-stone-500">{t("You can see these settings. Only people with edit permission can change them.")}</p>}
    </Panel>
  );
}
const Holidays = () => <ResourcePage embedded config={holidays} />;
const Shifts = () => <ResourcePage embedded config={shifts} />;
const Branches = () => <ResourcePage embedded config={branches} />;
const Staff = () => <ResourcePage embedded config={staff} />;
const VIEWS = { branches: Branches, users: Staff, permissions: Permissions, library: LibrarySettings, costing: CostingSettings, shifts: Shifts, holidays: Holidays, alerts: Alerts, import: Import, api: ApiKeys, backup: Backup };

export default function Settings() {
  const ctx = useErp(), { t } = ctx, { section } = useParams(), [params] = useSearchParams(), shown = PAGES.filter((p) => allowed(p, ctx));
  if (!section) {
    return (
      <>
        <PageHeader title={t("Settings")} subtitle={t("Set up your business the way you work")} />
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <li key={p.key}><Link to={`/settings/${p.key}`} className="panel flex h-full gap-3 p-4 hover:border-teal-600">
              <p.icon className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden />
              <span><span className="block font-medium">{t(p.label)}</span><span className="block text-sm text-stone-500">{t(p.text)}</span></span>
            </Link></li>
          ))}
        </ul>
      </>
    );
  }
  const page = PAGES.find((p) => p.key === section);
  if (!page) return <Navigate to="/settings" replace />;
  const View = VIEWS[section];
  return (
    <>
      <PageHeader title={t(page.label)} subtitle={t(page.text)} back={{ to: "/settings", label: "Settings" }} />
      {!allowed(page, ctx) ? <Empty title="You do not have access to this page" /> : View ? <View key={params.get("type") || section} /> : <SettingsForm page={page} />}
    </>
  );
}
