import { handle } from "../../core/context.js";
import * as service from "./staff.service.js";

export const list = handle((ctx, req) => service.list(ctx, req.query));
export const create = handle((ctx, req) => service.create(ctx, req.body), "Login created. They must change the password when they first log in.", 201);
export const update = handle((ctx, req) => service.update(ctx, req.params.id, req.body), "Saved");
export const resetPassword = handle((ctx, req) => service.resetPassword(ctx, req.params.id, req.body.password), "Password reset. They must change it at the next login.");
