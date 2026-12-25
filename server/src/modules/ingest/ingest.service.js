import { createHash, randomBytes } from "node:crypto";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { systemContext } from "../../core/context.js";
import { assertRefs } from "../../core/refs.js";
import { Machine } from "../machine/machine.model.js";
import { setStatus } from "../machine/machine.service.js";
import { ApiKey, MachineReading } from "./ingest.model.js";

const hash = (k) => createHash("sha256").update(k).digest("hex");
export const list = (ctx) => ApiKey.find(ctx.where({})).select("-keyHash").sort("-createdAt").lean();
export const create = async (ctx, d) => {
  await assertRefs(ctx, ApiKey, d);
  const key = `emb_${randomBytes(32).toString("base64url")}`;
  const doc = await new ApiKey({ ...d, businessId: ctx.businessId, createdBy: ctx.userId, keyHash: hash(key), hint: `…${key.slice(-4)}` }).save();
  await audit(ctx, "create", "ApiKey", null, doc);
  return { _id: doc._id, name: doc.name, key }; // shown once; only the hash is kept
};
export const revoke = async (ctx, id) => {
  const doc = await ApiKey.findOneAndUpdate(ctx.where({ _id: id }), { revokedAt: new Date() }, { returnDocument: "after" });
  if (!doc) throw new ApiError(404, "Record not found");
  await audit(ctx, "revoke", "ApiKey", null, doc);
  return { ok: true };
};
export const readings = (ctx) => MachineReading.find(ctx.where({})).sort("-at").limit(100).populate({ path: "machineId", select: "code name", match: { businessId: ctx.businessId } }).lean();
export const authenticate = async (req, res, next) => {
  try {
    const raw = req.get("x-api-key") || "";
    const key = /^emb_[\w-]{43}$/.test(raw) && (await ApiKey.findOneAndUpdate({ keyHash: hash(raw), revokedAt: null }, { lastUsedAt: new Date() }).setOptions({ crossTenant: true }).lean());
    if (!key) throw new ApiError(401, "The API key is not valid", { code: "INVALID_KEY" });
    req.apiKey = key;
    req.ctx = await systemContext(key.businessId);
    next();
  } catch (e) { next(e); }
};
export const ingest = async (ctx, key, events) => {
  const machines = await Machine.find(ctx.where({ archived: false, code: { $in: events.map((e) => e.machine) }, ...(key.machineIds.length && { _id: { $in: key.machineIds } }) })).select("code status").lean();
  const by = new Map(machines.map((m) => [m.code, m])), out = { accepted: 0, duplicates: 0, rejected: [] };
  for (const e of [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const m = by.get(e.machine);
    if (!m) { out.rejected.push({ eventId: e.eventId, message: "Unknown machine" }); continue; }
    if (Date.parse(e.at) > Date.now() + 5 * 60000) { out.rejected.push({ eventId: e.eventId, message: "The time is in the future" }); continue; }
    try { await new MachineReading({ ...e, machineId: m._id, keyId: key._id, businessId: ctx.businessId }).save(); out.accepted++; } catch (err) { if (err.code !== 11000) throw err; out.duplicates++; continue; }
    if (e.type === "status" && key.applyStatus && m.status !== e.status) { await setStatus(ctx, m._id, { status: e.status, note: key.name }, "api"); m.status = e.status; }
  }
  return out;
};
