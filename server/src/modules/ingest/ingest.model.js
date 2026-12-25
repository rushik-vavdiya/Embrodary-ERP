import { defineModel, ref, text } from "../../core/model.js";

export const ApiKey = defineModel("ApiKey", { name: { type: String, required: true }, keyHash: { type: String, required: true, unique: true }, hint: text, applyStatus: { type: Boolean, default: false }, machineIds: [ref("Machine")], lastUsedAt: Date, revokedAt: Date });
// Counts sent by hardware. Kept apart: they never change orders, stock or production entries.
export const MachineReading = defineModel("MachineReading", { keyId: ref("ApiKey", { required: true }), eventId: { type: String, required: true }, machineId: ref("Machine", { required: true }), type: { type: String, enum: ["status", "count"], required: true }, status: String, stitches: Number, pieces: Number, rpm: Number, at: { type: Date, required: true } }, { indexes: [[{ keyId: 1, eventId: 1 }, { unique: true }], [{ machineId: 1, at: -1 }]] });
