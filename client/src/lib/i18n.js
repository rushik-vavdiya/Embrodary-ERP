import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import strings from "../../../shared/i18n/strings.txt?raw";
import { LANGUAGES, humanise, parseStrings } from "../../../shared/i18n/index.js";

// The English text is the key. Gujarati and Hindi come from shared/i18n/strings.txt.
const { gu, hi } = parseStrings(strings);
const KEY = "language";
const saved = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
export const LANGUAGE_NAMES = { en: "English", gu: "ગુજરાતી", hi: "हिन्दी" };

i18n.use(initReactI18next).init({
  resources: { en: { translation: {} }, gu: { translation: gu }, hi: { translation: hi } },
  lng: LANGUAGES.includes(saved) ? saved : "en", fallbackLng: false, keySeparator: false, nsSeparator: false,
  interpolation: { escapeValue: false }, returnEmptyString: false, showSupportNotice: false,
});
const apply = (lang) => { document.documentElement.lang = lang; try { localStorage.setItem(KEY, lang); } catch { /* private mode */ } };
apply(i18n.language);
i18n.on("languageChanged", apply);

export const t = (key, params) => (key ? i18n.t(key, params) : "");
export const code = (value) => (value === undefined || value === null || value === "" ? "" : t(humanise(value)));
export const lang = () => i18n.language;
export default i18n;
