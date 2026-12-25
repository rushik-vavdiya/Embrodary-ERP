import { defineModel } from "./model.js";
import { financialYear } from "../../../shared/format.js";

const Counter = defineModel("Counter", { key: { type: String, required: true }, value: { type: Number, default: 0 } }, { indexes: [[{ key: 1 }, { unique: true }]] });

// Numbering is set by the owner: { prefix: "INV", pattern: "{prefix}/{fy}/{no}", pad: 4 }.
// Taken inside the caller's transaction, so a failed save leaves no gap.
export const nextNumber = async (ctx, type, day = ctx.today()) => {
  const rule = ctx.settings.numbering?.[type] || { prefix: type.toUpperCase().slice(0, 3), pad: 4 };
  const fy = financialYear(day, ctx.settings.fyStartMonth || 4);
  const c = await Counter.findOneAndUpdate({ businessId: ctx.businessId, key: `${type}:${fy}` }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return (rule.pattern || "{prefix}/{fy}/{no}").replace("{prefix}", rule.prefix).replace("{fy}", fy).replace("{no}", String(c.value).padStart(rule.pad || 4, "0"));
};
export const nextCode = async (ctx, prefix) => {
  const c = await Counter.findOneAndUpdate({ businessId: ctx.businessId, key: `code:${prefix}` }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" });
  return `${prefix}-${String(c.value).padStart(3, "0")}`;
};
