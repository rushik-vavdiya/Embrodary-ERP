import { Router } from "express";
import * as auth from "./auth.controller.js";
import * as schema from "./auth.validation.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { protect } from "../../middlewares/auth.middleware.js";
import { uploadAvatar } from "../../middlewares/upload.middleware.js";
import { authLimiter, otpLimiter } from "../../middlewares/rateLimit.middleware.js";

const router = Router();

// Public
router.post("/register", authLimiter, uploadAvatar, validate(schema.registerSchema), auth.register);
router.post("/login", authLimiter, validate(schema.loginSchema), auth.login);
router.post("/refresh", auth.refresh);
router.post("/logout", auth.logout);

router.post("/verify-email", otpLimiter, validate(schema.verifyEmailSchema), auth.verifyEmail);
router.post("/resend-verification", otpLimiter, validate(schema.emailOnlySchema), auth.resendVerification);
router.post("/forgot-password", otpLimiter, validate(schema.emailOnlySchema), auth.forgotPassword);
router.post("/reset-password", otpLimiter, validate(schema.resetPasswordSchema), auth.resetPassword);

// Logged in
router.get("/me", protect, auth.getMe);
router.post("/change-password", protect, validate(schema.changePasswordSchema), auth.changePassword);
router.post("/logout-all", protect, auth.logoutAll);
router.get("/sessions", protect, auth.listSessions);
router.delete("/sessions/:id", protect, auth.revokeSession);

export default router;
