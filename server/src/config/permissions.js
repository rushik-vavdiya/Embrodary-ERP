import { ROLES, STAFF_ROLES } from "./roles.js";

export const ACTIONS = ["view", "create", "edit", "delete", "approve", "export"];
export const MODULES = [
  "dashboard", "machines", "maintenance", "library", "parties", "quotations", "orders", "planning", "production", "quality",
  "fabric", "challans", "subcontract", "designs", "costing", "inventory", "purchases", "invoices", "payments", "expenses",
  "accounts", "reports", "employees", "attendance", "payroll", "settings", "users", "audit",
];

// Short form: v c e d a x = the six actions; "*" = all
const LETTERS = { v: "view", c: "create", e: "edit", d: "delete", a: "approve", x: "export" };
const expand = (text) => (text === "*" ? [...ACTIONS] : [...text].map((l) => LETTERS[l]));
const make = (spec) => Object.fromEntries(MODULES.map((m) => [m, spec[m] ? expand(spec[m]) : []]));
const all = (text) => Object.fromEntries(MODULES.map((m) => [m, text]));

export const DEFAULT_PERMISSIONS = {
  [ROLES.MANAGER]: make({ ...all("*"), settings: "v", users: "v", audit: "v", payroll: "vcex" }),
  [ROLES.PRODUCTION_MANAGER]: make({
    dashboard: "v", machines: "vcex", maintenance: "vce", library: "vce", parties: "v", orders: "vex", planning: "*", production: "*",
    quality: "*", fabric: "vce", challans: "vcx", subcontract: "vce", designs: "vx", inventory: "vc", reports: "vx", employees: "v", attendance: "vce",
  }),
  [ROLES.SUPERVISOR]: make({ dashboard: "v", machines: "ve", maintenance: "vc", library: "v", orders: "v", planning: "v", production: "vce", quality: "vce", fabric: "v", designs: "v", attendance: "vc" }),
  [ROLES.OPERATOR]: make({ dashboard: "v", machines: "v", planning: "v", production: "vc", designs: "" }),
  [ROLES.DESIGNER]: make({ dashboard: "v", library: "vce", orders: "v", designs: "vcedx" }),
  [ROLES.ACCOUNTANT]: make({
    dashboard: "v", parties: "vcex", quotations: "vcex", orders: "v", challans: "vx", costing: "vcex", invoices: "*", payments: "*", expenses: "*",
    accounts: "*", purchases: "vce", inventory: "v", reports: "vx", employees: "v", attendance: "v", payroll: "*",
  }),
  [ROLES.INVENTORY_MANAGER]: make({ dashboard: "v", library: "v", parties: "vce", orders: "v", inventory: "*", purchases: "*", fabric: "vce", challans: "vcex", reports: "vx" }),
};
export const OWNER_PERMISSIONS = make(all("*"));
export const EDITABLE_ROLES = STAFF_ROLES;
// Who may see prices, rates and amounts on operational screens
export const MONEY_MODULES = ["costing", "invoices", "quotations"];
