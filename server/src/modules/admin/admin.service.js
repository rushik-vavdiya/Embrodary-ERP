import { ApiError } from "../../utils/ApiError.js";
import { User } from "../user/user.model.js";
import { Business } from "../business/business.model.js";
import { Session } from "../auth/session.model.js";
import { ROLES } from "../../config/roles.js";
import { escapeRegex, listQuery, parse } from "../../core/validation.js";
import { kickUser } from "../../core/realtime.js";

// The super admin runs the platform: accounts only, never a business's records.
export const getStats = async () => {
  const [businesses, activeBusinesses, users, blocked] = await Promise.all([Business.countDocuments(), Business.countDocuments({ isActive: true }), User.countDocuments(), User.countDocuments({ isActive: false })]);
  return { businesses, activeBusinesses, users, blocked };
};
export const listBusinesses = async (query) => {
  const { page, limit, q } = parse(listQuery, query);
  const filter = q ? { name: new RegExp(escapeRegex(q), "i") } : {};
  const [items, total] = await Promise.all([Business.find(filter).select("name city isActive isDemo createdAt").sort("-createdAt").skip((page - 1) * limit).limit(limit).lean(), Business.countDocuments(filter)]);
  const people = await User.aggregate([{ $match: { businessId: { $in: items.map((i) => i._id) } } }, { $group: { _id: "$businessId", n: { $sum: 1 }, owner: { $max: { $cond: [{ $eq: ["$role", ROLES.OWNER] }, "$email", null] } } } }]);
  const by = new Map(people.map((p) => [String(p._id), p]));
  return { items: items.map((b) => ({ ...b, users: by.get(String(b._id))?.n || 0, owner: by.get(String(b._id))?.owner || "" })), total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
};
export const setBusinessActive = async (id, isActive) => {
  const biz = await Business.findByIdAndUpdate(id, { isActive }, { returnDocument: "after" });
  if (!biz) throw new ApiError(404, "Record not found");
  if (!isActive) { const users = await User.find({ businessId: id }).select("_id").lean(); await Session.deleteMany({ user: { $in: users.map((u) => u._id) } }); users.forEach((u) => kickUser(u._id)); }
  return biz;
};
export const listUsers = async (query) => {
  const { page, limit, q } = parse(listQuery, query);
  const s = q && new RegExp(escapeRegex(q), "i");
  const filter = s ? { $or: [{ name: s }, { email: s }, { phone: s }] } : {};
  const [items, total] = await Promise.all([User.find(filter).select("name email phone role isActive lastLoginAt businessId").populate("businessId", "name").sort("-createdAt").skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(filter)]);
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
};
export const updateStatus = async (adminId, userId, isActive) => {
  if (String(adminId) === String(userId)) throw new ApiError(400, "You cannot change your own account here");
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, "User not found");
  user.isActive = isActive;
  await user.save();
  if (!isActive) { await Session.deleteMany({ user: user._id }); kickUser(user._id); }
  return user;
};
