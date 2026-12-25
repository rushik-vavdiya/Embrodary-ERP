import { ApiError } from "../utils/ApiError.js";
import { defineModel } from "./model.js";

const IdempotencyKey = defineModel("IdempotencyKey", { key: String, route: String, status: Number, body: Object, expiresAt: Date }, {
  indexes: [[{ key: 1, route: 1 }, { unique: true }]],
});
IdempotencyKey.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// A form sends one Idempotency-Key per submit. A second click with the same key
// gets the first answer back instead of creating a second record.
export const idempotent = async (req, res, next) => {
  const key = req.get("idempotency-key");
  if (!key || req.method !== "POST") return next();
  if (!/^[\w-]{8,80}$/.test(key)) return next(new ApiError(400, "Invalid data"));
  const where = { businessId: req.ctx.businessId, key: `${req.user._id}:${key}`, route: req.originalUrl.split("?")[0] };
  try {
    await new IdempotencyKey({ ...where, expiresAt: new Date(Date.now() + 86400000) }).save();
  } catch (error) {
    if (error.code !== 11000) return next(error);
    const saved = await IdempotencyKey.findOne(where).lean();
    if (saved?.body) return res.status(saved.status).set("Idempotent-Replay", "true").json(saved.body);
    return next(new ApiError(409, "This request is already being processed", { code: "IN_PROGRESS" }));
  }
  const json = res.json.bind(res);
  res.json = (body) => {
    const done = res.statusCode < 400 ? IdempotencyKey.updateOne(where, { status: res.statusCode, body: JSON.parse(JSON.stringify(body)) }) : IdempotencyKey.deleteOne(where);
    done.catch((e) => console.error("idempotency:", e.message)).finally(() => json(body));
    return res;
  };
  next();
};
