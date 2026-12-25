import mongoose from "mongoose";
import { ApiError } from "../../utils/ApiError.js";
import { ROLES } from "../../config/roles.js";
import { createBusiness } from "../business/business.service.js";
import { kickUser } from "../../core/realtime.js";
import { sendMail } from "../../config/mailer.js";
import { uploadImage } from "../../config/cloudinary.js";
import { User } from "../user/user.model.js";
import { Session } from "./session.model.js";
import { OTP_PURPOSE } from "./otp.model.js";
import { createOtp, verifyOtp } from "./otp.service.js";
import { verifyEmailMail, resetPasswordMail } from "./auth.emails.js";
import {
  signAccessToken,
  createSession,
  rotateSession,
  deleteSession,
  deleteAllSessions,
  hashToken,
} from "./token.service.js";

// Login result used by login, verify email and refresh
const issueTokens = async (user, req) => ({
  user,
  accessToken: signAccessToken(user),
  refreshToken: await createSession(user._id, req),
});

const sendVerificationCode = async (user) => {
  const code = await createOtp(user._id, OTP_PURPOSE.VERIFY_EMAIL);
  await sendMail({ to: user.email, ...verifyEmailMail(user.name, code) });
};

// ---------------- Register ----------------
export const register = async (data, file) => {
  const taken = await User.findOne({ $or: [{ email: data.email }, { phone: data.phone }] });
  if (taken) {
    const field = taken.email === data.email ? "email" : "phone";
    throw new ApiError(409, `This ${field} is already registered`, {
      errors: [{ field, message: `This ${field} is already registered` }],
    });
  }

  const avatar = file ? await uploadImage(file.buffer) : undefined;

  // New business + owner together: either both exist or neither
  const { businessName, ...person } = data;
  const user = await mongoose.connection.transaction(async () => {
    const { business } = await createBusiness({ name: businessName, email: data.email, phone: data.phone });
    return new User({ ...person, avatar, role: ROLES.OWNER, businessId: business._id }).save();
  });

  await sendVerificationCode(user);
  return { email: user.email };
};

// ---------------- Email verification ----------------
export const resendVerification = async (email) => {
  const user = await User.findOne({ email });
  // Same answer whether or not the email exists, so emails cannot be guessed
  if (!user || user.isEmailVerified) return;
  await sendVerificationCode(user);
};

export const verifyEmail = async ({ email, otp }, req) => {
  const user = await User.findOne({ email });
  if (!user) throw new ApiError(400, "Code expired. Please request a new one.");
  if (user.isEmailVerified) throw new ApiError(400, "Email is already verified. Please log in.");

  await verifyOtp(user._id, OTP_PURPOSE.VERIFY_EMAIL, otp);

  user.isEmailVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  return issueTokens(user, req); // logs the user in straight away
};

// ---------------- Login / refresh / logout ----------------
export const login = async ({ email, password }, req) => {
  const phone = /^\d{10}$/.test(email) ? [email, `+91${email}`, `91${email}`] : [email, `+${email}`];
  const user = await User.findOne(email.includes("@") ? { email } : { phone: { $in: phone } }).select("+password");
  if (!user || !(await user.checkPassword(password))) {
    throw new ApiError(401, "Wrong email, phone or password");
  }
  if (!user.isActive) {
    throw new ApiError(403, "Your account is blocked. Please contact support.", {
      code: "ACCOUNT_BLOCKED",
    });
  }
  // Staff logins are created by the owner, so only sign-ups need to prove their email
  if (!user.isEmailVerified && user.role === ROLES.OWNER) {
    // Send a fresh code; ignore "please wait" if one was sent a moment ago
    await sendVerificationCode(user).catch((error) => {
      if (error.code !== "OTP_COOLDOWN") throw error;
    });
    throw new ApiError(403, "Please verify your email. We sent you a code.", {
      code: "EMAIL_NOT_VERIFIED",
    });
  }

  user.lastLoginAt = new Date();
  await user.save();
  return issueTokens(user, req);
};

export const refresh = async (refreshToken, req) => {
  if (!refreshToken) throw new ApiError(401, "Please log in", { code: "NO_SESSION" });

  const result = await rotateSession(refreshToken, req);
  if (!result) throw new ApiError(401, "Session expired. Please log in again.", { code: "NO_SESSION" });

  const user = await User.findById(result.session.user);
  if (!user || !user.isActive) {
    await result.session.deleteOne();
    throw new ApiError(401, "Session expired. Please log in again.", { code: "NO_SESSION" });
  }

  return { user, accessToken: signAccessToken(user), refreshToken: result.token };
};

export const logout = async (refreshToken) => {
  if (refreshToken) await deleteSession(refreshToken);
};

export const logoutAll = async (userId) => { await deleteAllSessions(userId); kickUser(userId); };

// ---------------- Forgot / reset password ----------------
export const forgotPassword = async (email) => {
  const user = await User.findOne({ email });
  if (!user || !user.isActive) return; // same answer either way

  try {
    const code = await createOtp(user._id, OTP_PURPOSE.RESET_PASSWORD);
    await sendMail({ to: user.email, ...resetPasswordMail(user.name, code) });
  } catch (error) {
    if (error.code !== "OTP_COOLDOWN") throw error;
  }
};

export const resetPassword = async ({ email, otp, password }) => {
  const user = await User.findOne({ email });
  if (!user) throw new ApiError(400, "Code expired. Please request a new one.");

  await verifyOtp(user._id, OTP_PURPOSE.RESET_PASSWORD, otp);

  user.password = password;
  user.mustChangePassword = false;
  user.isEmailVerified = true; // the code proved they own the inbox
  await user.save();

  await deleteAllSessions(user._id); // log out every device
};

export const changePassword = async (userId, { currentPassword, newPassword }, currentToken) => {
  const user = await User.findById(userId).select("+password");
  if (!(await user.checkPassword(currentPassword))) {
    throw new ApiError(400, "Current password is wrong", {
      errors: [{ field: "currentPassword", message: "Current password is wrong" }],
    });
  }
  user.password = newPassword;
  user.mustChangePassword = false;
  await user.save();

  // Keep this device logged in, log out the others
  await deleteAllSessions(user._id, currentToken);

  // Old access tokens stop working after a password change, so send a new one
  return { user, accessToken: signAccessToken(user) };
};

// ---------------- Devices (sessions) ----------------
export const listSessions = async (userId, currentToken) => {
  const currentHash = currentToken ? hashToken(currentToken) : null;
  const sessions = await Session.find({ user: userId }).sort({ lastUsedAt: -1 }).lean();
  return sessions.map((s) => ({
    id: s._id,
    userAgent: s.userAgent,
    ip: s.ip,
    createdAt: s.createdAt,
    lastUsedAt: s.lastUsedAt,
    isCurrent: s.tokenHash === currentHash,
  }));
};

export const revokeSession = async (userId, sessionId) => {
  const result = await Session.deleteOne({ _id: sessionId, user: userId });
  if (!result.deletedCount) throw new ApiError(404, "Session not found");
};
