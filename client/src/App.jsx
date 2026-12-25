import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AppShell from "./layouts/AppShell.jsx";
import PublicLayout from "./layouts/PublicLayout.jsx";
import SiteLayout from "./layouts/SiteLayout.jsx";
import ProtectedRoute, { Allow } from "./routes/ProtectedRoute.jsx";
import ResourcePage from "./components/ui/ResourcePage.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";
import { ROLES } from "./config/roles.js";
import * as money from "./resources/money.jsx";
import * as people from "./resources/people.jsx";
import * as work from "./resources/production.jsx";
import * as sales from "./resources/sales.jsx";
// new-page: imports (npm run new-page adds lines above this)

const page = (load, name = "default") => lazy(() => load().then((m) => ({ default: m[name] })));
const invoices = () => import("./pages/money/Invoices.jsx"), challans = () => import("./pages/Challans.jsx");
const Profile = page(() => import("./pages/Profile.jsx")), Dashboard = page(() => import("./pages/Dashboard.jsx")), Floor = page(() => import("./pages/Floor.jsx")), Operator = page(() => import("./pages/Operator.jsx")), Planning = page(() => import("./pages/Planning.jsx")), Quality = page(() => import("./pages/Quality.jsx")), Fabric = page(() => import("./pages/Fabric.jsx"));
const OrderDetail = page(() => import("./pages/OrderDetail.jsx")), QuotationDetail = page(() => import("./pages/QuotationDetail.jsx")), PartyDetail = page(() => import("./pages/PartyDetail.jsx")), MachineDetail = page(() => import("./pages/MachineDetail.jsx"));
const Challans = page(challans), NewChallan = page(challans, "NewChallan"), ChallanDetail = page(challans, "ChallanDetail"), Invoices = page(invoices), NewInvoice = page(invoices, "NewInvoice"), InvoiceDetail = page(invoices, "InvoiceDetail"), Dues = page(invoices, "Dues");

const Accounts = page(() => import("./pages/money/Accounts.jsx")), Reports = page(() => import("./pages/Reports.jsx")), Attendance = page(() => import("./pages/people/Attendance.jsx")), Payroll = page(() => import("./pages/people/Payroll.jsx")), EmployeeDetail = page(() => import("./pages/people/EmployeeDetail.jsx")), ItemDetail = page(() => import("./pages/ItemDetail.jsx"));
const Activity = page(() => import("./pages/Activity.jsx")), Settings = page(() => import("./pages/settings/Settings.jsx")), Businesses = page(() => import("./pages/admin/Businesses.jsx")), AdminUsers = page(() => import("./pages/admin/AdminUsers.jsx"));
const Costing = page(() => import("./pages/costing/Costing.jsx")), CostSheet = page(() => import("./pages/costing/CostSheet.jsx")), Designs = page(() => import("./pages/designs/Designs.jsx")), DesignDetail = page(() => import("./pages/designs/DesignDetail.jsx")), Approve = page(() => import("./pages/Approve.jsx"));
const Start = page(() => import("./pages/Start.jsx"));
const Studio = page(() => import("./studio/Studio.jsx"));
const Feature = page(() => import("./site/Feature.jsx")), Features = page(() => import("./site/Website.jsx"), "Features"), HowItWorks = page(() => import("./site/Website.jsx"), "HowItWorks");

const PAGES = [
  ["/dashboard", "dashboard", Dashboard], ["/floor", "machines", Floor], ["/operator", "production", Operator], ["/planning", "planning", Planning], ["/quality", "quality", Quality], ["/fabric", "fabric", Fabric],
  ["/orders/:id", "orders", OrderDetail], ["/quotations/:id", "quotations", QuotationDetail], ["/parties/:id", "parties", PartyDetail], ["/machines/:id", "machines", MachineDetail],
  ["/challans", "challans", Challans], ["/challans/new", "challans", NewChallan], ["/challans/:id", "challans", ChallanDetail], ["/invoices", "invoices", Invoices], ["/invoices/new", "invoices", NewInvoice], ["/invoices/:id", "invoices", InvoiceDetail], ["/dues", "invoices", Dues],
  ["/accounts", "accounts", Accounts], ["/reports", "reports", Reports], ["/attendance", "attendance", Attendance], ["/payroll", "payroll", Payroll], ["/employees/:id", "employees", EmployeeDetail], ["/inventory/:id", "inventory", ItemDetail],
  ["/activity", "audit", Activity],
  ["/costing", "costing", Costing], ["/costing/:id", "costing", CostSheet], ["/designs", "designs", Designs], ["/designs/:id", "designs", DesignDetail], ["/studio/:id", "designs", Studio],
];
const LISTS = [
  ["/orders", sales.orders], ["/quotations", sales.quotations], ["/parties", sales.parties], ["/rate-cards", sales.rateCards], ["/production", work.production], ["/subcontract", work.subcontract], ["/machines", work.machines], ["/maintenance", work.maintenance],
  ["/inventory", work.items], ["/movements", work.movements], ["/purchases", work.purchaseOrders], ["/warehouses", work.warehouses], ["/bills", money.bills], ["/payments", money.payments], ["/expenses", money.expenses], ["/loans", money.loans],
  ["/employees", people.employees], ["/leave", people.leaves], ["/advances", people.advances],
];
// Login, sign-up, verify, forgot and reset are a popup: any URL with ?auth=login opens it.
export default function App() {
  useTranslation(); // a new language redraws every screen
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        {/* The public website: open to everyone, no login needed */}
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/features" element={<Features />} />
          <Route path="/features/:topic" element={<Feature />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
        </Route>
        <Route path="/approve/:token" element={<Approve />} />
        {[["login", "login"], ["register", "register"], ["forgot-password", "forgot"], ["verify-email", "verify"]].map(([path, view]) => <Route key={path} path={`/${path}`} element={<Navigate to={`/?auth=${view}`} replace />} />)}
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/start" element={<Start />} />
          {/* alerts and import are open to every role; each section checks its own permission */}
          {["/settings", "/settings/:section"].map((path) => <Route key={path} path={path} element={<Settings />} />)}
          <Route element={<ProtectedRoute roles={[ROLES.SUPER_ADMIN]} />}>
            <Route path="/admin" element={<Businesses />} />
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>
          {PAGES.map(([path, module, Page]) => <Route key={path} path={path} element={<Allow module={module}><Page /></Allow>} />)}
          {LISTS.map(([path, config]) => <Route key={path} path={path} element={<Allow module={config.module}><ResourcePage key={path} config={config} /></Allow>} />)}
          {/* new-page: routes (npm run new-page adds lines above this) */}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
