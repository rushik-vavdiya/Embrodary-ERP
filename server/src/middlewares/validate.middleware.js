import { ApiError } from "../utils/ApiError.js";

// Checks req.body against a zod schema and replaces it with the clean values.
// Unknown fields (e.g. someone sending role: "admin" to /me) are dropped.
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    return next(new ApiError(400, errors[0]?.message || "Invalid data", { errors }));
  }

  req.body = result.data;
  next();
};
