import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { crudService } from "../../core/crud.js";
import { DEFAULT_PERMISSIONS, EDITABLE_ROLES, ACTIONS, MODULES } from "../../config/permissions.js";
import { Branch, Business, BusinessSettings, RolePermission } from "./business.model.js";
import { LibraryItem } from "../library/library.model.js";
import { libraryPresets } from "../library/library.presets.js";
import { Account } from "../finance/finance.model.js";
import { Warehouse } from "../inventory/inventory.model.js";
import { Shift } from "../hr/hr.model.js";

export const branches = crudService(Branch, {
  sort: "name",
  hooks: { beforeArchive: (ctx, doc) => { if (doc.isDefault) throw new ApiError(400, "The main branch cannot be archived"); } },
});

// Called inside the sign-up transaction: a new business starts ready to use
export const createBusiness = async (data) => {
  const biz = await new Business(data).save();
  const businessId = biz._id;
  await new BusinessSettings({ businessId }).save();
  const branch = await new Branch({ businessId, name: "Main", isDefault: true }).save();
  await LibraryItem.insertMany(libraryPresets().map((p) => ({ ...p, businessId, isPreset: true })));
  await Account.insertMany([{ businessId, name: "Cash", type: "cash" }, { businessId, name: "Bank", type: "bank" }, { businessId, name: "UPI", type: "upi" }]);
  await new Warehouse({ businessId, name: "Main store", branchId: branch._id, isDefault: true }).save();
  await Shift.insertMany([{ businessId, name: "Day", start: "08:00", end: "20:00" }, { businessId, name: "Night", start: "20:00", end: "08:00" }]);
  return { business: biz, branch };
};

export const getProfile = async (ctx) => ({ business: ctx.business, settings: ctx.settings, permissions: ctx.perms, branches: await Branch.find(ctx.where({ archived: false }, "_id")).sort("name").lean() });

export const updateBusiness = (ctx, data) => inTransaction(async () => {
  const doc = await Business.findById(ctx.businessId);
  const before = doc.toObject();
  doc.set(data);
  await doc.save();
  await audit(ctx, "update", "Business", before, doc);
  return doc;
});
export const updateSettings = (ctx, data) => inTransaction(async () => {
  const doc = await BusinessSettings.findOne({ businessId: ctx.businessId });
  const before = doc.toObject();
  for (const [key, value] of Object.entries(data)) {
    doc[key] = Array.isArray(value) || typeof value !== "object" ? value : { ...doc[key], ...value };
    doc.markModified(key);
  }
  await doc.save();
  await audit(ctx, "update", "BusinessSettings", before, doc);
  return doc;
});

export const listPermissions = async (ctx) => {
  const saved = await RolePermission.find({ businessId: ctx.businessId }).lean();
  return { modules: MODULES, actions: ACTIONS, roles: EDITABLE_ROLES.map((role) => ({ role, permissions: saved.find((s) => s.role === role)?.permissions || DEFAULT_PERMISSIONS[role] })) };
};
export const savePermissions = (ctx, { role, permissions }) => inTransaction(async () => {
  const before = await RolePermission.findOne({ businessId: ctx.businessId, role }).lean();
  // Any action needs "view" as well
  const clean = Object.fromEntries(MODULES.map((m) => { const a = new Set(permissions[m] || []); if (a.size) a.add("view"); return [m, [...a]]; }));
  const doc = await RolePermission.findOneAndUpdate({ businessId: ctx.businessId, role }, { permissions: clean }, { upsert: true, returnDocument: "after" });
  await audit(ctx, "update", "RolePermission", { permissions: before?.permissions || DEFAULT_PERMISSIONS[role] }, doc);
  return doc;
});
export const resetPermissions = (ctx, role) => inTransaction(async () => {
  if (!EDITABLE_ROLES.includes(role)) throw new ApiError(400, "Invalid data");
  await RolePermission.deleteOne({ businessId: ctx.businessId, role });
  await audit(ctx, "update", "RolePermission", null, { role, permissions: DEFAULT_PERMISSIONS[role] });
  return { role, permissions: DEFAULT_PERMISSIONS[role] };
});
