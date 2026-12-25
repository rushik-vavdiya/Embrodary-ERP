// Stitch generation runs here so that large designs never freeze the screen
import { compile } from "../../../shared/stitch-engine/compile.js";

self.onmessage = ({ data: { id, doc } }) => {
  try {
    let last = 0;
    const r = compile(doc, (p) => { if (p - last >= 0.1) { last = p; self.postMessage({ id, progress: p }); } });
    self.postMessage({ id, result: r }, [r.x.buffer, r.y.buffer, r.cmd.buffer, r.obj.buffer]);
  } catch (e) {
    self.postMessage({ id, error: e.message });
  }
};
