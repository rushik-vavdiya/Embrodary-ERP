import { useState } from "react";
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, ArrowDown, ArrowUp, Copy, Eye, EyeOff, FlipHorizontal2, FlipVertical2, Group, Lock, RotateCw, Trash2, Ungroup, Unlock } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../components/Button.jsx";
import DesignWarnings from "../components/DesignWarnings.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { useApi } from "../store/index.js";
import { STITCH_PARAMS } from "../../../shared/stitch-engine/generators.js";
import { PATTERNS, parseSvg, transformSubpaths } from "../../../shared/stitch-engine/shapes.js";
import { bounds, flattenObject } from "../../../shared/stitch-engine/geometry.js";
import { align, borderAlong, boundsOf, duplicate, gridArray, mirror, newObject, patch, radialArray, remove, reorder, rotation, scaling, transform, translation, uid, withGroups } from "./ops.js";
import { textToGlyphs } from "./lettering.js";

export const TYPE_LABEL = { running: "Running", triple: "Triple run", zigzag: "Zigzag", satin: "Satin", tatami: "Tatami fill", motif: "Motif fill", contour: "Contour fill", radial: "Radial fill", applique: "Appliqué", sequin: "Sequins", cording: "Cording", manual: "Manual" };
const PARAM_LABEL = { length: "Stitch length", width: "Width", density: "Row spacing", angle: "Angle", pull: "Pull compensation", splitLength: "Split long stitches at", shortStitch: "Short stitches on tight curves", underlay: "Underlay", stagger: "Stagger", pattern: "Pattern", size: "Motif size", tackWidth: "Tack-down width", diameter: "Sequin size", spacing: "Spacing", passes: "Passes" };
const PATTERN_LABEL = { flower: "Flower", paisley: "Paisley", star: "Star", mandala: "Mandala", vine: "Vine", scallopBorder: "Scallop border", lattice: "Lattice", spiral: "Spiral" };
export const DEFAULT_THREADS = ["#b91c1c", "#be185d", "#7e22ce", "#1d4ed8", "#0f766e", "#15803d", "#d4a017", "#b45309", "#f8fafc", "#111827", "#9ca3af", "#c2a14d"];

const Num = ({ label, value, onChange, min, max, step = 1, unit }) => {
  const [text, setText] = useState(null);
  return <label className="block text-xs text-stone-600">{label}{unit ? ` (${unit})` : ""}<input type="number" className="control mt-0.5 h-9" value={text ?? value} min={min} max={max} step={step} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text !== null && text !== "" && Number.isFinite(+text)) onChange(Math.min(max ?? 1e9, Math.max(min ?? -1e9, +text))); setText(null); }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></label>;
};
const Section = ({ title, children }) => <section className="border-b border-stone-200 p-3"><h3 className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">{title}</h3>{children}</section>;
const Icon = ({ label, icon: I, onClick, disabled }) => <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className="flex size-9 items-center justify-center rounded-md border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-40"><I className="size-4" /></button>;

export function useThreads() {
  const { data } = useApi("/library/pick");
  return (data?.thread || []).filter((x) => x.attrs?.hex).map((x) => ({ hex: x.attrs.hex, name: x.name.slice(0, 80), code: (x.attrs.shade || x.code || "").slice(0, 40), threadId: x._id }));
}
function Threads({ value, onChange }) {
  const { t } = useErp(), threads = useThreads(), list = threads.length ? threads : DEFAULT_THREADS.map((hex) => ({ hex }));
  return (
    <div>
      <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">{list.map((c) => <button key={c.threadId || c.hex} type="button" title={[c.name, c.code].filter(Boolean).join(" · ") || c.hex} aria-label={c.name || c.hex} aria-pressed={value?.hex === c.hex} onClick={() => onChange(c)} className={`size-7 rounded-full border-2 ring-1 ring-black/10 ${value?.threadId === c.threadId && value?.hex === c.hex ? "border-stone-900" : "border-white"}`} style={{ background: c.hex }} />)}</div>
      <label className="mt-2 flex items-center gap-2 text-xs text-stone-600">{t("Other colour")}<input type="color" value={value?.hex || "#b91c1c"} onChange={(e) => onChange({ hex: e.target.value })} className="h-7 w-10 rounded border border-stone-300" /></label>
      {value?.name && <p className="mt-1 text-xs text-stone-500">{[value.name, value.code].filter(Boolean).join(" · ")}</p>}
    </div>
  );
}

