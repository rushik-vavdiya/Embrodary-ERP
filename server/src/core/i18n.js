import { readFileSync } from "node:fs";
import { LANGUAGES, fill, humanise, parseStrings } from "../../../shared/i18n/index.js";

const table = parseStrings(readFileSync(new URL("../../../shared/i18n/strings.txt", import.meta.url), "utf8"));
export const t = (lang, text, params) => fill(table[lang]?.[text] || text, params);
export const label = (lang, code) => t(lang, humanise(code));
export const pickLang = (req) => {
  const wanted = String(req.get?.("accept-language") || "").slice(0, 2);
  return LANGUAGES.includes(wanted) ? wanted : "en";
};
