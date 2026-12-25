import { emailField, nameField, passwordField, phoneField } from "../auth/auth.validation.js";
import { objectId, optId, z } from "../../core/validation.js";
import { STAFF_ROLES } from "../../config/roles.js";

const email = z.preprocess((v) => v || undefined, emailField.optional());
export const createStaff = z.object({ name: nameField, phone: phoneField, email, password: passwordField, role: z.enum(STAFF_ROLES), branchIds: z.array(objectId).max(50).default([]), employeeId: optId, language: z.enum(["en", "gu", "hi"]).default("en") });
export const updateStaff = z.object({ name: nameField, phone: phoneField, email, role: z.enum(STAFF_ROLES), branchIds: z.array(objectId).max(50), employeeId: optId, isActive: z.boolean() }).partial();
export const resetPassword = z.object({ password: passwordField });
