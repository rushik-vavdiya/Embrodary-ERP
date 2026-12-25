import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as authService from "./auth.service.js";
import { REFRESH_COOKIE, setRefreshCookie, clearRefreshCookie } from "./auth.cookie.js";

// Puts the refresh token in the cookie and returns the rest as JSON
const sendLogin = (res, message, { user, accessToken, refreshToken }) => {
  setRefreshCookie(res, refreshToken);
  return sendResponse(res, 200, message, { user, accessToken });
};

const getRefreshToken = (req) => req.cookies?.[REFRESH_COOKIE];

export const register = asyncHandler(async (req, res) => {
  const data = await authService.register(req.body, req.file);
  sendResponse(res, 201, "Account created. Check your email for the verification code.", data);
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await authService.verifyEmail(req.body, req);
  sendLogin(res, "Email verified. Welcome!", result);
});

export const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerification(req.body.email);
  sendResponse(res, 200, "If this email needs verifying, a new code is on its way.");
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, req);
  sendLogin(res, "Logged in", result);
});

export const refresh = asyncHandler(async (req, res) => {
  try {
    const result = await authService.refresh(getRefreshToken(req), req);
    sendLogin(res, "Token refreshed", result);
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(getRefreshToken(req));
  clearRefreshCookie(res);
  sendResponse(res, 200, "Logged out");
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user._id);
  clearRefreshCookie(res);
  sendResponse(res, 200, "Logged out from all devices");
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  sendResponse(res, 200, "If an account exists for this email, a reset code is on its way.");
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  clearRefreshCookie(res);
  sendResponse(res, 200, "Password changed. Please log in with your new password.");
});

export const changePassword = asyncHandler(async (req, res) => {
  const data = await authService.changePassword(req.user._id, req.body, getRefreshToken(req));
  sendResponse(res, 200, "Password changed. Other devices were logged out.", data);
});

export const getMe = asyncHandler(async (req, res) => {
  sendResponse(res, 200, "Current user", { user: req.user });
});

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await authService.listSessions(req.user._id, getRefreshToken(req));
  sendResponse(res, 200, "Active devices", { sessions });
});

export const revokeSession = asyncHandler(async (req, res) => {
  await authService.revokeSession(req.user._id, req.params.id);
  sendResponse(res, 200, "Device logged out");
});
