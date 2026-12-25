// ============================================================
//  ALL ROLE NAMES LIVE HERE. Keep the values the same as server/src/config/roles.js.
//  What each role may do is decided by the permission matrix on the server.
// ============================================================
export const ROLES = {
  SUPER_ADMIN: "super_admin",
  OWNER: "owner",
  MANAGER: "manager",
  PRODUCTION_MANAGER: "production_manager",
  SUPERVISOR: "supervisor",
  OPERATOR: "operator",
  DESIGNER: "designer",
  ACCOUNTANT: "accountant",
  INVENTORY_MANAGER: "inventory_manager",
};

// badge = Tailwind classes, home = page after login
const plain = "border-stone-300 text-stone-600";
export const ROLE_INFO = {
  [ROLES.SUPER_ADMIN]: { label: "Super admin", badge: "border-stone-900 bg-stone-900 text-stone-50", home: "/admin" },
  [ROLES.OWNER]: { label: "Owner", badge: "border-teal-300 bg-teal-50 text-teal-800", home: "/dashboard" },
  [ROLES.MANAGER]: { label: "Manager", badge: "border-amber-300 bg-amber-50 text-amber-800", home: "/dashboard" },
  [ROLES.PRODUCTION_MANAGER]: { label: "Production manager", badge: plain, home: "/dashboard" },
  [ROLES.SUPERVISOR]: { label: "Supervisor", badge: plain, home: "/floor" },
  [ROLES.OPERATOR]: { label: "Operator", badge: plain, home: "/operator" },
  [ROLES.DESIGNER]: { label: "Designer", badge: plain, home: "/designs" },
  [ROLES.ACCOUNTANT]: { label: "Accountant", badge: plain, home: "/dashboard" },
  [ROLES.INVENTORY_MANAGER]: { label: "Inventory manager", badge: plain, home: "/inventory" },
};

export const ROLE_LIST = Object.values(ROLES);
// Roles an owner can give to staff
export const STAFF_ROLES = ROLE_LIST.filter((r) => ![ROLES.SUPER_ADMIN, ROLES.OWNER].includes(r));
export const roleLabel = (role) => ROLE_INFO[role]?.label || role;
