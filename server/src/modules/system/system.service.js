import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../core/audit.js";
import { AuditLog } from "../../core/audit.model.js";
import { inTransaction } from "../../core/context.js";
import { crudService } from "../../core/crud.js";
import { mongoose, tenantModels } from "../../core/model.js";
import { escapeRegex } from "../../core/validation.js";
import { Challan } from "../challan/challan.model.js";
import { Design } from "../design/design.model.js";
import { Invoice } from "../finance/finance.model.js";
import { Employee } from "../hr/hr.model.js";
import { InventoryItem } from "../inventory/inventory.model.js";
import { Machine } from "../machine/machine.model.js";
import { ProductionOrder, Quotation } from "../order/order.model.js";
import { Party } from "../party/party.model.js";

export const auditLog = crudService(AuditLog, { search: ["label", "userName", "entity", "action"], filters: ["entity", "action", "userId", "entityId"], hooks: { filter: (ctx, where, q) => { delete where.archived; if (q.day) where.createdAt = { $gte: new Date(`${q.day}T00:00:00Z`), $lt: new Date(+new Date(`${q.day}T00:00:00Z`) + 86400000) }; } } });

const TARGETS = [
  [ProductionOrder, "orders", ["number", "customerRef"], "/orders/", "number", "stage", "branchId"], [Quotation, "quotations", ["number", "prospect.name"], "/quotations/", "number", "status", "branchId"], [Invoice, "invoices", ["number", "party.name"], "/invoices/", "number", "status", "branchId"], [Challan, "challans", ["number", "party.name"], "/challans/", "number", "kind", "branchId"],
  [Party, "parties", ["name", "code", "phone"], "/parties/", "name"], [Design, "designs", ["name", "code"], "/designs/", "name", "status"], [Machine, "machines", ["name", "code"], "/machines/", "name", "status", "branchId"], [Employee, "employees", ["name", "code", "phone"], "/employees/", "name", undefined, "branchId"], [InventoryItem, "inventory", ["name", "code", "shade"], "/inventory/", "name", "category"],
];
export const search = async (ctx, q) => {
  const text = String(q || "").trim().slice(0, 60);
  if (text.length < 2) return [];
  const rx = new RegExp(escapeRegex(text), "i");
  const found = await Promise.all(TARGETS.filter(([, m]) => ctx.can(m)).map(async ([Model, module, fields, link, title, sub, branch]) => (await Model.find(ctx.where({ $or: fields.map((f) => ({ [f]: rx })), archived: false }, branch)).select(`${title} code ${sub || ""} party.name`).limit(5).lean()).map((d) => ({ _id: d._id, module, title: d[title] || "—", subtitle: d.party?.name || (title === "name" ? d.code : ""), status: sub && d[sub], link: `${link}${d._id}` }))));
  return found.flat();
};

// ---- Backup and restore ----
const { EJSON } = mongoose.mongo.BSON;
const SKIPPED = ["AuditLog", "IdempotencyKey", "Notification", "ApiKey"]; // logs stay; keys are secrets
const included = () => tenantModels.filter((n) => !SKIPPED.includes(n));
export const backup = async (ctx) => {
  const collections = {};
  for (const name of included()) collections[name] = await mongoose.model(name).find({ businessId: ctx.businessId }).lean();
  const body = EJSON.stringify({ app: "surat-embroidery-erp", format: 1, createdAt: new Date(), business: ctx.business.name, collections });
  await audit(ctx, "backup", "Business", null, { _id: ctx.businessId, name: ctx.business.name });
  return promisify(gzip)(body);
};
const readBackup = async (file) => {
  try {
    const text = /\.gz$/i.test(file.originalname) ? (await promisify(gunzip)(file.buffer, { maxOutputLength: 512 * 1024 * 1024 })).toString() : file.buffer.toString();
    const data = EJSON.parse(text);
    if (data.app !== "surat-embroidery-erp" || data.format !== 1 || typeof data.collections !== "object") throw new Error("format");
    return data;
  } catch { throw new ApiError(400, "This is not a backup file of this app"); }
};
const known = (data) => included().filter((n) => Array.isArray(data.collections[n]));
export const previewBackup = async (ctx, file) => {
  const data = await readBackup(file);
  const rows = [];
  for (const n of included()) rows.push({ name: n, inFile: data.collections[n]?.length || 0, now: await mongoose.model(n).countDocuments({ businessId: ctx.businessId }) });
  return { business: data.business, createdAt: data.createdAt, rows: rows.filter((r) => r.inFile || r.now) };
};
// All or nothing: if one record is wrong the business keeps the data it had
export const restore = async (ctx, file, confirm) => {
  if (confirm !== ctx.business.name) throw new ApiError(400, "Type the business name exactly to confirm");
  const data = await readBackup(file), docs = new Map();
  for (const n of known(data)) {
    const Model = mongoose.model(n);
    docs.set(n, data.collections[n].map((raw) => {
      const d = new Model({ ...raw, businessId: ctx.businessId });
      if (d.validateSync()) throw new ApiError(400, "The backup has a record that is not valid: {{name}}", { params: { name: n } });
      return d;
    }));
  }
  if (!docs.get("BusinessSettings")?.length) throw new ApiError(400, "This is not a backup file of this app");
  await inTransaction(async () => {
    for (const n of included()) await mongoose.model(n).deleteMany({ businessId: ctx.businessId });
    for (const [n, list] of docs) for (let i = 0; i < list.length; i += 500) await mongoose.model(n).insertMany(list.slice(i, i + 500), { timestamps: false });
    await audit(ctx, "restore", "Business", null, { _id: ctx.businessId, name: ctx.business.name, from: data.createdAt });
  });
  return { restored: [...docs.values()].reduce((s, l) => s + l.length, 0) };
};
