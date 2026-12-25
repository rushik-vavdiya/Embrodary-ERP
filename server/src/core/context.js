import { ApiError } from "../utils/ApiError.js";
import { sendResponse } from "../utils/sendResponse.js";
import { DEFAULT_PERMISSIONS, MONEY_MODULES, OWNER_PERMISSIONS } from "../config/permissions.js";
import { ROLES } from "../config/roles.js";
import { Business, BusinessSettings, RolePermission } from "../modules/business/business.model.js";
import { dayKey } from "../../../shared/format.js";
import { objectId } from "./validation.js";
import { mongoose, oid } from "./model.js";

export const permissionsFor = async (user) => {
  if (user.role === ROLES.OWNER) return OWNER_PERMISSIONS;
  if (!user.businessId) return {};
  const saved = await RolePermission.findOne({ businessId: user.businessId, role: user.role }).lean();
  return saved?.permissions || DEFAULT_PERMISSIONS[user.role] || {};
};

// Everything a service needs to know about the caller. Services never read req.
export const makeContext = async (user, lang = "en", meta = {}) => {
  const [business, settings, perms] = await Promise.all([
    Business.findById(user.businessId).lean(), BusinessSettings.findOne({ businessId: user.businessId }).lean(), permissionsFor(user),
  ]);
  if (!business || !business.isActive) throw new ApiError(403, "This business is not active", { code: "BUSINESS_INACTIVE" });
  const branchIds = (user.branchIds || []).map(String);
  const can = (module, action = "view") => !!perms[module]?.includes(action);
  return {
    businessId: business._id, business, settings, user, userId: user._id, role: user.role, perms, can, lang, ...meta,
    tz: business.timeZone, seesMoney: MONEY_MODULES.some((m) => can(m)), branchIds,
    today: () => dayKey(new Date(), business.timeZone),
    // Base filter for every query: this business, and only the caller's branches
    where: (filter = {}, branchField) => ({
      ...filter, businessId: business._id,
      ...(branchField && branchIds.length && { [branchField]: { $in: [...branchIds.map(oid), null] } }),
    }),
    checkBranch(branchId) {
      if (branchIds.length && branchId && !branchIds.includes(String(branchId))) throw new ApiError(403, "You do not have access to this branch", { code: "FORBIDDEN" });
    },
  };
};

// For jobs and machine data: acts for the business, not for a person
export const systemContext = (businessId) => makeContext({ businessId, role: ROLES.OWNER, name: "System" });

export const business = async (req, res, next) => {
  try {
    if (!req.user.businessId) throw new ApiError(403, "This page is for business accounts", { code: "NO_BUSINESS" });
    if (req.user.mustChangePassword) throw new ApiError(403, "Please set your own password first", { code: "PASSWORD_CHANGE_REQUIRED" });
    req.ctx = await makeContext(req.user, req.lang, { ip: req.ip, requestId: req.id });
    next();
  } catch (error) { next(error); }
};
export const can = (module, action = "view") => (req, res, next) =>
  next(req.ctx.can(module, action) ? undefined : new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }));
export const canAny = (...pairs) => (req, res, next) =>
  next(pairs.some(([m, a]) => req.ctx.can(m, a)) ? undefined : new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }));

// Controller wrapper: calls the service with (ctx, req) and sends the result.
export const handle = (fn, message = "OK", status = 200) => async (req, res, next) => {
  try {
    if (req.params.id !== undefined && !objectId.safeParse(req.params.id).success) throw new ApiError(400, "Invalid id");
    const data = await fn(req.ctx, req, res);
    if (!res.headersSent) sendResponse(res, status, message, data ?? null);
  } catch (error) { next(error); }
};

// Money and stock changes run inside one transaction. transactionAsyncLocalStorage
// (set in config/database.js) attaches the session to every query made inside.
export const inTransaction = (fn) => (mongoose.transactionAsyncLocalStorage?.getStore()?.session ? fn() : mongoose.connection.transaction(fn));
