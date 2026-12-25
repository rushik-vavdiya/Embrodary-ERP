import { env, isProduction } from "../../config/env.js";

export const REFRESH_COOKIE = "refreshToken";

// httpOnly: JavaScript in the browser cannot read it (safe from XSS).
// path: the browser only sends it to /api/v1/auth, not to every request.
const cookieOptions = {
  httpOnly: true,
  secure: isProduction || env.COOKIE_SAME_SITE === "none",
  sameSite: env.COOKIE_SAME_SITE,
  path: "/api/v1/auth",
};

export const setRefreshCookie = (res, token) =>
  res.cookie(REFRESH_COOKIE, token, {
    ...cookieOptions,
    maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });

export const clearRefreshCookie = (res) => res.clearCookie(REFRESH_COOKIE, cookieOptions);
