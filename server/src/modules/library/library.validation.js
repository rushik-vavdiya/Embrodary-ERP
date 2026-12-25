import { name, str, z } from "../../core/validation.js";
import { LIBRARY_TYPES } from "./library.types.js";

const field = (f) => {
  if (f.type === "number") return z.number("Enter a number").min(-1000).max(1e12).nullish();
  if (f.type === "money") return z.number("Enter a number").int("Amounts must be whole paise").min(0, "Must be zero or more").nullish();
  if (f.type === "boolean") return z.boolean().nullish();
  if (f.type === "select") return z.preprocess((v) => v || null, z.enum(f.options).nullish());
  if (f.type === "color") return z.preprocess((v) => v || null, z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a colour").nullish());
  return str(200).nullish();
};
export const attrsSchema = Object.fromEntries(Object.entries(LIBRARY_TYPES).map(([type, def]) => [type, z.object(Object.fromEntries(def.fields.map((f) => [f.key, field(f)])))]));
const base = { name, code: str(60).optional(), nameGu: str(120).optional(), nameHi: str(120).optional(), note: str(300).optional(), active: z.boolean().optional() };
const checkAttrs = (data, issue) => {
  const r = attrsSchema[data.type].safeParse(data.attrs || {});
  if (r.success) return { ...data, attrs: r.data };
  r.error.issues.forEach((i) => issue.addIssue({ code: "custom", path: ["attrs", ...i.path], message: i.message }));
  return z.NEVER;
};
const type = z.enum(Object.keys(LIBRARY_TYPES));
export const createSchema = z.object({ ...base, type, attrs: z.record(z.string(), z.any()).optional() }).transform(checkAttrs);
export const updateSchema = z.object({ ...base, name: name.optional(), attrs: z.record(z.string(), z.any()).optional() });
