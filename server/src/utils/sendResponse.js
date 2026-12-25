import { t } from "../core/i18n.js";

// Every success response has the same shape: { success, message, data }
export const sendResponse = (res, statusCode, message, data = null) =>
  res.status(statusCode).json({ success: true, message: t(res.req.lang, message), data });
