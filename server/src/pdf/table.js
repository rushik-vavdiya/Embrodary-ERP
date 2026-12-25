import { cell, display } from "../core/table.js";
import { Pdf } from "./engine.js";

export const tablePdf = async (ctx, { title, columns, rows, subtitle, note }, totals) => {
  const pdf = new Pdf(ctx, { landscape: columns.length > 6 });
  pdf.heading(pdf.t(title), subtitle);
  if (note) pdf.para(pdf.t(note), { size: 8, color: "#57534e" });
  const right = (c) => ["money", "number", "percent"].includes(c.type);
  pdf.table(columns.map((c) => ({ label: pdf.t(c.label), width: right(c) ? 1 : 1.5, align: right(c) ? "right" : "left" })), rows.slice(0, 5000).map((r) => columns.map((c) => display(ctx, cell(r, c.key), c.type))), {
    totals: totals?.some((v) => v !== null) && rows.length ? totals.map((v, i) => (v === null ? (i === 0 ? pdf.t("Total") : "") : display(ctx, v, columns[i].type))) : undefined, boldRows: rows.map((r, i) => (r.bold ? i : -1)).filter((i) => i >= 0), size: columns.length > 9 ? 7.5 : 8.5 });
  if (!rows.length) pdf.para(pdf.t("No records found"));
  return pdf.end(title);
};
