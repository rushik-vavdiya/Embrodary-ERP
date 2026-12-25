import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;
export const Id = mongoose.Schema.Types.ObjectId;
export const ref = (name, extra = {}) => ({ type: Id, ...(name && { ref: name }), ...extra });
export const money = { type: Number, default: 0, validate: { validator: Number.isInteger, message: "Amounts must be whole paise" } };
export const num = { type: Number, default: 0 };
export const text = { type: String, trim: true, default: "" };
export const day = { type: String, match: /^\d{4}-\d{2}-\d{2}$/ }; // a calendar day in the business time zone

const isId = (v) => v instanceof ObjectId || (typeof v === "string" && ObjectId.isValid(v));

// TENANT GUARD. Any query on a business collection that does not name one business
// throws, so a forgotten filter becomes a crash in tests instead of a data leak.
const GUARDED = ["find", "findOne", "countDocuments", "distinct", "updateOne", "updateMany", "deleteOne", "deleteMany", "findOneAndUpdate", "findOneAndDelete", "findOneAndReplace", "replaceOne"];
export const tenantPlugin = (schema) => {
  schema.add({ businessId: { type: Id, ref: "Business", required: true, immutable: true } });
  schema.pre(GUARDED, { query: true, document: false }, function () {
    if (this.getOptions().crossTenant) return;
    if (!isId(this.getFilter().businessId)) throw new Error(`Tenant guard: ${this.model.modelName}.${this.op} without businessId`);
  });
  schema.pre("aggregate", function () {
    if (this.options.crossTenant) return;
    const id = this.pipeline()[0]?.$match?.businessId;
    if (!(id instanceof ObjectId)) throw new Error("Tenant guard: aggregate must start with $match businessId");
  });
};

export const tenantModels = [];
export const defineModel = (name, definition, { indexes = [], search, ...options } = {}) => {
  const schema = new mongoose.Schema(definition, { timestamps: true, ...options });
  tenantPlugin(schema);
  if (!schema.path("archived")) schema.add({ archived: { type: Boolean, default: false } });
  if (!schema.path("createdBy")) schema.add({ createdBy: ref("User") });
  schema.index({ businessId: 1, createdAt: -1 });
  for (const [keys, opts] of indexes) schema.index({ businessId: 1, ...keys }, opts);
  tenantModels.push(name);
  return mongoose.model(name, schema);
};
export const oid = (v) => new ObjectId(String(v));
// Stored bytes arrive as a Buffer, or as a BSON Binary when the query was lean
export const bytesOf = (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v.buffer));
export { ObjectId, mongoose };
