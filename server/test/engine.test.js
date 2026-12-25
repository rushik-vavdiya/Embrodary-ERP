import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CMD, FORMATS, compile, dstRecord, encodeVerified, packStitches, runTime, shapes, signature, toSvg, unpackStitches } from "../../shared/stitch-engine/index.js";

const at = (n) => new URL(`./fixtures/${n}`, import.meta.url);
const donut = [...shapes.ellipse(0, 0, 25), ...shapes.ellipse(0, 0, 10)];
const TYPES = ["running", "triple", "zigzag", "satin", "tatami", "motif", "contour", "radial", "applique", "sequin", "cording"];
const object = (type, subpaths = donut, extra = {}) => ({ id: type, name: type, subpaths, stitch: { type }, color: { hex: "#c8102e" }, ...extra });
const doc = (...objects) => ({ version: 1, frame: { width: 400, height: 400 }, objects });
const points = (r) => { const out = []; for (let i = 0; i < r.count; i++) if (r.cmd[i] === CMD.STITCH) out.push([r.x[i] / 10, r.y[i] / 10]); return out; };
const mixed = () => doc(...TYPES.map((t, i) => object(t, donut, { matrix: [1, 0, 0, 1, (i % 4) * 60 - 90, Math.floor(i / 4) * 60 - 60], color: { hex: ["#c8102e", "#d4a017", "#0b4f36"][i % 3] } })));

describe("stitches", () => {
  it.each(TYPES)("%s stays inside its limits", (type) => {
    const r = compile(doc(object(type)));
    expect(r.stats.stitches).toBeGreaterThan(20);
    expect(r.stats.longest).toBeLessThanOrEqual(7.3);
    expect(r.stats.width).toBeLessThan(60);
    expect(r.warnings.filter((w) => w.level === "error")).toEqual([]);
  });
  it.each(["tatami", "contour", "motif"])("%s leaves holes open", (type) => {
    const inHole = points(compile(doc(object(type)))).filter(([x, y]) => Math.hypot(x, y) < 8);
    expect(inHole.length).toBeLessThan(5);
  });
  it("splits wide satin, and adds underlay only when asked", () => {
    const wide = compile(doc(object("satin", shapes.rect(-20, -10, 40, 20))));
    expect(wide.stats.longest).toBeLessThanOrEqual(7.3);
    const n = (underlay) => compile(doc({ ...object("tatami"), stitch: { type: "tatami", underlay } })).stats.stitches;
    expect(n("fill")).toBeGreaterThan(n("none"));
  });
  it("lower density value means more stitches", () => {
    const n = (density) => compile(doc({ ...object("tatami"), stitch: { type: "tatami", density } })).stats.stitches;
    expect(n(0.3)).toBeGreaterThan(n(0.6) * 1.6);
  });
  it("warns about frame, density and resized files", () => {
    const codes = (d) => compile(d).warnings.map((w) => w.code);
    expect(codes(doc(object("tatami", donut, { matrix: [1, 0, 0, 1, 190, 0] })))).toContain("OUT_OF_FRAME");
    expect(codes(doc(...Array.from({ length: 6 }, (_, i) => ({ ...object("satin", shapes.rect(-5, -5, 10, 10)), id: `${i}`, stitch: { type: "satin", density: 0.2 } }))))).toContain("TOO_DENSE");
    const r = compile(mixed());
    expect(codes({ version: 1, frame: { width: 900, height: 900 }, imported: packStitches(r, r.colors, 1.4) })).toContain("RESIZED_IMPORT");
  });
  it("trims, changes colour once per thread, and estimates the time", () => {
    const r = compile(mixed());
    expect(r.stats.colorChanges).toBe(r.colors.length - 1);
    expect(r.stats.trims).toBeGreaterThan(5);
    expect(runTime({ stitches: 20000, colorChanges: 0, trims: 0, stops: 0 }, { rpm: 750 }).totalMinutes).toBeCloseTo(26.67, 2);
  });
  it("skips hidden objects and survives empty or broken shapes", () => {
    expect(compile(doc(object("tatami", donut, { hidden: true }))).stats.stitches).toBe(0);
    expect(compile(doc(object("tatami", []), object("satin", [{ closed: true, nodes: [{ x: 1, y: 1 }] }]))).stats.stitches).toBeLessThan(10);
  });
  it("draws every pattern", () => {
    for (const [name, make] of Object.entries(shapes.PATTERNS)) expect(compile(doc(...make({}).map((p, i) => ({ id: `${i}`, subpaths: p.subpaths, stitch: p.stitch, color: { hex: "#000000" } })))).stats.stitches, name).toBeGreaterThan(50);
  });
  it("handles more than 200,000 stitches quickly", () => {
    const start = performance.now(), r = compile({ ...doc(object("tatami", shapes.rect(-195, -195, 390, 390), { stitch: { type: "tatami", density: 0.25, length: 3 } })), settings: { denseLimit: 100 } });
    expect(r.stats.stitches).toBeGreaterThan(200000);
    encodeVerified("dst", r, "BIG");
    expect(performance.now() - start).toBeLessThan(5000);
  });
});

