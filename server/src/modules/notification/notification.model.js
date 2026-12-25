import mongoose from "mongoose";
import { defineModel, ref, text } from "../../core/model.js";

export const Notification = defineModel("Notification", {
  userId: ref("User", { required: true }), type: { type: String, required: true }, key: { type: String, required: true }, params: Object, link: text, severity: { type: String, enum: ["info", "success", "warning", "error"], default: "info" }, dedupe: { type: String, required: true }, readAt: Date, expiresAt: Date,
}, { indexes: [[{ userId: 1, dedupe: 1 }, { unique: true }], [{ userId: 1, readAt: 1 }]] });
Notification.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Only one server at a time runs the alert checks
export const JobLock = mongoose.model("JobLock", new mongoose.Schema({ _id: String, until: Date }));
