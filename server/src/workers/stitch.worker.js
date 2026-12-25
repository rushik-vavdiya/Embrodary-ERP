// Heavy stitch work runs here so the API stays responsive.
import { parentPort } from "node:worker_threads";
import { CMD, FORMATS, compile, encodeVerified, packStitches, runTime, toSvg } from "../../../shared/stitch-engine/index.js";
import { simplify } from "../../../shared/stitch-engine/geometry.js";

// A light picture of the stitches. Each run keeps its shape: points are dropped only where the path stays within `tol` mm.
const preview = (r, limit) => {
  const runs = [];
  let c = 0, run = null;
  for (let i = 0; i < r.count; i++) {
    if (r.cmd[i] === CMD.STITCH) { if (!run) runs.push((run = { c, pts: [] })); run.pts.push([r.x[i] / 10, r.y[i] / 10]); }
    else { run = null; if (r.cmd[i] === CMD.COLOR) c++; }
  }
  let tol = Math.max(r.stats.width, r.stats.height) / 600, lines, total;
  for (let tries = 0; tries < 6; tries++, tol *= 1.7) {
    lines = runs.map((x) => ({ c: x.c, pts: simplify(x.pts, tol) }));
    total = lines.reduce((n, x) => n + x.pts.length, 0);
    if (total <= limit * 3) break;
  }
  const paths = [];
  for (const { c: colour, pts } of lines) {
    const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
    if (paths.at(-1)?.c === colour) paths.at(-1).d += d;
    else paths.push({ c: colour, hex: r.colors[colour]?.hex || "#334155", d });
  }
  return { box: r.stats.bounds, paths: paths.map(({ hex, d }) => ({ hex, d })) };
};
const tasks = {
  stats: ({ doc, rpm, points = 1500 }) => { const r = compile(doc); return { stats: r.stats, colors: r.colors, warnings: r.warnings, time: runTime(r.stats, { rpm }), thumb: preview(r, points) }; },
  export: ({ doc, format, name }) => {
    const r = compile(doc);
    if (!r.stats.stitches) throw new Error("EMPTY_DESIGN");
    const bytes = format === "svg" ? new TextEncoder().encode(toSvg(r)) : encodeVerified(format, r, name);
    return { bytes, stats: r.stats, colors: r.colors, warnings: r.warnings };
  },
  import: ({ bytes, format }) => {
    const f = FORMATS[format];
    if (!f?.importable) throw new Error("UNKNOWN_FORMAT");
    const s = f.decode(new Uint8Array(bytes));
    const doc = { version: 1, frame: { width: 400, height: 400 }, imported: { ...packStitches(s, []), format } };
    const r = compile(doc);
    if (!r.stats.stitches) throw new Error("EMPTY_DESIGN");
    doc.imported.colors = r.colors;
    doc.frame = { width: Math.max(100, Math.ceil(r.stats.width / 10) * 10 + 20), height: Math.max(100, Math.ceil(r.stats.height / 10) * 10 + 20) };
    return { doc, stats: r.stats, colors: r.colors, header: s.header, thumb: preview(r, 1500) };
  },
};
parentPort.on("message", ({ id, task, data }) => {
  try { parentPort.postMessage({ id, result: tasks[task](data) }); } catch (error) { parentPort.postMessage({ id, error: error.message }); }
});