describe("files", () => {
  it.each(Object.keys(FORMATS))("%s: encode, decode and compare", (format) => {
    const r = compile(mixed()), back = FORMATS[format].decode(encodeVerified(format, r, "ROUND"));
    expect(signature(back)).toEqual(signature(r));
  });
  // These files were written by pyembroidery (an independent library), see docs/EMBROIDERY_FORMATS.md
  it.each(["dst", "exp", "jef", "pes"])("%s: reads a reference file made by other software", (format) => {
    const want = JSON.parse(readFileSync(at("reference.json"))), r = FORMATS[format].decode(new Uint8Array(readFileSync(at(`reference.${format}`))));
    const got = [];
    let block = 0;
    for (let i = 0; i < r.count; i++) { if (r.cmd[i] === CMD.COLOR || r.cmd[i] === CMD.STOP) block++; if (r.cmd[i] === CMD.STITCH) got.push([r.x[i], r.y[i], block]); }
    const move = ([x, y, b], [ox, oy]) => [x - ox, y - oy, b];
    const clean = (l) => l.map((p) => move(p, l[0])).filter((p, i, a) => !i || p.join() !== a[i - 1].join());
    expect(clean(got)).toEqual(clean(want));
  });
  it("writes a valid DST header and records", () => {
    const r = compile(doc(object("tatami"))), b = encodeVerified("dst", r, "HEADER"), head = new TextDecoder().decode(b.subarray(0, 512));
    expect(head.startsWith("LA:HEADER")).toBe(true);
    for (const k of ["ST:", "CO:", "+X:", "-X:", "+Y:", "-Y:", "AX:", "AY:"]) expect(head).toContain(k);
    expect((b.length - 512) % 3 === 0 || b[b.length - 1] === 0x1a).toBe(true);
    expect([...b.subarray(-4)]).toEqual(expect.arrayContaining([0xf3]));
  });
  it("never moves more than 12.1 mm in one DST record", () => {
    expect(() => dstRecord(122, 0)).toThrow();
    expect([...dstRecord(121, -121)]).toHaveLength(3);
    const r = FORMATS.dst.decode(encodeVerified("dst", compile(doc(object("running", shapes.line(-190, 0, -180, 0)), object("running", shapes.line(180, 0, 190, 0)))), "FAR"));
    let px = 0, py = 0;
    for (let i = 0; i < r.count; i++) { if (r.cmd[i] === CMD.STITCH) expect(Math.hypot(r.x[i] - px, r.y[i] - py)).toBeLessThan(4000); px = r.x[i]; py = r.y[i]; }
  });
  it("refuses broken files instead of guessing", () => {
    for (const f of ["dst", "exp"]) expect(() => { const r = FORMATS[f].decode(new Uint8Array([1, 2, 3])); if (!r.count) throw new Error("empty"); }).toThrow();
    expect(() => encodeVerified("dst", compile(doc()), "E")).toThrow("EMPTY_DESIGN");
  });
  it("stores imported stitches without loss, and writes a safe SVG", () => {
    const r = compile(mixed()), u = unpackStitches(JSON.parse(JSON.stringify(packStitches(r, r.colors))));
    expect([...u.x]).toEqual([...r.x]);
    expect(toSvg({ ...r, colors: [{ hex: '"/><script>' }] })).not.toContain("script");
  });
  it("reads SVG shapes and ignores scripts", () => {
    const out = shapes.parseSvg('<svg viewBox="0 0 100 100"><script>alert(1)</script><g transform="translate(5 5)"><rect x="0" y="0" width="10" height="20" fill="#ff0000" onclick="x()"/><path d="M0 0 C 10 0 10 10 0 10 Z"/></g></svg>');
    expect(JSON.stringify(out)).not.toContain("alert");
    expect(JSON.stringify(out)).toContain("#ff0000");
  });
});