export function StitchSettings({ stitch, onChange }) {
  const { t, code } = useErp(), type = STITCH_PARAMS[stitch.type] ? stitch.type : "running";
  return (
    <div className="space-y-2">
      <label className="block text-xs text-stone-600">{t("Stitch type")}<select className="control mt-0.5 h-9 py-0" value={type} onChange={(e) => onChange({ type: e.target.value })}>{Object.keys(STITCH_PARAMS).map((k) => <option key={k} value={k}>{t(TYPE_LABEL[k])}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(STITCH_PARAMS[type]).map(([key, spec]) => {
          const v = stitch[key] ?? spec.def, set = (x) => onChange({ ...stitch, [key]: x });
          if (spec.type === "flag") return <label key={key} className="col-span-2 flex items-center gap-2 text-xs"><input type="checkbox" className="size-4 accent-teal-700" checked={!!v} onChange={(e) => set(e.target.checked)} />{t(PARAM_LABEL[key])}</label>;
          if (spec.type === "select") return <label key={key} className="block text-xs text-stone-600">{t(PARAM_LABEL[key])}<select className="control mt-0.5 h-9 py-0" value={v} onChange={(e) => set(e.target.value)}>{spec.options.map((o) => <option key={o} value={o}>{code(o)}</option>)}</select></label>;
          return <Num key={key} label={t(PARAM_LABEL[key])} unit={spec.unit === undefined ? "mm" : spec.unit} value={v} min={spec.min} max={spec.max} step={spec.step} onChange={set} />;
        })}
      </div>
    </div>
  );
}

export function ObjectPanel({ doc, selected, onSelect, onCommit, brush, setBrush, readOnly }) {
  const { t } = useErp(), objects = doc.objects || [], chosen = objects.filter((o) => selected.includes(o.id)), first = chosen[0], b = chosen.length ? boundsOf(chosen) : null;
  const [array, setArray] = useState({ rows: 2, cols: 3, gapX: 5, gapY: 5, count: 8, radius: 30 });
  if (readOnly) return <p className="p-4 text-sm text-stone-500">{t("This design is approved and locked. Save a new version to change it.")}</p>;
  if (!chosen.length) {
    return (
      <>
        <p className="border-b border-stone-200 p-3 text-sm text-stone-500">{t("Nothing is selected. New shapes use these settings.")}</p>
        <Section title={t("Stitch")}><StitchSettings stitch={brush.stitch} onChange={(stitch) => setBrush({ ...brush, stitch })} /></Section>
        <Section title={t("Thread")}><Threads value={brush.color} onChange={(color) => setBrush({ ...brush, color })} /></Section>
      </>
    );
  }
  const apply = (next) => onCommit(next), mine = (fn) => apply(fn(objects, selected)), all = (result) => { onCommit(result.objects); onSelect(result.ids); };
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const ALIGN = [["left", "Align left", AlignStartVertical], ["center", "Align centre", AlignCenterVertical], ["right", "Align right", AlignEndVertical], ["top", "Align top", AlignStartHorizontal], ["middle", "Align middle", AlignCenterHorizontal], ["bottom", "Align bottom", AlignEndHorizontal]];
  return (
    <>
      <Section title={chosen.length > 1 ? t("{{count}} selected", { count: chosen.length }) : first.name}>
        <div className="flex flex-wrap gap-1.5">
          <Icon label={t("Duplicate")} icon={Copy} onClick={() => all(duplicate(objects, selected))} />
          <Icon label={t("Flip left to right")} icon={FlipHorizontal2} onClick={() => apply(mirror(objects, selected, "x"))} />
          <Icon label={t("Flip top to bottom")} icon={FlipVertical2} onClick={() => apply(mirror(objects, selected, "y"))} />
          <Icon label={t("Turn 90 degrees")} icon={RotateCw} onClick={() => mine((o, ids) => transform(o, ids, rotation(Math.PI / 2, cx, cy)))} />
          <Icon label={t("Group")} icon={Group} disabled={chosen.length < 2} onClick={() => mine((o, ids) => patch(o, ids, { group: uid() }))} />
          <Icon label={t("Ungroup")} icon={Ungroup} disabled={!chosen.some((o) => o.group)} onClick={() => mine((o, ids) => patch(o, ids, { group: null }))} />
          <Icon label={t("Delete")} icon={Trash2} onClick={() => { apply(remove(objects, selected)); onSelect([]); }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">{ALIGN.map(([how, label, icon]) => <Icon key={how} label={t(label)} icon={icon} onClick={() => apply(align(objects, selected, how, doc.frame))} />)}</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Num label="X" unit="mm" value={+cx.toFixed(1)} step={0.5} onChange={(v) => apply(transform(objects, selected, translation(v - cx, 0)))} />
          <Num label="Y" unit="mm" value={+cy.toFixed(1)} step={0.5} onChange={(v) => apply(transform(objects, selected, translation(0, v - cy)))} />
          <Num label={t("Width")} unit="mm" value={+b.w.toFixed(1)} min={0.5} onChange={(v) => b.w && apply(transform(objects, selected, scaling(v / b.w, v / b.w, cx, cy)))} />
          <Num label={t("Height")} unit="mm" value={+b.h.toFixed(1)} min={0.5} onChange={(v) => b.h && apply(transform(objects, selected, scaling(v / b.h, v / b.h, cx, cy)))} />
          <Num label={t("Turn by")} unit="°" value={0} onChange={(v) => v && apply(transform(objects, selected, rotation((v * Math.PI) / 180, cx, cy)))} />
        </div>
      </Section>
      <Section title={t("Stitch")}>
        <StitchSettings stitch={first.stitch} onChange={(stitch) => { apply(patch(objects, selected, { stitch })); setBrush({ ...brush, stitch }); }} />
        <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" className="size-4 accent-teal-700" checked={!!first.reverse} onChange={(e) => apply(patch(objects, selected, { reverse: e.target.checked }))} />{t("Sew in the opposite direction")}</label>
      </Section>
      <Section title={t("Thread")}><Threads value={first.color} onChange={(color) => { apply(patch(objects, selected, { color })); setBrush({ ...brush, color }); }} /></Section>
      <Section title={t("Repeat")}>
        <div className="grid grid-cols-4 gap-2">{[["rows", "Rows", 1, 30], ["cols", "Columns", 1, 30], ["gapX", "Gap X", -50, 200], ["gapY", "Gap Y", -50, 200]].map(([k, label, min, max]) => <Num key={k} label={t(label)} value={array[k]} min={min} max={max} onChange={(v) => setArray({ ...array, [k]: v })} />)}</div>
        <Button size="sm" variant="secondary" className="mt-2" onClick={() => all(gridArray(objects, selected, array))}>{t("Repeat in rows")}</Button>
        <div className="mt-3 grid grid-cols-2 gap-2"><Num label={t("Copies")} value={array.count} min={2} max={72} onChange={(v) => setArray({ ...array, count: Math.round(v) })} /><Num label={t("Radius")} unit="mm" value={array.radius} min={0} max={500} onChange={(v) => setArray({ ...array, radius: v })} /></div>
        <Button size="sm" variant="secondary" className="mt-2" onClick={() => all(radialArray(objects, selected, array))}>{t("Repeat in a circle")}</Button>
      </Section>
    </>
  );
}

export function LayersPanel({ doc, selected, onSelect, onCommit, readOnly }) {
  const { t } = useErp(), objects = doc.objects || [], [renaming, setRenaming] = useState(null);
  if (!objects.length) return <p className="p-4 text-sm text-stone-500">{t("No objects yet. Draw a shape or add a pattern.")}</p>;
  const small = "flex size-7 items-center justify-center rounded text-stone-500 hover:bg-stone-200";
  return (
    <>
      <p className="border-b border-stone-200 px-3 py-2 text-xs text-stone-500">{t("The top of this list is sewn first")}</p>
      <ul>{objects.map((o) => (
        <li key={o.id} className={`flex items-center gap-1 border-b border-stone-100 px-2 py-1 ${selected.includes(o.id) ? "bg-teal-50" : ""}`}>
          <span className="size-3 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: o.color?.hex }} />
          {renaming === o.id ? <input autoFocus className="control h-7 min-w-0 flex-1" defaultValue={o.name} maxLength={120} onBlur={(e) => { onCommit(patch(objects, [o.id], { name: e.target.value || o.name })); setRenaming(null); }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
            : <button type="button" className="min-w-0 flex-1 truncate py-1 text-left text-sm" onClick={(e) => onSelect(e.shiftKey || e.ctrlKey ? [...new Set([...selected, o.id])] : withGroups(objects, [o.id]))} onDoubleClick={() => !readOnly && setRenaming(o.id)}>{o.name} <span className="text-xs text-stone-400">{t(TYPE_LABEL[o.stitch.type] || o.stitch.type)}</span></button>}
          {!readOnly && <>
            <button type="button" className={small} aria-label={t("Sew earlier")} onClick={() => onCommit(reorder(objects, o.id, -1))}><ArrowUp className="size-3.5" /></button>
            <button type="button" className={small} aria-label={t("Sew later")} onClick={() => onCommit(reorder(objects, o.id, 1))}><ArrowDown className="size-3.5" /></button>
            <button type="button" className={small} aria-label={t(o.hidden ? "Show" : "Hide")} onClick={() => onCommit(patch(objects, [o.id], { hidden: !o.hidden }))}>{o.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
            <button type="button" className={small} aria-label={t(o.locked ? "Unlock" : "Lock")} onClick={() => onCommit(patch(objects, [o.id], { locked: !o.locked }))}>{o.locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}</button>
          </>}
        </li>))}</ul>
    </>
  );
}

export function AddPanel({ doc, brush, onAdd, readOnly }) {
  const { t } = useErp(), [pattern, setPattern] = useState({ kind: "flower", size: 40, count: 6 }), [border, setBorder] = useState({ kind: "scallopBorder", width: 150, height: 150, size: 60 }), [text, setText] = useState({ value: "", size: 20, spacing: 0, weight: "bold" }), [busy, setBusy] = useState(false);
  if (readOnly) return <p className="p-4 text-sm text-stone-500">{t("This design is approved and locked. Save a new version to change it.")}</p>;
  const room = (n) => { if ((doc.objects?.length || 0) + n <= 5000) return true; toast.error(t("Too many objects in one design")); return false; };
  const build = (kind, args) => {
    const accents = [brush.color, { hex: "#d4a017" }, { hex: "#15803d" }], group = uid();
    return PATTERNS[kind](args).map((p, i) => ({ ...newObject(p.subpaths, p.stitch, accents[p.slot || 0], `${t(PATTERN_LABEL[kind])} ${i + 1}`), group }));
  };
  const addText = async () => {
    if (!text.value.trim()) return toast.error(t("Write the text first"));
    setBusy(true);
    try {
      const glyphs = await textToGlyphs(text.value, text), group = uid(), stitch = text.size <= 40 ? { type: "satin", underlay: "none" } : { type: "tatami" };
      if (!glyphs.length) toast.error(t("These letters are not in the font"));
      else if (room(glyphs.length)) onAdd(glyphs.map((subpaths, i) => ({ ...newObject(subpaths, stitch, brush.color, `${text.value.slice(0, 30)} ${i + 1}`), group })));
    } catch { toast.error(t("Lettering could not be loaded. Check the connection and try again.")); } finally { setBusy(false); }
  };
  const addSvg = async (file) => {
    if (!file) return;
    try {
      const parts = parseSvg(await file.text()), all = bounds(parts.flatMap((p) => flattenObject({ subpaths: p.subpaths }, 0.5).map((s) => s.pts)));
      // Fit inside 80% of the frame, centred
      const k = Math.min((doc.frame.width * 0.8) / (all.w || 1), (doc.frame.height * 0.8) / (all.h || 1)), m = [k, 0, 0, k, -k * (all.x0 + all.w / 2), -k * (all.y0 + all.h / 2)], group = uid();
      if (!room(parts.length)) return;
      onAdd(parts.map((p, i) => ({ ...newObject(transformSubpaths(p.subpaths, m), p.fill ? { type: "tatami" } : { type: "running" }, { hex: p.fill || p.stroke || brush.color.hex }, `SVG ${i + 1}`), group })));
    } catch { toast.error(t("This SVG file could not be read")); }
  };
  const select = (value, onChange, only) => <select className="control h-9 py-0" aria-label={t("Pattern")} value={value} onChange={(e) => onChange(e.target.value)}>{(only || Object.keys(PATTERNS)).map((k) => <option key={k} value={k}>{t(PATTERN_LABEL[k])}</option>)}</select>;
  return (
    <>
      <Section title={t("Patterns and motifs")}>
        {select(pattern.kind, (kind) => setPattern({ ...pattern, kind }))}
        <div className="mt-2 grid grid-cols-2 gap-2"><Num label={t("Size")} unit="mm" value={pattern.size} min={5} max={500} onChange={(v) => setPattern({ ...pattern, size: v })} /><Num label={t("Parts")} value={pattern.count} min={3} max={36} onChange={(v) => setPattern({ ...pattern, count: Math.round(v) })} /></div>
        <Button size="sm" className="mt-2" onClick={() => onAdd(build(pattern.kind, pattern))}>{t("Add pattern")}</Button>
      </Section>
      <Section title={t("Border")}>
        {select(border.kind, (kind) => setBorder({ ...border, kind }), ["scallopBorder", "vine", "lattice", "flower", "star", "paisley"])}
        <div className="mt-2 grid grid-cols-3 gap-2">{[["width", "Width"], ["height", "Height"], ["size", "Motif size"]].map(([k, label]) => <Num key={k} label={t(label)} unit="mm" value={border[k]} min={10} max={2000} onChange={(v) => setBorder({ ...border, [k]: v })} />)}</div>
        <Button size="sm" className="mt-2" onClick={() => { const made = borderAlong(build(border.kind, { size: border.size }), border.width, border.height); if (room(made.length)) onAdd(made); }}>{t("Add border")}</Button>
      </Section>
      <Section title={t("Lettering")}>
        <input className="control h-9" aria-label={t("Text")} placeholder="Surat · સુરત · सूरत" maxLength={200} value={text.value} onChange={(e) => setText({ ...text, value: e.target.value })} />
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Num label={t("Height")} unit="mm" value={text.size} min={4} max={500} onChange={(v) => setText({ ...text, size: v })} />
          <Num label={t("Spacing")} unit="mm" value={text.spacing} min={-10} max={50} step={0.5} onChange={(v) => setText({ ...text, spacing: v })} />
          <label className="block text-xs text-stone-600">{t("Weight")}<select className="control mt-0.5 h-9 py-0" value={text.weight} onChange={(e) => setText({ ...text, weight: e.target.value })}><option value="bold">{t("Bold")}</option><option value="regular">{t("Regular")}</option></select></label>
        </div>
        <Button size="sm" className="mt-2" loading={busy} onClick={addText}>{t("Add lettering")}</Button>
      </Section>
      <Section title={t("Import artwork")}>
        <input type="file" accept=".svg,image/svg+xml" aria-label={t("SVG file")} className="block w-full text-xs" onChange={(e) => { addSvg(e.target.files[0]); e.target.value = ""; }} />
        <p className="mt-1 text-xs text-stone-500">{t("SVG shapes become editable objects. Photos cannot be turned into stitches.")}</p>
      </Section>
    </>
  );
}

export function DesignPanel({ doc, onDoc, compiled, options, setOptions, readOnly }) {
  const { t, num, code } = useErp(), library = useApi("/library/pick").data, frames = (library?.frame || []).filter((f) => f.attrs?.width && f.attrs?.height);
  const s = { maxStitch: 7, minStitch: 0.3, trimDistance: 3, tieIn: true, tieOff: true, denseLimit: 14, ...doc.settings }, set = (patchValues) => onDoc({ ...doc, settings: { ...doc.settings, ...patchValues } }), stats = compiled?.stats;
  const setFrame = (values) => onDoc({ ...doc, frame: { ...doc.frame, ...values } });
  const flag = (checked, onChange, label) => <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="size-4 accent-teal-700" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
  return (
    <>
      {stats && <Section title={t("This design")}>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">{[["Stitches", num(stats.stitches)], ["Size (mm)", `${num(stats.width)} × ${num(stats.height)}`], ["Colour changes", num(stats.colorChanges)], ["Trims", num(stats.trims)], ["Jumps", num(stats.jumps)], ["Sequins", num(stats.sequins)], ["Top thread (m)", num(stats.topThreadM, 1)], ["Bobbin thread (m)", num(stats.bobbinM, 1)]].map(([k, v]) => <div key={k}><dt className="text-xs text-stone-500">{t(k)}</dt><dd className="tabular-nums">{v}</dd></div>)}</dl>
        <div className="mt-2"><DesignWarnings warnings={compiled.warnings} /></div>
      </Section>}
      <Section title={t("Frame")}>
        {!readOnly && !!frames.length && <select className="control mb-2 h-9 py-0" aria-label={t("Frame from library")} value="" onChange={(e) => { const f = frames.find((x) => x._id === e.target.value); if (f) setFrame({ name: f.name.slice(0, 80), width: f.attrs.width, height: f.attrs.height, shape: f.attrs.shape || "rectangle" }); }}><option value="">{doc.frame.name ? t(doc.frame.name) : t("Choose a frame…")}</option>{frames.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}</select>}
        <fieldset disabled={readOnly} className="grid grid-cols-3 gap-2">
          <Num label={t("Width")} unit="mm" value={doc.frame.width} min={5} max={10000} onChange={(v) => setFrame({ width: v, name: null })} />
          <Num label={t("Height")} unit="mm" value={doc.frame.height} min={5} max={10000} onChange={(v) => setFrame({ height: v, name: null })} />
          <label className="block text-xs text-stone-600">{t("Shape")}<select className="control mt-0.5 h-9 py-0" value={doc.frame.shape || "rectangle"} onChange={(e) => setFrame({ shape: e.target.value })}>{["rectangle", "round", "oval", "cap", "border"].map((v) => <option key={v} value={v}>{code(v)}</option>)}</select></label>
        </fieldset>
      </Section>
      {doc.imported ? <Section title={t("Imported file")}>
        <fieldset disabled={readOnly} className="space-y-2">
          <Num label={t("Size")} unit="%" value={Math.round((doc.imported.scale || 1) * 100)} min={50} max={200} onChange={(v) => onDoc({ ...doc, imported: { ...doc.imported, scale: v / 100 } })} />
          <p className="text-xs text-stone-500">{t("Resizing keeps the stitch count, so density changes. Keep it within 10%.")}</p>
          <p className="text-xs font-medium">{t("Thread colours in order")}</p>
          {(compiled?.colors || []).map((c, i) => <label key={i} className="flex items-center gap-2 text-sm"><input type="color" value={c.hex} onChange={(e) => onDoc({ ...doc, imported: { ...doc.imported, colors: compiled.colors.map((x, k) => ({ ...x, ...(k === i && { hex: e.target.value, name: "", code: "", threadId: null }) })) } })} className="h-7 w-10 rounded border border-stone-300" />{i + 1}. {c.name || c.hex}</label>)}
        </fieldset>
      </Section> : <Section title={t("Machine stitch rules")}>
        <fieldset disabled={readOnly} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Num label={t("Longest stitch")} unit="mm" value={s.maxStitch} min={1} max={12.1} step={0.1} onChange={(v) => set({ maxStitch: v })} />
            <Num label={t("Shortest stitch")} unit="mm" value={s.minStitch} min={0} max={3} step={0.1} onChange={(v) => set({ minStitch: v })} />
            <Num label={t("Trim if jump over")} unit="mm" value={s.trimDistance} min={0} max={100} step={0.5} onChange={(v) => set({ trimDistance: v })} />
            <Num label={t("Density warning at")} value={s.denseLimit} min={1} max={200} onChange={(v) => set({ denseLimit: v })} />
          </div>
          {flag(s.tieIn, (v) => set({ tieIn: v }), t("Lock stitches at the start"))}
          {flag(s.tieOff, (v) => set({ tieOff: v }), t("Lock stitches at the end"))}
        </fieldset>
      </Section>}
      <Section title={t("View")}>
        <div className="space-y-2">
          {flag(options.showGrid, (v) => setOptions({ ...options, showGrid: v }), t("Show grid"))}
          {flag(options.snapGrid, (v) => setOptions({ ...options, snapGrid: v }), t("Snap to grid"))}
          {flag(options.snapObjects, (v) => setOptions({ ...options, snapObjects: v }), t("Snap to objects"))}
          {flag(options.showJumps, (v) => setOptions({ ...options, showJumps: v }), t("Show jump stitches"))}
          <Num label={t("Grid spacing")} unit="mm" value={options.grid} min={0.5} max={100} step={0.5} onChange={(v) => setOptions({ ...options, grid: v })} />
        </div>
      </Section>
    </>
  );
}
