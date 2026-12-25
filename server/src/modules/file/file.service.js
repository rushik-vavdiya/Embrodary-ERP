import { ApiError } from "../../utils/ApiError.js";
import { Attachment } from "./file.model.js";

const allow = (ctx, module, action) => { if (!ctx.can(module, action)) throw new ApiError(403, "You do not have permission to do this", { code: "FORBIDDEN" }); };
export const save = async (ctx, file, module) => {
  if (!ctx.can(module, "create")) allow(ctx, module, "edit");
  const doc = await new Attachment({ businessId: ctx.businessId, createdBy: ctx.userId, module, name: file.originalname.slice(0, 120), type: file.mimetype, size: file.size, data: file.buffer }).save();
  return { _id: doc._id, name: doc.name, type: doc.type, size: doc.size };
};
export const read = async (ctx, id) => {
  const doc = await Attachment.findOne(ctx.where({ _id: id }));
  if (!doc) throw new ApiError(404, "Record not found");
  allow(ctx, doc.module, "view");
  return doc;
};
