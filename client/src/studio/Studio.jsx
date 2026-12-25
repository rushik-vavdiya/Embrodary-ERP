import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Box, Circle, Download, Hand, Hexagon, Maximize, Minus, MousePointer2, PanelRight, Pencil, PenTool, Plus, Redo2, Slash, Spline, Square, Undo2, Waypoints, Dot } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api/client.js";
import Button from "../components/Button.jsx";
import { PageLoader } from "../components/Spinner.jsx";
import { Menu, Problem } from "../components/ui/index.jsx";
import { useErp } from "../context/BusinessProvider.jsx";
import { download } from "../lib/download.js";
import { refreshData, send } from "../store/index.js";
import { getErrorMessage } from "../utils/errors.js";
import Canvas from "./Canvas.jsx";
import { AddPanel, DesignPanel, LayersPanel, ObjectPanel } from "./Panels.jsx";
const Preview3D = lazy(() => import("./Preview3D.jsx"));
import Simulator from "./Simulator.jsx";
import useCompiled from "./useCompiled.js";
import { duplicate, newObject, remove, transform, translation, uid, withGroups } from "./ops.js";

const TOOLS = [
  ["select", "Select and move (V)", MousePointer2, "v"], ["nodes", "Edit points (A)", Waypoints, "a"], ["pan", "Move the view (H)", Hand, "h"], ["freehand", "Freehand (F)", Pencil, "f"], ["line", "Line (L)", Slash, "l"], ["polyline", "Connected lines (P)", Spline, "p"],
  ["bezier", "Curve pen (B)", PenTool, "b"], ["rect", "Rectangle (R)", Square, "r"], ["ellipse", "Circle and oval (O)", Circle, "o"], ["polygon", "Polygon (G)", Hexagon, "g"], ["manual", "Place single stitches (M)", Dot, "m"],
];
const NAMES = { freehand: "Freehand", line: "Line", polyline: "Lines", bezier: "Curve", rect: "Rectangle", ellipse: "Oval", polygon: "Polygon", manual: "Manual stitches" };
const OPEN = ["freehand", "line", "polyline", "bezier"];
const FORMATS = ["dst", "exp", "dsb", "jef", "pes", "svg", "json"];

