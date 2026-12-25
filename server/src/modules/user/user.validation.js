import { z } from "zod";
import { nameField, phoneField } from "../auth/auth.validation.js";

// Fields a user may change on their own profile (not email, role or password)
export const updateProfileSchema = z
  .object({
    name: nameField.optional(),
    phone: phoneField.optional(),
    language: z.enum(["en", "gu", "hi"]).optional(),
    mutedAlerts: z.array(z.string().max(40)).max(40).optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Nothing to update",
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Password is required"),
});
