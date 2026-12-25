import { defineModel, ref } from "./model.js";

export const AuditLog = defineModel("AuditLog", {
  userId: ref("User"), userName: String, action: { type: String, required: true }, entity: { type: String, required: true }, entityId: String,
  label: String, before: Object, after: Object, ip: String,
}, { indexes: [[{ entity: 1, entityId: 1, createdAt: -1 }]], minimize: true });
