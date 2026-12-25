import { AuditLog } from "./audit.model.js";

const SKIP = new Set(["_id", "__v", "updatedAt", "createdAt", "businessId", "createdBy", "password", "doc", "data", "keyHash"]);
const plain = (v) => (v?.toObject ? v.toObject({ depopulate: true }) : v);
const cut = (v) => { const s = JSON.stringify(v); return s === undefined ? undefined : s.length > 2000 ? `${s.slice(0, 2000)}…` : JSON.parse(s); };

// Saves only the fields that changed: { before: {status:"a"}, after: {status:"b"} }
export const audit = async (ctx, action, entity, before, after) => {
  const a = plain(before) || {}, b = plain(after) || {};
  const from = {}, to = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (SKIP.has(key)) continue;
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) { if (before) from[key] = cut(a[key]); if (after) to[key] = cut(b[key]); }
  }
  const doc = plain(after) || plain(before) || {};
  await new AuditLog({
    businessId: ctx.businessId, userId: ctx.userId, userName: ctx.user?.name || "System", action, entity, entityId: doc._id ? String(doc._id) : undefined,
    label: doc.number || doc.code || doc.name || "", before: from, after: to, ip: ctx.ip,
  }).save();
};
