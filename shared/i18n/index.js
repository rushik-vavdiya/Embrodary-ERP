// One table for the whole product: "English|Gujarati|Hindi" per line. The English text is the key.
export const LANGUAGES = ["en", "gu", "hi"];
export const parseStrings = (text) => {
  const gu = {}, hi = {};
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const [en, g, h] = line.split("|");
    if (g && h) { gu[en] = g; hi[en] = h; }
  }
  return { gu, hi };
};
export const fill = (text, params) => (params ? text.replace(/\{\{(\w+)\}\}/g, (m, k) => params[k] ?? m) : text);
// "per_1000_stitches" -> "Per 1000 stitches": the label used for codes stored in the database
export const humanise = (code) => { const s = String(code ?? "").replace(/_/g, " ").trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
