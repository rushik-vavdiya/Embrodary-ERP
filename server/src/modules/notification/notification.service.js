import { randomUUID } from "node:crypto";
import { permissionsFor } from "../../core/context.js";
import { toUser } from "../../core/realtime.js";
import { t } from "../../core/i18n.js";
import { listQuery, parse } from "../../core/validation.js";
import { User } from "../user/user.model.js";
import { Notification } from "./notification.model.js";

// Alert type -> the module a person must be able to see to receive it
export const ALERTS = {
  breakdown: "machines", long_idle: "machines", maintenance_due: "maintenance", order_delay: "orders", order_complete: "orders", quality_reject: "quality", low_stock: "inventory",
  payment_due: "invoices", salary_due: "payroll", target_reached: "production", design_response: "designs",
};
export const notify = async (ctx, { type, key, params, link, severity = "info", dedupe }) => {
  const people = await User.find({ businessId: ctx.businessId, isActive: true, mutedAlerts: { $ne: type } }).select("role businessId").lean();
  const perms = new Map(), to = [];
  for (const u of people) {
    if (!perms.has(u.role)) perms.set(u.role, await permissionsFor(u));
    if (perms.get(u.role)[ALERTS[type]]?.includes("view")) to.push(u);
  }
  if (!to.length) return 0;
  const mark = dedupe || randomUUID(), expiresAt = new Date(Date.now() + 60 * 86400000);
  const r = await Notification.bulkWrite(to.map((u) => ({ updateOne: { filter: { businessId: ctx.businessId, userId: u._id, dedupe: mark }, update: { $setOnInsert: { type, key, params, link, severity, expiresAt } }, upsert: true } })));
  // Sent a moment later, so the caller's transaction is finished when the browser asks for it
  if (r.upsertedCount) setTimeout(() => to.forEach((u) => toUser(u._id, "notification", { type, severity })), 400).unref();
  return r.upsertedCount;
};
const show = (ctx, n) => ({ ...n, message: t(ctx.lang, n.key, n.params) });
export const list = async (ctx, query) => {
  const { page, limit } = parse(listQuery, query);
  const where = ctx.where({ userId: ctx.userId, ...(query.unread === "true" && { readAt: null }) });
  const [items, total, unread] = await Promise.all([Notification.find(where).sort("-createdAt").skip((page - 1) * limit).limit(limit).lean(), Notification.countDocuments(where), Notification.countDocuments(ctx.where({ userId: ctx.userId, readAt: null }))]);
  return { items: items.map((n) => show(ctx, n)), total, unread, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
};
export const markRead = async (ctx, ids) => { await Notification.updateMany(ctx.where({ userId: ctx.userId, readAt: null, ...(ids?.length && { _id: { $in: ids } }) }), { readAt: new Date() }); return { ok: true }; };
export const preferences = (ctx) => ({ types: Object.keys(ALERTS).filter((k) => ctx.can(ALERTS[k])), muted: ctx.user.mutedAlerts || [] });
export const savePreferences = async (ctx, muted) => { await User.updateOne({ _id: ctx.userId }, { mutedAlerts: muted }); return { types: Object.keys(ALERTS).filter((k) => ctx.can(ALERTS[k])), muted }; };
