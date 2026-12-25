import { AlertTriangle, BarChart3, Banknote, Boxes, Building2, CalendarClock, CalendarDays, ClipboardCheck, ClipboardList, Cog, Factory, FileText, Handshake, Landmark, LayoutDashboard, LayoutGrid, Palette, Receipt, ReceiptText, ScrollText, Settings, ShoppingCart, Tag, Truck, Users, UserRound, Wallet, Warehouse, Wrench, Calculator, ArrowLeftRight, Shirt, Tablet, PiggyBank, CreditCard, BadgeIndianRupee, Plane } from "lucide-react";

// The side menu. A link shows only when the role may see its module.
export const NAV = [
  { label: "Overview", items: [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" }, { to: "/floor", label: "Production floor", icon: LayoutGrid, module: "machines" }, { to: "/operator", label: "Operator screen", icon: Tablet, module: "production", action: "create" },
  ] },
  { label: "Sales", items: [
    { to: "/orders", label: "Orders", icon: ClipboardList, module: "orders" }, { to: "/quotations", label: "Enquiries and quotations", icon: FileText, module: "quotations" }, { to: "/parties", label: "Parties", icon: Building2, module: "parties" }, { to: "/rate-cards", label: "Rate cards", icon: Tag, module: "quotations" },
  ] },
  { label: "Design", items: [{ to: "/designs", label: "Design studio", icon: Palette, module: "designs" }, { to: "/costing", label: "Costing", icon: Calculator, module: "costing" }] },
  { label: "Production", items: [
    { to: "/planning", label: "Planning", icon: CalendarClock, module: "planning" }, { to: "/production", label: "Production entries", icon: Factory, module: "production" }, { to: "/quality", label: "Quality", icon: ClipboardCheck, module: "quality" }, { to: "/subcontract", label: "Subcontract work", icon: Handshake, module: "subcontract" },
    { to: "/challans", label: "Challans", icon: Truck, module: "challans" }, { to: "/fabric", label: "Customer fabric", icon: Shirt, module: "fabric" },
  ] },
  { label: "Machines", items: [{ to: "/machines", label: "Machines", icon: Cog, module: "machines" }, { to: "/maintenance", label: "Maintenance", icon: Wrench, module: "maintenance" }] },
  { label: "Stock", items: [{ to: "/inventory", label: "Inventory", icon: Boxes, module: "inventory" }, { to: "/movements", label: "Stock movements", icon: ArrowLeftRight, module: "inventory" }, { to: "/purchases", label: "Purchase orders", icon: ShoppingCart, module: "purchases" }, { to: "/warehouses", label: "Warehouses", icon: Warehouse, module: "inventory" }] },
  { label: "Money", items: [
    { to: "/invoices", label: "Invoices", icon: ReceiptText, module: "invoices" }, { to: "/bills", label: "Bills to pay", icon: Receipt, module: "invoices" }, { to: "/payments", label: "Payments", icon: Wallet, module: "payments" }, { to: "/dues", label: "Dues and reminders", icon: AlertTriangle, module: "invoices" }, { to: "/expenses", label: "Expenses", icon: CreditCard, module: "expenses" }, { to: "/loans", label: "Loans", icon: PiggyBank, module: "accounts" }, { to: "/accounts", label: "Accounts and profit", icon: Landmark, module: "accounts" },
  ] },
  { label: "People", items: [{ to: "/employees", label: "Employees", icon: Users, module: "employees" }, { to: "/attendance", label: "Attendance", icon: CalendarDays, module: "attendance" }, { to: "/leave", label: "Leave", icon: Plane, module: "attendance" }, { to: "/advances", label: "Staff advances", icon: Banknote, module: "payroll" }, { to: "/payroll", label: "Salaries", icon: BadgeIndianRupee, module: "payroll" }] },
  { label: "Office", items: [
    { to: "/reports", label: "Reports", icon: BarChart3, module: "reports" }, { to: "/activity", label: "Activity log", icon: ScrollText, module: "audit" }, { to: "/settings", label: "Settings", icon: Settings, module: "settings" },
    // new-page: links (npm run new-page adds lines above this)
  ] },
];
export const ADMIN_NAV = [{ label: "Platform", items: [{ to: "/admin", label: "Businesses", icon: Building2 }, { to: "/admin/users", label: "Users", icon: UserRound }] }];
