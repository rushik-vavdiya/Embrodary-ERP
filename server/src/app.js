import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env, isProduction } from "./config/env.js";
import { pickLang } from "./core/i18n.js";
import v1Routes from "./routes/v1.routes.js";
import { apiLimiter } from "./middlewares/rateLimit.middleware.js";
import { notFound, errorHandler } from "./middlewares/error.middleware.js";

const app = express();

app.set("trust proxy", 1); // correct client IP behind Vercel / Render / nginx
app.disable("x-powered-by");

// One log line per request: who, what, result and time. Never the body or the query.
app.use((req, res, next) => {
  req.id = randomUUID();
  req.lang = pickLang(req);
  res.set("X-Request-Id", req.id);
  if (env.NODE_ENV === "test") return next();
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const line = { at: new Date().toISOString(), id: req.id, method: req.method, path: req.originalUrl.split("?")[0].replace(/(\/public\/designs\/)[^/]+/, "$1…"), status: res.statusCode, ms: Number((process.hrtime.bigint() - start) / 1000000n), user: req.user?._id };
    console.log(isProduction ? JSON.stringify(line) : `${line.method} ${line.path} ${line.status} ${line.ms}ms`);
  });
  next();
});
app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true, exposedHeaders: ["Content-Disposition", "X-Request-Id"] }));
app.use("/api/v1", apiLimiter);
const json = express.json({ limit: "500kb" });
// Design files are bigger: their routes read the body themselves, after the login check
app.use((req, res, next) => (req.path.startsWith("/api/v1/designs") ? next() : json(req, res, next)));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(cookieParser());

app.use("/api/v1", v1Routes);

app.use(notFound);
app.use(errorHandler);

export default app;
