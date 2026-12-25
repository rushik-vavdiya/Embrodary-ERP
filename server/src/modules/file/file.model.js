import { defineModel, text } from "../../core/model.js";

// Private files (defect photos, staff documents). Kept in the database and served only
// after the tenant check, unlike public Cloudinary avatars.
export const Attachment = defineModel("Attachment", { name: text, type: { type: String, required: true }, size: Number, module: { type: String, required: true }, data: { type: Buffer, required: true } });
