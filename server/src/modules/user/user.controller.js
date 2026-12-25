import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { clearRefreshCookie } from "../auth/auth.cookie.js";
import * as userService from "./user.service.js";

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await userService.updateProfile(req.user, req.body);
  sendResponse(res, 200, "Profile updated", { user });
});

export const updateAvatar = asyncHandler(async (req, res) => {
  const user = await userService.updateAvatar(req.user, req.file);
  sendResponse(res, 200, "Profile photo updated", { user });
});

export const removeAvatar = asyncHandler(async (req, res) => {
  const user = await userService.removeAvatar(req.user);
  sendResponse(res, 200, "Profile photo removed", { user });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  await userService.deleteAccount(req.user._id, req.body.password);
  clearRefreshCookie(res);
  sendResponse(res, 200, "Your account was deleted");
});
