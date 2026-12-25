import { api } from "./client.js";

// Each function returns the "data" part of the server response
const data = (request) => request.then((res) => ({ ...res.data.data, message: res.data.message }));

// Auth
export const registerUser = (formData) => data(api.post("/auth/register", formData));
export const loginUser = (body) => data(api.post("/auth/login", body));
export const logoutUser = () => data(api.post("/auth/logout"));
export const logoutAllDevices = () => data(api.post("/auth/logout-all"));
export const verifyEmail = (body) => data(api.post("/auth/verify-email", body));
export const resendVerification = (email) => data(api.post("/auth/resend-verification", { email }));
export const forgotPassword = (email) => data(api.post("/auth/forgot-password", { email }));
export const resetPassword = (body) => data(api.post("/auth/reset-password", body));
export const changePassword = (body) => data(api.post("/auth/change-password", body));
export const getSessions = () => data(api.get("/auth/sessions"));
export const revokeSession = (id) => data(api.delete(`/auth/sessions/${id}`));

// Profile
export const updateProfile = (body) => data(api.patch("/users/me", body));
export const updateAvatar = (formData) => data(api.put("/users/me/avatar", formData));
export const removeAvatar = () => data(api.delete("/users/me/avatar"));
export const deleteAccount = (password) => data(api.delete("/users/me", { data: { password } }));

// Super admin
export const getAdminStats = () => data(api.get("/admin/stats"));
export const setBusinessStatus = (id, isActive) => data(api.patch(`/admin/businesses/${id}/status`, { isActive }));
export const setUserStatus = (id, isActive) => data(api.patch(`/admin/users/${id}/status`, { isActive }));
