import { defineModel, day, num, ref, text } from "../../core/model.js";

export const DESIGN_STATUSES = ["draft", "in_review", "changes_requested", "approved"];
export const Design = defineModel("Design", {
  code: text, name: { type: String, required: true, trim: true }, partyId: ref("Party"), productType: text, fabricType: text, workType: text, tags: [String], notes: text, status: { type: String, enum: DESIGN_STATUSES, default: "draft" },
  version: { type: Number, default: 1 }, revision: { type: Number, default: 0 }, data: Buffer, // the working copy, gzipped JSON
  imported: String, stats: Object, colors: [Object], warnings: [Object], thumb: Object, approvedBy: text, approvedAt: Date, approvedDay: day, rpm: num,
  share: { hash: { type: String, index: true, sparse: true }, expiresAt: Date }, comments: [{ by: text, at: { type: Date, default: Date.now }, text, version: Number, fromCustomer: Boolean, decision: String }],
}, { minimize: false, indexes: [[{ code: 1 }, { unique: true }], [{ status: 1 }]] });
export const DesignVersion = defineModel("DesignVersion", { designId: ref("Design", { required: true }), no: { type: Number, required: true }, note: text, by: text, data: Buffer, stats: Object, colors: [Object], thumb: Object }, { minimize: false, indexes: [[{ designId: 1, no: 1 }, { unique: true }]] });
export const StitchFile = defineModel("StitchFile", { designId: ref("Design", { required: true }), version: Number, format: String, name: text, size: Number, sha256: String, stitches: Number, by: text, data: { type: Buffer, required: true } }, { indexes: [[{ designId: 1, createdAt: -1 }]] });
