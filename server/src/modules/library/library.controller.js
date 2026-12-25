import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { cell, sendTable } from "../../core/table.js";
import * as lib from "./library.service.js";

export const library = crudController(lib.service, { title: "Embroidery library", columns: [] });
// Columns depend on the list being exported, and match what import expects
library.export = handle(async (ctx, req, res) => {
  const def = lib.types()[req.query.type];
  const { items } = await lib.service.list(ctx, { ...req.query, limit: "500" });
  const fields = def?.fields || [];
  const columns = [{ key: "name", label: "Name" }, { key: "code", label: "Code" }, { key: "nameGu", label: "Name (Gujarati)" }, { key: "nameHi", label: "Name (Hindi)" }, ...fields.map((f) => ({ key: `attrs.${f.key}`, label: f.label, type: f.type === "money" || f.type === "number" ? f.type : "text" }))];
  await sendTable(ctx, res, { title: def?.label || "Embroidery library", columns, rows: items.filter((i) => cell(i, "name")) }, req.query.format);
});
export const types = handle(() => lib.types());
export const pickList = handle((ctx) => lib.pickList(ctx));
