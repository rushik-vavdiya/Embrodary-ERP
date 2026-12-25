import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipBack, SkipForward, Square } from "lucide-react";
import { useErp } from "../context/BusinessProvider.jsx";

const SPEEDS = [0.5, 1, 4, 16, 64, 256];
// Play, pause, step, scrub and change speed. 1× is the real machine speed set in Settings.
export default function Simulator({ count, index, onIndex, rpm }) {
  const { t, num } = useErp(), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(16), at = useRef(index);
  at.current = index;
  useEffect(() => {
    if (!playing) return;
    let frame, last = performance.now(), carry = 0;
    const tick = (now) => {
      carry += ((now - last) / 1000) * (rpm / 60) * speed;
      last = now;
      const step = Math.floor(carry);
      if (step) {
        carry -= step;
        const next = Math.min(count, at.current + step);
        at.current = next;
        onIndex(next);
        if (next >= count) return setPlaying(false);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, rpm, count]);
  const button = "flex size-10 items-center justify-center rounded-md border border-stone-300 bg-white hover:bg-stone-50";
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-stone-200 bg-white px-3 py-2">
      <button className={button} aria-label={t(playing ? "Pause" : "Play")} onClick={() => { if (!playing && index >= count) onIndex(0); setPlaying(!playing); }}>{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
      <button className={button} aria-label={t("Stop")} onClick={() => { setPlaying(false); onIndex(0); }}><Square className="size-4" /></button>
      <button className={button} aria-label={t("Back one stitch")} onClick={() => { setPlaying(false); onIndex(Math.max(0, index - 1)); }}><SkipBack className="size-4" /></button>
      <button className={button} aria-label={t("Forward one stitch")} onClick={() => { setPlaying(false); onIndex(Math.min(count, index + 1)); }}><SkipForward className="size-4" /></button>
      <input type="range" aria-label={t("Position")} className="min-w-40 flex-1 accent-teal-700" min="0" max={count} value={Math.min(index, count)} onChange={(e) => onIndex(Number(e.target.value))} />
      <span className="text-sm tabular-nums">{num(Math.min(index, count))} / {num(count)}</span>
      <label className="flex items-center gap-1.5 text-sm">{t("Speed")}<select className="control h-9 w-24 py-0" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select></label>
    </div>
  );
}
