import { ApiError } from "../utils/ApiError.js";
import { mongoose } from "./model.js";

// Finds every id in `data` that points to another record and checks that the record
// belongs to the same business. Stops one business linking to another's data.
const collect = (schema, data, out) => {
  if (!data || typeof data !== "object") return;
  schema.eachPath((path, type) => {
    const value = path.split(".").reduce((v, k) => v?.[k], data);
    if (value === undefined || value === null || path === "businessId" || path === "createdBy") return;
    const inner = type.embeddedSchemaType || type.caster;
    if (type.schema && Array.isArray(value)) value.forEach((v) => collect(type.schema, v, out));
    else if (type.schema) collect(type.schema, value, out);
    else if (type.options?.ref) out.push([type.options.ref, value]);
    else if (Array.isArray(value) && inner?.options?.ref) value.forEach((v) => out.push([inner.options.ref, v]));
  });
};
export const assertRefs = async (ctx, Model, data) => {
  const found = [];
  collect(Model.schema, data, found);
  const groups = new Map();
  for (const [ref, id] of found) { if (ref === "Business") continue; if (!groups.has(ref)) groups.set(ref, new Set()); groups.get(ref).add(String(id?._id || id)); }
  for (const [ref, ids] of groups) {
    const n = await mongoose.model(ref).countDocuments({ _id: { $in: [...ids] }, businessId: ctx.businessId });
    if (n !== ids.size) throw new ApiError(400, "A linked record was not found", { code: "BAD_REFERENCE" });
  }
};
// populate() that can only ever return records of the same business
export const pop = (ctx, ...paths) => paths.map((p) => {
  const [path, select] = Array.isArray(p) ? p : [p, "name code number"];
  return { path, select, match: { businessId: ctx.businessId }, options: { lean: true } };
});
