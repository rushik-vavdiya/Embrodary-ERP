import { Server } from "socket.io";
import { verifyAccessToken } from "../modules/auth/token.service.js";
import { User } from "../modules/user/user.model.js";
import { env } from "../config/env.js";

let io = null;

// One room per business and one per user. The token is checked before joining.
export const startRealtime = (server) => {
  io = new Server(server, { cors: { origin: env.FRONTEND_URL, credentials: true }, path: "/api/socket" });
  io.use(async (socket, next) => {
    try {
      const payload = verifyAccessToken(socket.handshake.auth?.token);
      const user = await User.findById(payload.sub).lean();
      if (!user?.isActive || !user.businessId || user.mustChangePassword) throw new Error("unauthorised");
      socket.join([`business:${user.businessId}`, `user:${user._id}`]);
      // The connection lives only as long as its token; the client reconnects with a new one
      setTimeout(() => socket.disconnect(true), Math.min(2 ** 31 - 1, Math.max(0, payload.exp * 1000 - Date.now()))).unref();
      next();
    } catch { next(new Error("UNAUTHORISED")); }
  });
  return io;
};
export const changed = (ctx, topic = "data") => { io?.to(`business:${ctx.businessId}`).emit("changed", { topic, by: String(ctx.userId || "") }); };
export const toUser = (userId, event, payload) => { io?.to(`user:${userId}`).emit(event, payload); };
export const kickUser = (userId) => { io?.in(`user:${userId}`).disconnectSockets(true); };
