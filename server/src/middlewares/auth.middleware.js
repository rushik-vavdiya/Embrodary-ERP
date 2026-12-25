import { ApiError } from "../utils/ApiError.js";
import { verifyAccessToken } from "../modules/auth/token.service.js";
import { User } from "../modules/user/user.model.js";

// Checks "Authorization: Bearer <accessToken>" and puts the user on req.user.
// code TOKEN_EXPIRED tells the frontend to refresh and try again.
export const protect = async (req, res, next) => {
  try {
    const header = req.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw new ApiError(401, "Please log in", { code: "NO_TOKEN" });

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      const expired = error.name === "TokenExpiredError";
      throw new ApiError(401, expired ? "Token expired" : "Invalid token", {
        code: expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
      });
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new ApiError(401, "Please log in", { code: "INVALID_TOKEN" });
    }

    // A token made before the last password change is no longer valid
    if (user.passwordChangedAt && Math.floor(user.passwordChangedAt / 1000) > payload.iat) {
      throw new ApiError(401, "Password was changed. Please log in again.", {
        code: "INVALID_TOKEN",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

// Use after protect: allowRoles(ROLES.SUPER_ADMIN)
// (ROLES comes from config/roles.js)
export const allowRoles =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }));
    }
    next();
  };
