import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { ApiError } from "../../utils/ApiError.js";
import { t } from "../../core/i18n.js";
import { LANGUAGES } from "../../../../shared/i18n/index.js";
import { employee as employeeSchema } from "../hr/hr.validation.js";
import { WAGE_TYPES } from "../hr/hr.model.js";
import { employees } from "../hr/hr.service.js";
import { ITEM_CATEGORIES } from "../inventory/inventory.model.js";
import { items } from "../inventory/inventory.service.js";
import { item as itemSchema } from "../inventory/inventory.validation.js";
import { service as library } from "../library/library.service.js";
import { LIBRARY_TYPES } from "../library/library.types.js";
import { createSchema as librarySchema } from "../library/library.validation.js";
import { machines } from "../machine/machine.service.js";
import { machine as machineSchema } from "../machine/machine.validation.js";
import { PARTY_KINDS } from "../party/party.model.js";
import { parties } from "../party/party.service.js";
import { createParty } from "../party/party.validation.js";

const f = (key, label, type = "text", extra = {}) => ({ key, label, type, ...extra });
const one = (list) => ({ options: list });
const DEFS = {
  parties: { module: "parties", label: "Parties", service: parties, schema: createParty, fields: [f("name", "Name"), f("code", "Code"), f("kinds", "Type", "list", one(PARTY_KINDS)), f("contact", "Contact person"), f("phone", "Phone"), f("email", "Email"), f("gstin", "GSTIN"), f("address", "Address"), f("city", "City"), f("state", "State"), f("pincode", "PIN code"), f("paymentTerms", "Payment terms (days)", "number"), f("creditLimit", "Credit limit", "money"), f("openingBalance", "Opening balance", "money")] },
  items: { module: "inventory", label: "Inventory items", service: items, schema: itemSchema, fields: [f("name", "Name"), f("code", "Code"), f("category", "Category", "code", one(ITEM_CATEGORIES)), f("unit", "Unit"), f("shade", "Shade code"), f("hex", "Colour"), f("minStock", "Minimum stock", "number"), f("reorderQty", "Reorder quantity", "number"), f("hsn", "HSN / SAC"), f("taxRate", "Tax rate", "number")] },
  employees: { module: "employees", label: "Employees", service: employees, schema: employeeSchema, fields: [f("name", "Name"), f("code", "Code"), f("phone", "Phone"), f("designation", "Designation"), f("joiningDay", "Joining date", "date"), f("wageType", "Wage type", "code", one(WAGE_TYPES)), f("wageRate", "Wage rate", "money"), f("skills", "Skills", "words")] },
  machines: { module: "machines", label: "Machines", service: machines, schema: machineSchema, fields: [f("name", "Name"), f("code", "Code"), f("manufacturer", "Manufacturer"), f("model", "Model"), f("heads", "Heads", "number"), f("needles", "Needles", "number"), f("maxRpm", "Maximum RPM", "number"), f("safeRpm", "Safe RPM", "number"), f("areaWidth", "Area width (mm)", "number"), f("areaHeight", "Area height (mm)", "number"), f("price", "Price", "money"), f("purchaseDay", "Purchase date", "date"), f("powerKw", "Power (kW)", "number"), f("location", "Location")] },
};
const definition = (type) => {
  if (Object.hasOwn(DEFS, type)) return DEFS[type];
  const lib = type.startsWith("library:") && type.slice(8), def = lib && Object.hasOwn(LIBRARY_TYPES, lib) && LIBRARY_TYPES[lib];
  if (!def) throw new ApiError(400, "This list cannot be imported");
  return { module: "library", label: def.label, service: library, schema: librarySchema, fixed: { type: lib }, fields: [f("name", "Name"), f("code", "Code"), f("nameGu", "Name (Gujarati)"), f("nameHi", "Name (Hindi)"), ...def.fields.map((x) => f(`attrs.${x.key}`, x.label, { number: "number", money: "money", boolean: "boolean", select: "code" }[x.type] || "text", x.options && one(x.options)))] };
};
const allowed = (ctx, def) => { if (!ctx.can(def.module, "create")) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }); };

