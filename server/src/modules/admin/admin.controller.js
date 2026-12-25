import { handle } from "../../core/context.js";
import * as service from "./admin.service.js";

export const getStats = handle(() => service.getStats());
export const listBusinesses = handle((ctx, req) => service.listBusinesses(req.query));
export const setBusinessActive = handle((ctx, req) => service.setBusinessActive(req.params.id, req.body.isActive), "Saved");
export const listUsers = handle((ctx, req) => service.listUsers(req.query));
export const updateStatus = handle((ctx, req) => service.updateStatus(req.user._id, req.params.id, req.body.isActive), "Saved");
