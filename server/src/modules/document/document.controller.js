import { LANGUAGES } from "../../../../shared/i18n/index.js";
import { handle } from "../../core/context.js";
import { sendFile } from "../../core/table.js";
import * as s from "./document.service.js";

// ?lang=gu prints a document in the customer's language
const inLang = (c, r) => (LANGUAGES.includes(r.query.lang) ? { ...c, lang: r.query.lang } : c);
export const get = handle(async (c, r, res) => { const f = await s.render(inLang(c, r), r.params.type, r.params.id); sendFile(res, f.buffer, "application/pdf", f.name); });
export const labels = handle(async (c, r, res) => sendFile(res, await s.allLabels(inLang(c, r)), "application/pdf", "machine-labels.pdf"));