const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const plain = (v) => { if (v instanceof Date) return v; if (v && typeof v === "object") return v.richText ? v.richText.map((r) => r.text).join("") : v.result ?? v.text ?? ""; return v; };
const readSheet = async (file) => {
  const book = new ExcelJS.Workbook();
  try {
    if (/\.csv$/i.test(file.originalname)) await book.csv.read(Readable.from([file.buffer.toString("utf8").replace(/^\ufeff/, "")]), { map: (v) => v });
    else await book.xlsx.load(file.buffer);
  } catch { throw new ApiError(400, "This file could not be read"); }
  const sheet = book.worksheets[0];
  if (!sheet || sheet.rowCount < 2) throw new ApiError(400, "The file has no rows");
  if (sheet.rowCount > 5000) throw new ApiError(400, "Import at most 5,000 rows at a time");
  const rows = [];
  sheet.eachRow((r, no) => rows.push({ no, cells: Array.from({ length: Math.min(60, sheet.columnCount) }, (_, i) => plain(r.getCell(i + 1).value)) }));
  return rows;
};
const convert = (raw, field) => {
  const text = raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw ?? "").trim();
  if (text === "") return undefined;
  const number = () => { const v = Number(text.replace(/[₹,\s]/g, "")); return Number.isFinite(v) ? v : text; };
  if (field.type === "number") return number();
  if (field.type === "money") { const v = number(); return typeof v === "number" ? Math.round(v * 100) : v; }
  if (field.type === "boolean") return ["yes", "true", "1", "હા", "हाँ"].includes(norm(text));
  if (field.type === "words") return text.split(",").map((x) => x.trim()).filter(Boolean);
  if (field.type === "date") { const m = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : text; }
  const code = (x) => field.options.find((o) => norm(o) === norm(x) || norm(o.replace(/_/g, " ")) === norm(x) || LANGUAGES.some((l) => norm(t(l, o.charAt(0).toUpperCase() + o.slice(1).replace(/_/g, " "))) === norm(x))) || x;
  if (field.type === "code") return code(text);
  if (field.type === "list") return text.split(",").map(code);
  return text;
};
const inspect = async (ctx, def, file) => {
  const sheet = await readSheet(file);
  const match = (c, x) => norm(c) === norm(x.key) || norm(c) === norm(x.key.replace(/^attrs\./, "")) || LANGUAGES.some((l) => norm(c) === norm(t(l, x.label)));
  // A title row above the headings (as in our own exports) is skipped
  const at = sheet.slice(0, 5).findIndex((r) => r.cells.filter((c) => def.fields.some((x) => match(c, x))).length >= 1 && r.cells.some((c) => match(c, def.fields[0])));
  if (at < 0) throw new ApiError(400, "The heading row was not found. Download the sample file and use its headings.");
  const cols = sheet[at].cells.map((c) => def.fields.find((x) => match(c, x)));
  const used = new Set((await def.service.list(ctx, { limit: "500", ...(def.fixed || {}) })).items.map((d) => norm(d.code)));
  let page = 2; for (let more; (more = await def.service.list(ctx, { limit: "500", page: String(page), ...(def.fixed || {}) })).items.length && page <= more.pages; page++) more.items.forEach((d) => used.add(norm(d.code)));
  const rows = [];
  for (const { no, cells } of sheet.slice(at + 1)) {
    if (cells.every((c) => String(c ?? "").trim() === "")) continue;
    const data = { ...def.fixed };
    cells.forEach((c, i) => { const x = cols[i], v = x && convert(c, x); if (v === undefined) return; if (x.key.startsWith("attrs.")) (data.attrs ||= {})[x.key.slice(6)] = v; else data[x.key] = v; });
    const r = def.schema.safeParse(data), errors = r.success ? [] : r.error.issues.map((i) => ({ field: i.path.join("."), label: t(ctx.lang, def.fields.find((x) => x.key === i.path.join("."))?.label || String(i.path[0] || "")), message: t(ctx.lang, i.message) }));
    if (data.code && used.has(norm(data.code))) errors.push({ field: "code", label: t(ctx.lang, "Code"), message: t(ctx.lang, "This value is already used by another record") });
    else if (data.code) used.add(norm(data.code));
    rows.push({ row: no, data, clean: r.data, errors });
  }
  return rows;
};
export const types = (ctx) => [...Object.entries(DEFS), ...Object.keys(LIBRARY_TYPES).map((k) => [`library:${k}`, definition(`library:${k}`)])].filter(([, d]) => ctx.can(d.module, "create")).map(([key, d]) => ({ key, label: d.label, group: d.module, fields: d.fields.map(({ key: k, label }) => ({ key: k, label })) }));
export const preview = async (ctx, type, file) => {
  const def = definition(type); allowed(ctx, def);
  const rows = await inspect(ctx, def, file), bad = rows.filter((r) => r.errors.length);
  return { total: rows.length, valid: rows.length - bad.length, invalid: bad.length, errors: bad.slice(0, 1000).map(({ row, errors }) => ({ row, errors })), sample: rows.slice(0, 50).map(({ row, data, errors }) => ({ row, data, ok: !errors.length })), fields: def.fields.map(({ key, label, type: k }) => ({ key, label, type: k })) };
};
export const commit = async (ctx, type, file) => {
  const def = definition(type); allowed(ctx, def);
  let created = 0;
  const failed = [];
  for (const r of await inspect(ctx, def, file)) {
    if (r.errors.length) { failed.push({ row: r.row, errors: r.errors }); continue; }
    try { await def.service.create(ctx, r.clean); created++; } catch (e) { failed.push({ row: r.row, errors: [{ field: "", label: "", message: t(ctx.lang, e.code === 11000 ? "This value is already used by another record" : e.message, e.params) }] }); }
  }
  return { created, failed };
};
const SAMPLE = { number: 10, money: 125.5, date: "2026-04-01", boolean: "Yes" };
export const template = async (ctx, type) => {
  const def = definition(type); allowed(ctx, def);
  const book = new ExcelJS.Workbook(), sheet = book.addWorksheet("Import");
  sheet.addRow(def.fields.map((x) => t(ctx.lang, x.label))).font = { bold: true };
  sheet.addRow(def.fields.map((x) => (x.key === "name" ? "Sample" : x.options ? x.options[0] : x.type in SAMPLE && x.type !== "text" ? SAMPLE[x.type] : "")));
  sheet.columns.forEach((c) => { c.width = 20; });
  return Buffer.from(await book.xlsx.writeBuffer());
};
