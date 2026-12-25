import { useEffect, useRef, useState } from "react";

// Compiles the newest version of the design only; a slow old run is stopped
export default function useCompiled(doc) {
  const [state, setState] = useState({ result: null, busy: false, progress: 0, error: "" }), worker = useRef(null), running = useRef(false), id = useRef(0);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (!doc) return;
    const timer = setTimeout(() => {
      if (running.current) { worker.current.terminate(); worker.current = null; }
      worker.current ||= new Worker(new URL("./compile.worker.js", import.meta.url), { type: "module" });
      const mine = ++id.current;
      running.current = true;
      setState((s) => ({ ...s, busy: true, progress: 0 }));
      worker.current.onmessage = ({ data }) => {
        if (data.id !== mine) return;
        if (data.progress !== undefined) return setState((s) => ({ ...s, progress: data.progress }));
        running.current = false;
        setState((s) => ({ result: data.result || s.result, busy: false, progress: 1, error: data.error || "" }));
      };
      worker.current.postMessage({ id: mine, doc });
    }, 250);
    return () => clearTimeout(timer);
  }, [doc]);
  return state;
}
