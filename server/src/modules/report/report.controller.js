import { handle } from "../../core/context.js";
import { sendTable } from "../../core/table.js";
import { parse, rangeQuery } from "../../core/validation.js";
import { formatDate } from "../../../../shared/format.js";
import * as s from "./report.service.js";

export const list = handle((c) => s.list(c));
export const run = handle((c, r) => s.run(c, r.params.key, parse(rangeQuery, r.query)));
export const exportReport = handle(async (c, r, res) => {
  const t = await s.run(c, r.params.key, parse(rangeQuery, r.query)), f = (d) => formatDate(d, { lang: c.lang, timeZone: "UTC" });
  await sendTable(c, res, { ...t, subtitle: `${f(t.from)} – ${f(t.to)}` }, r.query.format);
});
