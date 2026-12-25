import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { assertRefs, pop } from "../../core/refs.js";
import { escapeRegex, listQuery, parse } from "../../core/validation.js";
import { kickUser } from "../../core/realtime.js";
import { ROLES } from "../../config/roles.js";
import { Session } from "../auth/session.model.js";
import { User } from "../user/user.model.js";
import { Employee } from "../hr/hr.model.js";

const strip = (u) => { const o = u.toObject ? u.toObject() : { ...u }; delete o.password; return o; };
export const list = async (ctx, query) => {
  const { page, limit, q } = parse(listQuery, query);
  const s = q && new RegExp(escapeRegex(q), "i");
  const where = { businessId: ctx.businessId, ...(s && { $or: [{ name: s }, { email: s }, { phone: s }] }) };
  const [items, total] = await Promise.all([User.find(where).select("name email phone role isActive branchIds employeeId lastLoginAt mustChangePassword").populate(pop(ctx, "employeeId", "branchIds")).sort("name").skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(where)]);
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
};
const find = async (ctx, id) => {
  const user = await User.findOne({ _id: id, businessId: ctx.businessId });
  if (!user) throw new ApiError(404, "User not found");
  if (user.role === ROLES.OWNER) throw new ApiError(400, "The owner account is changed from the profile page");
  if (String(user._id) === String(ctx.userId)) throw new ApiError(400, "You cannot change your own account here");
  return user;
};
const taken = async (data, id) => {
  for (const field of ["phone", "email"]) if (data[field] && (await User.exists({ [field]: data[field], ...(id && { _id: { $ne: id } }) }))) throw new ApiError(409, `This ${field} is already registered`, { errors: [{ field, message: `This ${field} is already registered` }] });
};
const linkEmployee = async (ctx, user) => {
  await Employee.updateMany({ businessId: ctx.businessId, userId: user._id }, { $unset: { userId: 1 } });
  if (user.employeeId) await Employee.updateOne({ businessId: ctx.businessId, _id: user.employeeId }, { userId: user._id });
};
export const create = (ctx, data) => inTransaction(async () => {
  await taken(data);
  await assertRefs(ctx, User, data);
  const user = await new User({ ...data, businessId: ctx.businessId, mustChangePassword: true, isEmailVerified: false }).save();
  await linkEmployee(ctx, user);
  await audit(ctx, "create", "User", null, strip(user));
  return strip(user);
});
export const update = async (ctx, id, data) => {
  const user = await inTransaction(async () => {
    const doc = await find(ctx, id);
    const before = strip(doc);
    await taken(data, doc._id);
    await assertRefs(ctx, User, data);
    doc.set(data);
    await doc.save();
    await linkEmployee(ctx, doc);
    // A new role or a block takes effect at once
    if (before.role !== doc.role || !doc.isActive) await Session.deleteMany({ user: doc._id });
    await audit(ctx, "update", "User", before, strip(doc));
    return doc;
  });
  if (!user.isActive || data.role) kickUser(user._id);
  return strip(user);
};
export const resetPassword = (ctx, id, password) => inTransaction(async () => {
  const user = await find(ctx, id);
  user.password = password;
  user.mustChangePassword = true;
  await user.save();
  await Session.deleteMany({ user: user._id });
  await audit(ctx, "reset_password", "User", null, { _id: user._id, name: user.name });
  return strip(user);
});
