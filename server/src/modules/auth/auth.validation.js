import { z } from "zod";

// ---------- Reusable field rules (also used by the user module) ----------
export const emailField = z.string().trim().toLowerCase().email("Enter a valid email");

export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");

export const nameField = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(60, "Name must be at most 60 characters");

// Accepts "+91 98765-43210" and stores "+919876543210"
export const phoneField = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^\+?[1-9]\d{9,14}$/, "Enter a valid phone number"));

const otpField = z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits");

// ---------- Request bodies ----------
export const registerSchema = z.object({
  name: nameField,
  email: emailField,
  phone: phoneField,
  password: passwordField,
  // A sign-up always creates a new business and its owner; there is no role to choose
  businessName: z.string("This field is required").trim().min(2, "Enter your business name").max(120, "Text is too long"),
  language: z.enum(["en", "gu", "hi"]).default("en"),
});

// Email, or the phone number for staff without email
const loginField = z.string("Enter your email or phone").trim().toLowerCase().min(1, "Enter your email or phone").max(120)
  .transform((v) => (v.includes("@") ? v : v.replace(/[\s()-]/g, "")));
export const loginSchema = z.object({
  email: loginField,
  password: z.string().min(1, "Password is required"),
});

export const emailOnlySchema = z.object({ email: emailField });

export const verifyEmailSchema = z.object({ email: emailField, otp: otpField });

export const resetPasswordSchema = z.object({
  email: emailField,
  otp: otpField,
  password: passwordField,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordField,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "New password must be different",
  });
