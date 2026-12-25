import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { t } from "../core/i18n.js";

const limitMessage = (message) => (req) => ({ success: false, message: t(req.lang, message), code: "TOO_MANY_REQUESTS" });
const skip = () => env.NODE_ENV === "test"; // tests log in hundreds of times

// Login / register: slows down password guessing
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Too many attempts. Please try again in 15 minutes."),
});

// OTP and email routes: stops code guessing and email spam
export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skip,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Too many requests. Please try again later."),
});

// Whole API: a high safety limit (a factory shares one internet address, and screens refresh live)
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5000,
  skip,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Too many requests. Please slow down."),
});

// Public links (design approval) and the machine data API
export const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  skip,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Too many requests. Please slow down."),
});
export const ingestLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 1200,
  skip,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Too many requests. Please slow down."),
});
