import { z } from "zod";
import { ApiError } from "../utils/ApiError.js";

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id");
export const optId = z.preprocess((v) => (v === "" ? null : v), objectId.nullish());
export const dayField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date").refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date");
export const optDay = z.preprocess((v) => (v === "" ? null : v), dayField.nullish());
export const paise = z.number("Enter a number").int("Amounts must be whole paise").min(0, "Must be zero or more").max(1e13);
export const qty = z.number("Enter a number").min(0, "Must be zero or more").max(1e10);
export const positive = z.number("Enter a number").positive("Must be more than zero").max(1e10);
export const count = z.number("Enter a number").int("Enter a whole number").min(0, "Must be zero or more").max(1e10);
export const str = (max = 200) => z.string().trim().max(max, "Text is too long");
export const name = z.string("This field is required").trim().min(1, "This field is required").max(120, "Text is too long");
export const percent = z.number("Enter a number").min(0, "Must be zero or more").max(100, "Must be 100 or less");
export const reason = z.object({ reason: z.string("Give a reason").trim().min(3, "Give a reason").max(300) });
export { z };

const issues = (error) => error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
export const parse = (schema, value) => {
  const r = schema.safeParse(value ?? {});
  if (r.success) return r.data;
  const errors = issues(r.error);
  throw new ApiError(400, errors[0]?.message || "Invalid data", { errors });
};
export const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(100000).catch(1), limit: z.coerce.number().int().min(1).max(500).catch(25),
  q: z.string().max(80).catch("").default(""), sort: z.string().regex(/^-?[\w.]{1,40}$/).optional().catch(undefined),
  from: optDay.catch(undefined), to: optDay.catch(undefined), archived: z.enum(["true", "false"]).optional().catch(undefined),
});
export const rangeQuery = z.object({ from: optDay, to: optDay, branchId: optId }).loose();
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