export default function Studio() {
  const { id } = useParams();
  return <Editor key={id} id={id} />;
}
function Editor({ id }) {
  const { t, can, settings, num } = useErp();
  const [meta, setMeta] = useState(null), [history, setHistory] = useState({ past: [], doc: null, future: [] }), [loadError, setLoadError] = useState(null);
  const [save, setSave] = useState("saved"), [selected, setSelected] = useState([]), [tool, setTool] = useState("select"), [sides, setSides] = useState(6), [mode, setMode] = useState("design"), [sim, setSim] = useState(null), [tab, setTab] = useState("object"), [panel, setPanel] = useState(false);
  const [options, setOptions] = useState({ showGrid: true, grid: 10, snapGrid: false, snapObjects: true, showJumps: true });
  const [brush, setBrush] = useState({ stitch: { type: "tatami" }, color: { hex: "#b91c1c" } });
  const doc = history.doc, canvas = useRef(null), revision = useRef(0), saved = useRef(null), latest = useRef(null), saving = useRef(null);
  latest.current = doc;
  const { result: compiled, busy, progress, error: compileError } = useCompiled(doc);
  const readOnly = !can("designs", "edit") || meta?.status === "approved";

  const load = useCallback(async () => {
    try {
      const d = (await api.get(`/designs/${id}/doc`)).data.data;
      revision.current = d.revision; saved.current = d.doc;
      setMeta(d); setHistory({ past: [], doc: d.doc, future: [] }); setSave("saved"); setSelected([]); setLoadError(null);
      if (d.doc.imported) { setMode("stitch"); setTab("design"); }
    } catch (e) { setLoadError(e); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // Autosave: one request at a time; the revision number stops another window from being overwritten
  const flush = useCallback(async () => {
    while (saving.current) await saving.current;
    const next = latest.current;
    if (!next || next === saved.current) return true;
    setSave("saving");
    saving.current = api.put(`/designs/${id}/doc`, { doc: next, revision: revision.current }).then((r) => {
      revision.current = r.data.data.revision; saved.current = next; setSave(latest.current === next ? "saved" : "waiting"); return true;
    }).catch((e) => {
      const code = e.response?.data?.code;
      setSave(code === "STALE" || code === "DESIGN_LOCKED" ? "stale" : "failed");
      toast.error(getErrorMessage(e), { id: "autosave" });
      return false;
    }).finally(() => { saving.current = null; });
    return saving.current;
  }, [id]);
  useEffect(() => {
    if (!doc || doc === saved.current || readOnly || save === "stale") return;
    setSave((s) => (s === "saving" ? s : "waiting"));
    const timer = setTimeout(flush, 1500);
    return () => clearTimeout(timer);
  }, [doc, readOnly]);
  useEffect(() => {
    const warn = (e) => { if (latest.current !== saved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); flush().then(refreshData); };
  }, [flush]);

  const commit = useCallback((next) => { if (!readOnly) setHistory((h) => ({ past: [...h.past.slice(-99), h.doc], doc: next, future: [] })); }, [readOnly]);
  const setObjects = (objects) => commit({ ...latest.current, objects });
  const undo = () => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), doc: h.past.at(-1), future: [h.doc, ...h.future] } : h));
  const redo = () => setHistory((h) => (h.future.length ? { past: [...h.past, h.doc], doc: h.future[0], future: h.future.slice(1) } : h));
  const add = (objects) => { setObjects([...(latest.current.objects || []), ...objects]); setSelected(objects.map((o) => o.id)); setTool("select"); setMode("design"); setSim(null); };
  const onDraw = (subpaths) => {
    let stitch = brush.stitch;
    if (tool === "manual") stitch = { type: "manual" };
    // A line has no inside to fill, so a fill setting becomes a running stitch
    else if (OPEN.includes(tool) && !subpaths.some((s) => s.closed) && ["tatami", "contour", "radial", "motif"].includes(stitch.type)) stitch = { type: "running" };
    const o = newObject(subpaths, stitch, brush.color, `${t(NAMES[tool])} ${(latest.current.objects?.length || 0) + 1}`);
    setObjects([...(latest.current.objects || []), o]);
    setSelected([o.id]);
  };

  useEffect(() => {
    const key = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !latest.current) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, objects = latest.current.objects || [];
      if (mod && k === "z") e.shiftKey ? redo() : undo();
      else if (mod && k === "y") redo();
      else if (mod && k === "a") setSelected(objects.filter((o) => !o.hidden && !o.locked).map((o) => o.id));
      else if (mod && k === "d") { if (selected.length && !readOnly) { const r = duplicate(objects, selected); setObjects(r.objects); setSelected(r.ids); } }
      else if (mod && k === "g") { if (selected.length) { const group = e.shiftKey ? null : uid(); setObjects(objects.map((o) => (selected.includes(o.id) ? { ...o, group } : o))); } }
      else if (mod && k === "s") flush();
      else if (mod) return;
      else if (k === "delete" || k === "backspace") { if (!canvas.current?.deleteNode() && selected.length) { setObjects(remove(objects, selected)); setSelected([]); } }
      else if (k === "escape") { canvas.current?.cancel(); setSelected([]); }
      else if (k === "enter") canvas.current?.finish();
      else if (k.startsWith("arrow") && selected.length) { const step = e.shiftKey ? 5 : 0.5; setObjects(transform(objects, selected, translation(k === "arrowleft" ? -step : k === "arrowright" ? step : 0, k === "arrowup" ? -step : k === "arrowdown" ? step : 0))); }
      else if (k === "+" || k === "=") canvas.current?.zoom(1.25);
      else if (k === "-") canvas.current?.zoom(0.8);
      else if (k === "0") canvas.current?.fit();
      else { const found = TOOLS.find((x) => x[3] === k); if (!found) return; setTool(found[0]); }
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [selected, readOnly]);

  const exportAs = async (format) => {
    if (!readOnly && !(await flush())) return;
    try { await download(`/designs/${id}/export`, undefined, { format }); refreshData(); } catch (e) { toast.error(getErrorMessage(e)); }
  };
  const newVersion = async () => {
    try { if (!readOnly && !(await flush())) return; await send("post", `/designs/${id}/versions`, { note: "" }); toast.success(t("Version saved")); await load(); } catch (e) { toast.error(getErrorMessage(e)); }
  };

  if (loadError) return <div className="p-6"><Problem error={loadError} onRetry={load} /><Link className="link" to="/designs">{t("Design studio")}</Link></div>;
  if (!doc || !settings) return <PageLoader />;
  const index = sim === null ? null : Math.min(sim, compiled?.count || 0);
  const SAVE = { saved: "Saved", saving: "Saving…", waiting: "Not saved yet", failed: "Could not save", stale: "Changed elsewhere" };
  const icon = "flex size-9 shrink-0 items-center justify-center rounded-md border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-40";
  const tabs = [["object", "Object"], ["layers", "Layers"], ["add", "Add"], ["design", "Design"]];
  return (
    <div className="flex h-dvh flex-col bg-white">
      <header className="flex flex-wrap items-center gap-2 border-b border-stone-200 px-3 py-2">
        <Link to={`/designs/${id}`} className={icon} aria-label={t("Back")}><ArrowLeft className="size-4" /></Link>
        <div className="mr-auto min-w-0"><h1 className="truncate text-sm font-semibold">{meta.name}</h1><p className="text-xs text-stone-500" aria-live="polite">{meta.code} · {t("Version")} {meta.version} · {readOnly ? t("Read only") : <span className={save === "failed" || save === "stale" ? "text-red-700" : ""}>{t(SAVE[save])}</span>}{compiled && ` · ${num(compiled.stats.stitches)} ${t("stitches")}`}{busy && ` · ${t("Working…")} ${Math.round(progress * 100)}%`}</p></div>
        <button className={icon} aria-label={t("Undo")} title={`${t("Undo")} (Ctrl+Z)`} disabled={!history.past.length || readOnly} onClick={undo}><Undo2 className="size-4" /></button>
        <button className={icon} aria-label={t("Redo")} title={`${t("Redo")} (Ctrl+Y)`} disabled={!history.future.length || readOnly} onClick={redo}><Redo2 className="size-4" /></button>
        <div role="group" aria-label={t("View")} className="flex overflow-hidden rounded-md border border-stone-300">
          {[["design", "Design"], ["stitch", "Stitches"], ["3d", "3D"]].map(([key, label]) => <button key={key} disabled={doc.imported && key === "design"} aria-pressed={mode === key} onClick={() => { setMode(key); setSim(null); }} className={`h-9 px-3 text-sm disabled:opacity-40 ${mode === key ? "bg-teal-700 text-white" : "bg-white hover:bg-stone-50"}`}>{key === "3d" && <Box className="mr-1 inline size-4" />}{t(label)}</button>)}
        </div>
        <Button size="sm" variant="secondary" onClick={() => { if (sim === null) { setMode("stitch"); setSim(0); } else setSim(null); }}>{t(sim === null ? "Simulate" : "Close simulator")}</Button>
        {can("designs", "export") && <Menu text={t("Export")} icon={Download} items={FORMATS.map((f) => ({ label: f.toUpperCase(), onClick: () => exportAs(f) }))} />}
        {can("designs", "edit") && <Button size="sm" variant="secondary" onClick={newVersion}>{t("Save version")}</Button>}
        <button className={`${icon} lg:hidden`} aria-label={t("Panels")} aria-pressed={panel} onClick={() => setPanel(!panel)}><PanelRight className="size-4" /></button>
      </header>
      {save === "stale" && <p className="flex flex-wrap items-center gap-3 bg-red-50 px-4 py-2 text-sm text-red-800">{t("This design was changed somewhere else. Your last changes here are not saved.")}<Button size="sm" variant="secondary" onClick={load}>{t("Reload design")}</Button></p>}
      {save === "failed" && <p className="flex flex-wrap items-center gap-3 bg-amber-50 px-4 py-2 text-sm">{t("Could not save. Your work is still on this screen.")}<Button size="sm" variant="secondary" onClick={flush}>{t("Try again")}</Button></p>}
      {compileError && <p className="bg-red-50 px-4 py-2 text-sm text-red-800">{t(compileError === "TOO_MANY_STITCHES" ? "This design has too many stitches. Make the fills smaller or less dense." : "The stitches could not be made from this design.")}</p>}
      <div className="relative flex min-h-0 flex-1 flex-col-reverse sm:flex-row">
        {mode === "design" && !readOnly && (
          <nav aria-label={t("Tools")} className="flex shrink-0 gap-1 overflow-x-auto border-t border-stone-200 p-1.5 sm:flex-col sm:overflow-y-auto sm:border-t-0 sm:border-r">
            {TOOLS.map(([key, label, I]) => <button key={key} title={t(label)} aria-label={t(label)} aria-pressed={tool === key} onClick={() => setTool(key)} className={`flex size-11 shrink-0 items-center justify-center rounded-md ${tool === key ? "bg-teal-700 text-white" : "hover:bg-stone-100"}`}><I className="size-5" /></button>)}
            {tool === "polygon" && <input type="number" aria-label={t("Sides")} title={t("Sides")} className="control h-9 w-11 px-1 text-center" min="3" max="24" value={sides} onChange={(e) => setSides(Math.min(24, Math.max(3, Number(e.target.value) || 3)))} />}
          </nav>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            {mode === "3d" ? (compiled ? <Suspense fallback={<PageLoader />}><Preview3D compiled={compiled} frame={doc.frame} /></Suspense> : <PageLoader />)
              : <Canvas doc={doc} mode={mode} compiled={compiled} simIndex={index} tool={tool} sides={sides} selected={selected} options={options} apiRef={canvas} readOnly={readOnly} onSelect={(ids) => { setSelected(withGroups(latest.current.objects || [], ids)); if (ids.length) setTab("object"); }} onCommit={setObjects} onDraw={onDraw} />}
            {mode !== "3d" && <div className="absolute right-3 bottom-3 flex gap-1">
              <button className={icon} aria-label={t("Zoom out")} onClick={() => canvas.current?.zoom(0.8)}><Minus className="size-4" /></button>
              <button className={icon} aria-label={t("Zoom in")} onClick={() => canvas.current?.zoom(1.25)}><Plus className="size-4" /></button>
              <button className={icon} aria-label={t("Fit to screen")} onClick={() => canvas.current?.fit()}><Maximize className="size-4" /></button>
            </div>}
            {["polyline", "bezier", "manual"].includes(tool) && mode === "design" && <Button size="sm" className="!absolute bottom-3 left-8" onClick={() => canvas.current?.finish()}>{t("Finish line")}</Button>}
          </div>
          {sim !== null && mode === "stitch" && compiled && <Simulator count={compiled.count} index={index} onIndex={setSim} rpm={settings.costDefaults.rpm} />}
        </div>
        <aside className={`${panel ? "absolute inset-y-0 right-0 z-20 flex w-80 max-w-full shadow-xl" : "hidden"} flex-col border-l border-stone-200 bg-white lg:static lg:flex lg:w-80 lg:shadow-none`}>
          <div role="tablist" className="flex shrink-0 border-b border-stone-200">{tabs.map(([key, label]) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`h-10 flex-1 text-sm ${tab === key ? "border-b-2 border-teal-700 font-medium text-teal-900" : "text-stone-500"}`}>{t(label)}</button>)}</div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === "object" && <ObjectPanel doc={doc} selected={selected} onSelect={setSelected} onCommit={setObjects} brush={brush} setBrush={setBrush} readOnly={readOnly || !!doc.imported} />}
            {tab === "layers" && <LayersPanel doc={doc} selected={selected} onSelect={setSelected} onCommit={setObjects} readOnly={readOnly} />}
            {tab === "add" && <AddPanel doc={doc} brush={brush} onAdd={add} readOnly={readOnly || !!doc.imported} />}
            {tab === "design" && <DesignPanel doc={doc} onDoc={commit} compiled={compiled} options={options} setOptions={setOptions} readOnly={readOnly} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
