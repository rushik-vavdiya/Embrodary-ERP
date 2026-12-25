import ExcelJS from "exceljs";
import { formatDate, formatMoney, formatNumber } from "../../../shared/format.js";
import { ApiError } from "../utils/ApiError.js";
import { label, t } from "./i18n.js";
import { tablePdf } from "../pdf/table.js";

// columns: [{ key: "partyId.name", label: "Customer", type: "text|money|number|date|status" }]
export const cell = (row, key) => key.split(".").reduce((v, k) => v?.[k], row);
export const display = (ctx, value, type) => {
  if (value === undefined || value === null || value === "") return "";
  if (type === "money") return formatMoney(value, { currency: ctx.business.currency });
  if (type === "number") return formatNumber(value);
  if (type === "percent") return `${formatNumber(value, 1)}%`;
  if (type === "date") return formatDate(value, { lang: ctx.lang, timeZone: ctx.tz });
  if (type === "datetime") return formatDate(value, { lang: ctx.lang, timeZone: ctx.tz, time: true });
  if (type === "status") return label(ctx.lang, value);
  return Array.isArray(value) ? value.join(", ") : String(value);
};
// A cell that starts with = + - @ could run as a formula when opened
const safe = (v) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
const raw = (ctx, value, type) => (type === "money" ? (value || 0) / 100 : type === "number" || type === "percent" ? Number(value || 0) : safe(display(ctx, value, type)));

const totalsOf = (columns, rows) => columns.map((c) => (c.total ? rows.reduce((s, r) => s + Number(cell(r, c.key) || 0), 0) : null));

export const toWorkbook = async (ctx, { title, columns, rows, subtitle }) => {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(t(ctx.lang, title).replace(/[\\/*?:[\]]/g, " ").slice(0, 31));
  sheet.addRow([`${ctx.business.name} — ${t(ctx.lang, title)}`]).font = { bold: true, size: 13 };
  if (subtitle) sheet.addRow([subtitle]);
  const head = sheet.addRow(columns.map((c) => t(ctx.lang, c.label)));
  head.font = { bold: true };
  head.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E5E4" } }; });
  rows.forEach((r) => sheet.addRow(columns.map((c) => raw(ctx, cell(r, c.key), c.type))));
  const totals = totalsOf(columns, rows);
  if (totals.some((v) => v !== null)) sheet.addRow(totals.map((v, i) => (v === null ? (i === 0 ? t(ctx.lang, "Total") : "") : columns[i].type === "money" ? v / 100 : v))).font = { bold: true };
  columns.forEach((c, i) => { const col = sheet.getColumn(i + 1); col.width = c.type === "money" ? 16 : c.width || 20; if (c.type === "money") col.numFmt = "#,##,##0.00"; });
  sheet.views = [{ state: "frozen", ySplit: subtitle ? 3 : 2 }];
  return Buffer.from(await book.xlsx.writeBuffer());
};
export const toCsv = (ctx, { columns, rows }) => {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return Buffer.from("\ufeff" + [columns.map((c) => q(t(ctx.lang, c.label))), ...rows.map((r) => columns.map((c) => q(raw(ctx, cell(r, c.key), c.type))))].map((l) => l.join(",")).join("\r\n"));
};
export const sendFile = (res, buffer, type, name) => {
  const ascii = name.replace(/[^\w.-]+/g, "_");
  res.set({ "Content-Type": type, "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`, "Cache-Control": "private, no-store" }).send(buffer);
};
export const sendTable = async (ctx, res, table, format = "xlsx") => {
  if (!table.columns) throw new ApiError(400, "Export is not available here");
  const name = `${table.title.toLowerCase().replace(/\W+/g, "-")}-${ctx.today()}`;
  if (format === "csv") return sendFile(res, toCsv(ctx, table), "text/csv; charset=utf-8", `${name}.csv`);
  if (format === "pdf") return sendFile(res, await tablePdf(ctx, table, totalsOf(table.columns, table.rows)), "application/pdf", `${name}.pdf`);
  return sendFile(res, await toWorkbook(ctx, table), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${name}.xlsx`);
};
