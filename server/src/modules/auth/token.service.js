import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { Session } from "./session.model.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// ---------- Access token: short-lived JWT, kept in memory by the client ----------
export const signAccessToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET);

// ---------- Refresh token: long random string in an httpOnly cookie ----------
const newRefreshToken = () => crypto.randomBytes(48).toString("hex");
const refreshExpiry = () => new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * DAY_MS);

const deviceInfo = (req) => ({
  userAgent: (req.get("user-agent") || "").slice(0, 300),
  ip: req.ip || "",
});

// New login: creates a session and returns the raw refresh token
export const createSession = async (userId, req) => {
  const token = newRefreshToken();
  await Session.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt: refreshExpiry(),
    ...deviceInfo(req),
  });
  return token;
};

// Refresh: swaps the old refresh token for a new one (rotation).
// A stolen old token stops working as soon as the real user refreshes.
export const rotateSession = async (oldToken, req) => {
  const token = newRefreshToken();
  const session = await Session.findOneAndUpdate(
    { tokenHash: hashToken(oldToken), expiresAt: { $gt: new Date() } },
    {
      tokenHash: hashToken(token),
      expiresAt: refreshExpiry(),
      lastUsedAt: new Date(),
      ...deviceInfo(req),
    },
    { returnDocument: "after" }
  );
  if (!session) return null;
  return { session, token };
};

export const deleteSession = (token) => Session.deleteOne({ tokenHash: hashToken(token) });

export const deleteAllSessions = (userId, exceptToken) =>
  Session.deleteMany({
    user: userId,
    ...(exceptToken ? { tokenHash: { $ne: hashToken(exceptToken) } } : {}),
  });
