import { ApiError } from "../utils/ApiError.js";
import { isProduction } from "../config/env.js";
import { t } from "../core/i18n.js";

// 404 for unknown API routes
export const notFound = (req, res, next) => {
  next(new ApiError(404, "Route not found"));
};

// Last middleware: every error becomes { success: false, message, code?, errors? }
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = "Something went wrong. Please try again.";
  let code;
  let errors;
  let params;
  let details;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
    errors = err.errors;
    params = err.params;
    details = err.details;
  } else if (err.name === "MulterError") {
    statusCode = 400;
    message = err.code === "LIMIT_FILE_SIZE" ? "The file is too large" : "The file could not be uploaded";
  } else if (err.code === 11000) {
    // Unique index hit, e.g. two sign-ups with the same email at once
    const field = Object.keys(err.keyValue || {}).filter((k) => k !== "businessId").pop() || "value";
    statusCode = 409;
    message = ["email", "phone"].includes(field) ? `This ${field} is already registered` : "This value is already used by another record";
    errors = [{ field, message }];
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Please check the highlighted fields";
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.name === "CastError" ? "Invalid data" : e.message }));
  } else if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "The file is too large";
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid id";
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON body";
  }

  if (statusCode >= 500) console.error(err);

  res.status(statusCode).json({
    success: false,
    message: t(req.lang, message, params),
    ...(details && { details }),
    ...(typeof code === "string" && { code }),
    ...(Array.isArray(errors) && errors.length && { errors: errors.map((e) => ({ ...e, message: t(req.lang, e.message) })) }),
    ...(!isProduction && statusCode >= 500 && { stack: err.stack }),
  });
};
