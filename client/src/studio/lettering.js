// Real shaping with HarfBuzz, so Gujarati and Hindi vowel signs and joined letters come out correctly
import { parsePath, transformSubpaths } from "../../../shared/stitch-engine/shapes.js";
import latinBold from "../../../server/fonts/NotoSans-Bold.ttf?url";
import latinRegular from "../../../server/fonts/NotoSans-Regular.ttf?url";
import gujaratiBold from "../../../server/fonts/NotoSansGujarati-Bold.ttf?url";
import gujaratiRegular from "../../../server/fonts/NotoSansGujarati-Regular.ttf?url";
import devanagariBold from "../../../server/fonts/NotoSansDevanagari-Bold.ttf?url";
import devanagariRegular from "../../../server/fonts/NotoSansDevanagari-Regular.ttf?url";

const URLS = { bold: { latin: latinBold, gujarati: gujaratiBold, devanagari: devanagariBold }, regular: { latin: latinRegular, gujarati: gujaratiRegular, devanagari: devanagariRegular } };
const scriptOf = (ch) => { const c = ch.codePointAt(0); return c >= 0x0a80 && c <= 0x0aff ? "gujarati" : c >= 0x0900 && c <= 0x097f ? "devanagari" : /[\s\d.,!?&()'"-]/.test(ch) ? null : "latin"; };
// Text is split into runs of one script; spaces and digits stay with the run before them
export const runs = (text) => {
  const out = [];
  for (const ch of text) {
    const script = scriptOf(ch), last = out[out.length - 1];
    if (last && (!script || last.script === script || !last.script)) { last.text += ch; last.script ||= script; } else out.push({ script, text: ch });
  }
  return out.map((r) => ({ ...r, script: r.script || "latin" }));
};
const fonts = new Map();
const load = (hb, url) => {
  if (!fonts.has(url)) fonts.set(url, fetch(url).then((r) => r.arrayBuffer()).then((buf) => { const face = new hb.Face(new hb.Blob(buf)); return { font: new hb.Font(face), upem: face.upem }; }));
  return fonts.get(url);
};
// Returns one list of subpaths per letter cluster, centred on (0, 0). Size is the line height in mm.
export const textToGlyphs = async (text, { size = 20, spacing = 0, weight = "bold" }) => {
  const hb = await import("harfbuzzjs"), glyphs = [];
  let pen = 0;
  for (const run of runs(text)) {
    const { font, upem } = await load(hb, URLS[weight][run.script]), buffer = new hb.Buffer(), k = size / upem;
    buffer.addText(run.text);
    buffer.guessSegmentProperties();
    hb.shape(font, buffer);
    for (const g of buffer.getGlyphInfosAndPositions()) {
      const d = font.glyphToPath(g.codepoint);
      if (d) glyphs.push(transformSubpaths(parsePath(d), [k, 0, 0, -k, pen + g.xOffset * k, -g.yOffset * k]));
      pen += g.xAdvance * k + (g.xAdvance ? spacing : 0);
    }
  }
  const shift = [1, 0, 0, 1, -pen / 2, size * 0.3];
  return glyphs.filter((g) => g.length).map((g) => transformSubpaths(g, shift));
};
