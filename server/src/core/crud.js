import { Router } from "express";
import { ApiError } from "../utils/ApiError.js";
import { validate } from "../middlewares/validate.middleware.js";
import { can, handle, inTransaction } from "./context.js";
import { audit } from "./audit.js";
import { nextCode } from "./counter.js";
import { assertRefs, pop } from "./refs.js";
import { escapeRegex, listQuery, objectId, parse, z } from "./validation.js";
import { changed } from "./realtime.js";
import { sendTable } from "./table.js";

// Standard service for a business collection. Modules with real rules pass hooks or
// write their own functions and reuse only list/get.
export const crudService = (Model, options) => {
  const { search = ["name", "code"], filters = [], populate = [], sort = "-createdAt", codePrefix, dateField, hooks = {}, branch = false, view } = options;
  const entity = Model.modelName;
  const show = (ctx, doc) => (view ? view(ctx, doc) : doc);

  const filterFor = (ctx, query) => {
    const { q, from, to, archived } = parse(listQuery, query);
    const where = ctx.where({ archived: archived === "true" }, branch && "branchId");
    for (const key of filters) {
      const v = query[key];
      if (typeof v !== "string" || v === "") continue;
      const type = Model.schema.path(key)?.instance;
      const list = v.split(",").slice(0, 50);
      if (type === "ObjectId" && list.some((x) => !objectId.safeParse(x).success)) throw new ApiError(400, "Invalid id");
      const cond = type === "Boolean" ? v === "true" : list.length > 1 ? { $in: list } : v;
      if (key === "branchId" && where.branchId) where.$and = [{ branchId: cond }]; else where[key] = cond;
    }
    if (q.trim()) where.$or = search.map((f) => ({ [f]: new RegExp(escapeRegex(q.trim()), "i") }));
    if (dateField && (from || to)) where[dateField] = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
    hooks.filter?.(ctx, where, query);
    return where;
  };
  const list = async (ctx, query) => {
    const { page, limit, sort: by } = parse(listQuery, query);
    const where = filterFor(ctx, query);
    const [items, total] = await Promise.all([
      Model.find(where).sort(by || sort).skip((page - 1) * limit).limit(limit).populate(pop(ctx, ...populate)).select(options.listSelect || "").lean(),
      Model.countDocuments(where),
    ]);
    return { items: items.map((d) => show(ctx, d)), total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  };
  const find = async (ctx, id) => {
    const doc = await Model.findOne(ctx.where({ _id: id }, branch && "branchId"));
    if (!doc) throw new ApiError(404, "Record not found");
    return doc;
  };
  const get = async (ctx, id) => {
    const doc = await Model.findOne(ctx.where({ _id: id }, branch && "branchId")).populate(pop(ctx, ...populate)).lean();
    if (!doc) throw new ApiError(404, "Record not found");
    return show(ctx, doc);
  };
  const create = (ctx, data) => inTransaction(async () => {
    if (branch) ctx.checkBranch(data.branchId);
    const body = { ...data };
    await assertRefs(ctx, Model, body);
    if (codePrefix && !body.code) body.code = await nextCode(ctx, codePrefix);
    await hooks.beforeCreate?.(ctx, body);
    const doc = await new Model({ ...body, businessId: ctx.businessId, createdBy: ctx.userId }).save();
    await hooks.afterCreate?.(ctx, doc, data);
    await audit(ctx, "create", entity, null, doc);
    return doc;
  });
  const update = (ctx, id, data) => inTransaction(async () => {
    const doc = await find(ctx, id);
    if (branch) ctx.checkBranch(data.branchId);
    const before = doc.toObject();
    await assertRefs(ctx, Model, data);
    await hooks.beforeUpdate?.(ctx, doc, data);
    doc.set(data);
    await doc.save();
    await hooks.afterUpdate?.(ctx, doc, before);
    await audit(ctx, "update", entity, before, doc);
    return doc;
  });
  // "Delete" archives: history that points to the record keeps working
  const setArchived = (ctx, id, archived) => inTransaction(async () => {
    const doc = await find(ctx, id);
    if (archived) await hooks.beforeArchive?.(ctx, doc);
    doc.archived = archived;
    await doc.save();
    await audit(ctx, archived ? "archive" : "restore", entity, { _id: doc._id, archived: !archived }, doc);
    return doc;
  });
  const bulk = async (ctx, { ids, action }) => {
    let done = 0;
    const failed = [];
    for (const id of ids) try { await setArchived(ctx, id, action === "archive"); done++; } catch (e) { failed.push({ id, message: e.message }); }
    return { done, failed };
  };
  return { list, get, find, create, update, setArchived, bulk, filterFor, entity };
};

export const crudController = (service, { columns, title } = {}) => ({
  list: handle((ctx, req) => service.list(ctx, req.query)),
  get: handle((ctx, req) => service.get(ctx, req.params.id)),
  create: handle(async (ctx, req) => { const d = await service.create(ctx, req.body); changed(ctx); return d; }, "Saved", 201),
  update: handle(async (ctx, req) => { const d = await service.update(ctx, req.params.id, req.body); changed(ctx); return d; }, "Saved"),
  archive: handle(async (ctx, req) => { const d = await service.setArchived(ctx, req.params.id, true); changed(ctx); return d; }, "Archived"),
  restore: handle(async (ctx, req) => { const d = await service.setArchived(ctx, req.params.id, false); changed(ctx); return d; }, "Restored"),
  bulk: handle(async (ctx, req) => { const d = await service.bulk(ctx, req.body); changed(ctx); return d; }, "Done"),
  export: handle(async (ctx, req, res) => {
    const { items } = await service.list(ctx, { ...req.query, limit: "500", page: "1" });
    const rows = items.slice();
    for (let page = 2; rows.length < 20000; page++) { const more = await service.list(ctx, { ...req.query, limit: "500", page: String(page) }); if (page > more.pages) break; rows.push(...more.items); }
    await sendTable(ctx, res, { title: title || service.entity, columns, rows }, req.query.format);
  }),
});

const bulkSchema = z.object({ ids: z.array(objectId).min(1).max(200), action: z.enum(["archive", "restore"]) });

export const crudRoutes = (module, controller, { create, update }, { extra } = {}) => {
  const router = Router();
  extra?.(router); // fixed paths first, so "/summary" is not read as an id
  router.get("/", can(module, "view"), controller.list);
  router.get("/export", can(module, "export"), controller.export);
  router.post("/bulk", can(module, "delete"), validate(bulkSchema), controller.bulk);
  if (create) router.post("/", can(module, "create"), validate(create), controller.create);
  router.get("/:id", can(module, "view"), controller.get);
  if (update) router.patch("/:id", can(module, "edit"), validate(update), controller.update);
  router.delete("/:id", can(module, "delete"), controller.archive);
  router.post("/:id/restore", can(module, "delete"), controller.restore);
  return router;
};
