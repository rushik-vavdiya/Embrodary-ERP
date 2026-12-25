import { createHash, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { inTransaction } from "../../core/context.js";
import { nextCode } from "../../core/counter.js";
import { crudService } from "../../core/crud.js";
import { bytesOf } from "../../core/model.js";
import { runTask } from "../../core/pool.js";
import { assertRefs } from "../../core/refs.js";
import { Business } from "../business/business.model.js";
import { notify } from "../notification/notification.service.js";
import { Design, DesignVersion, StitchFile } from "./design.model.js";

const zip = async (doc) => promisify(gzip)(JSON.stringify(doc));
const unzip = async (data) => JSON.parse((await promisify(gunzip)(bytesOf(data), { maxOutputLength: 64 * 1024 * 1024 })).toString());
const hash = (s) => createHash("sha256").update(s).digest("hex");
const EMPTY = { version: 1, frame: { width: 200, height: 200 }, settings: {}, objects: [] };
const light = "-data -share.hash";

export const designs = crudService(Design, { search: ["name", "code", "tags", "notes"], filters: ["status", "partyId", "productType", "fabricType"], populate: ["partyId"], sort: "-updatedAt", listSelect: `${light} -comments -warnings`,
  view: (ctx, d) => { delete d.data; if (d.share) d.share = { active: !!d.share.expiresAt && d.share.expiresAt > new Date(), expiresAt: d.share.expiresAt }; return d; } });
const clean = (d) => { const o = d.toObject(); delete o.data; delete o.share?.hash; return o; };

const measure = async (ctx, doc) => {
  const p = ctx.settings.production, r = await runTask("stats", { doc, rpm: ctx.settings.costDefaults.rpm });
  return { stats: { ...r.stats, minutes: +(r.time.sewingMinutes + (r.stats.colorChanges * p.colorChangeSec + r.stats.trims * p.trimSec) / 60).toFixed(1) }, colors: r.colors, warnings: r.warnings, thumb: r.thumb };
};
export const create = async (ctx, { doc = EMPTY, ...meta }, imported) => {
  const facts = imported || (await measure(ctx, doc)), data = await zip(doc);
  return inTransaction(async () => {
    await assertRefs(ctx, Design, meta);
    const d = await new Design({ ...meta, code: meta.code || (await nextCode(ctx, "D")), data, ...facts, imported: doc.imported?.format, businessId: ctx.businessId, createdBy: ctx.userId }).save();
    await new DesignVersion({ businessId: ctx.businessId, createdBy: ctx.userId, designId: d._id, no: 1, note: imported ? "Imported file" : "First version", by: ctx.user.name, data, ...facts }).save();
    await audit(ctx, "create", "Design", null, clean(d));
    return clean(d);
  });
};
export const importFile = async (ctx, file, meta) => {
  const format = file.originalname.toLowerCase().split(".").pop();
  const r = await runTask("import", { bytes: file.buffer, format });
  const p = ctx.settings.production, minutes = +(r.stats.stitches / ctx.settings.costDefaults.rpm + (r.stats.colorChanges * p.colorChangeSec + r.stats.trims * p.trimSec) / 60).toFixed(1);
  return create(ctx, { ...meta, name: meta.name || file.originalname.replace(/\.\w+$/, "").slice(0, 100), doc: r.doc }, { stats: { ...r.stats, minutes }, colors: r.colors, warnings: [], thumb: r.thumb });
};
export const open = async (ctx, id) => { const d = await designs.find(ctx, id); return { doc: await unzip(d.data), revision: d.revision, status: d.status, version: d.version, name: d.name, code: d.code }; };
// Autosave. The revision stops two open windows from overwriting each other.
export const saveDoc = async (ctx, id, { doc, revision }) => {
  const d = await designs.find(ctx, id);
  if (d.status === "approved") throw new ApiError(409, "This design is approved. Start a new version to change it.", { code: "DESIGN_LOCKED" });
  if (d.revision !== revision) throw new ApiError(409, "This design was changed in another window. Reload it to continue.", { code: "STALE" });
  const facts = await measure(ctx, doc);
  const saved = await Design.findOneAndUpdate(ctx.where({ _id: id, revision, status: { $ne: "approved" } }), { data: await zip(doc), revision: revision + 1, ...facts }, { returnDocument: "after" });
  if (!saved) throw new ApiError(409, "This design was changed in another window. Reload it to continue.", { code: "STALE" });
  return { revision: saved.revision, stats: saved.stats, warnings: saved.warnings };
};
export const versions = (ctx, id) => DesignVersion.find(ctx.where({ designId: id })).select("-data").sort("-no").lean();
export const saveVersion = (ctx, id, note) => inTransaction(async () => {
  const d = await designs.find(ctx, id), before = clean(d);
  const no = ((await DesignVersion.findOne(ctx.where({ designId: id })).sort("-no").select("no").lean())?.no || 0) + 1;
  const v = await new DesignVersion({ businessId: ctx.businessId, createdBy: ctx.userId, designId: id, no, note, by: ctx.user.name, data: d.data, stats: d.stats, colors: d.colors, thumb: d.thumb }).save();
  // An approved design becomes an editable draft again; the approved one stays in the history
  d.set({ version: no, ...(d.status === "approved" && { status: "draft", approvedBy: "", approvedAt: undefined }) });
  await d.save();
  await audit(ctx, "version", "Design", before, clean(d));
  return { no: v.no, status: d.status };
});
export const restoreVersion = (ctx, id, no) => inTransaction(async () => {
  const d = await designs.find(ctx, id), v = await DesignVersion.findOne(ctx.where({ designId: id, no }));
  if (!v) throw new ApiError(404, "Record not found");
  if (d.status === "approved") throw new ApiError(409, "This design is approved. Start a new version to change it.", { code: "DESIGN_LOCKED" });
  d.set({ data: v.data, stats: v.stats, colors: v.colors, thumb: v.thumb, revision: d.revision + 1 });
  await d.save();
  await audit(ctx, "restore_version", "Design", null, { _id: d._id, code: d.code, version: no });
  return { revision: d.revision };
});
const STATUS = { approve: "approved", changes: "changes_requested", submit: "in_review" };
const applyDecision = (d, { decision, text, by, fromCustomer }) => {
  if (decision === "approve" && !d.stats?.stitches) throw new ApiError(409, "The design has no stitches");
  if (STATUS[decision]) d.status = STATUS[decision];
  if (decision === "approve") d.set({ approvedBy: by, approvedAt: new Date() });
  d.comments.push({ by, text, version: d.version, fromCustomer, decision });
};
export const decide = (ctx, id, { decision, text }) => inTransaction(async () => {
  const d = await designs.find(ctx, id), before = clean(d);
  if (decision === "approve" && !ctx.can("designs", "approve")) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" });
  if (d.status === "approved" && decision !== "comment") throw new ApiError(409, "This design is approved. Start a new version to change it.", { code: "DESIGN_LOCKED" });
  applyDecision(d, { decision, text, by: ctx.user.name, fromCustomer: false });
  await d.save();
  await audit(ctx, decision, "Design", before, clean(d));
  return clean(d);
});

// ---- Files ----
export const exportFile = async (ctx, id, format) => {
  const d = await designs.find(ctx, id), doc = await unzip(d.data), base = `${d.code}-v${d.version}`.replace(/[^\w-]+/g, "_");
  let bytes;
  if (format === "json") bytes = Buffer.from(JSON.stringify({ app: "embroidery-studio", name: d.name, code: d.code, doc }));
  else {
    // The worker decodes its own output again and refuses to return a file that differs
    const r = await runTask("export", { doc, format, name: d.code });
    if (r.warnings.some((w) => w.code === "OUT_OF_FRAME")) throw new ApiError(422, "Some stitches are outside the frame. Move or resize the design first.", { code: "OUT_OF_FRAME" });
    bytes = Buffer.from(r.bytes);
  }
  const file = await new StitchFile({ businessId: ctx.businessId, createdBy: ctx.userId, designId: d._id, version: d.version, format, name: `${base}.${format}`, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"), stitches: d.stats?.stitches, by: ctx.user.name, data: bytes }).save();
  await audit(ctx, "export", "Design", null, { _id: d._id, code: d.code, format });
  return file;
};
export const files = (ctx, id) => StitchFile.find(ctx.where({ designId: id })).select("-data").sort("-createdAt").limit(100).lean();
export const readFile = async (ctx, id) => { const f = await StitchFile.findOne(ctx.where({ _id: id })); if (!f) throw new ApiError(404, "Record not found"); return f; };

// ---- Customer approval link. Only the hash of the secret is stored. ----
export const share = async (ctx, id, days) => {
  const d = await designs.find(ctx, id), token = randomBytes(24).toString("base64url");
  if (!d.stats?.stitches) throw new ApiError(409, "The design has no stitches");
  d.share = { hash: hash(token), expiresAt: new Date(Date.now() + days * 86400000) };
  if (d.status !== "approved") d.status = "in_review";
  await d.save();
  await audit(ctx, "share", "Design", null, { _id: d._id, code: d.code, expiresAt: d.share.expiresAt });
  return { url: `${env.FRONTEND_URL}/approve/${token}`, expiresAt: d.share.expiresAt };
};
export const unshare = async (ctx, id) => { const d = await designs.find(ctx, id); d.share = undefined; await d.save(); await audit(ctx, "unshare", "Design", null, { _id: d._id, code: d.code }); return { ok: true }; };
const byToken = async (token) => {
  const d = /^[\w-]{32}$/.test(token) ? await Design.findOne({ "share.hash": hash(token), "share.expiresAt": { $gt: new Date() } }).setOptions({ crossTenant: true }) : null;
  if (!d) throw new ApiError(404, "This link is not valid any more. Ask for a new one.");
  return d;
};
export const publicView = async (token) => {
  const d = await byToken(token), biz = await Business.findById(d.businessId).select("name isActive").lean();
  if (!biz?.isActive) throw new ApiError(404, "This link is not valid any more. Ask for a new one.");
  const { thumb } = await runTask("stats", { doc: await unzip(d.data), rpm: 750, points: 12000 });
  return { business: biz.name, name: d.name, code: d.code, version: d.version, status: d.status, stitches: d.stats.stitches, width: d.stats.width, height: d.stats.height, colors: d.colors.map((c) => ({ hex: c.hex, name: c.name, code: c.code })), thumb, comments: d.comments.filter((c) => c.text).map(({ by, at, text, fromCustomer, version }) => ({ by, at, text, fromCustomer, version })) };
};
export const respond = async (token, { name, decision, text }) => {
  const d = await byToken(token);
  if (d.status === "approved") throw new ApiError(409, "This design is already approved");
  if (d.comments.length > 200) throw new ApiError(409, "Too many comments");
  applyDecision(d, { decision, text, by: name, fromCustomer: true });
  await d.save();
  const { systemContext } = await import("../../core/context.js"), ctx = await systemContext(d.businessId);
  await audit({ ...ctx, user: { name: `${name} (customer)` } }, decision, "Design", null, { _id: d._id, code: d.code, status: d.status });
  await notify(ctx, { type: "design_response", key: decision === "approve" ? "{{name}} approved the design {{design}}" : "{{name}} commented on the design {{design}}", params: { name, design: d.name }, link: `/designs/${d._id}`, severity: decision === "approve" ? "success" : "info" });
  return { status: d.status };
};
