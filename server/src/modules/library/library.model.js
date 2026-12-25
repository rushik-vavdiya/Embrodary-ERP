import { defineModel, text } from "../../core/model.js";

// Section 3 of the brief: one collection, one `type` per list. `attrs` holds the values
// described in library.types.js, so the owner can manage every list from the same screen.
export const LibraryItem = defineModel("LibraryItem", {
  type: { type: String, required: true }, code: { type: String, required: true, trim: true }, name: { type: String, required: true, trim: true },
  nameGu: text, nameHi: text, attrs: { type: Object, default: {} }, active: { type: Boolean, default: true }, isPreset: Boolean, note: text,
}, { minimize: false, indexes: [[{ type: 1, code: 1 }, { unique: true }]] });
