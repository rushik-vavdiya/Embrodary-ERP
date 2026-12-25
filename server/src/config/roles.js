// ============================================================
//  ALL ROLE NAMES LIVE HERE. Keep the values the same as client/src/config/roles.js.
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
export const ROLE_LIST = Object.values(ROLES);

// Roles an owner can give to staff (never super admin or a second owner by accident)
export const STAFF_ROLES = ROLE_LIST.filter((r) => ![ROLES.SUPER_ADMIN, ROLES.OWNER].includes(r));
