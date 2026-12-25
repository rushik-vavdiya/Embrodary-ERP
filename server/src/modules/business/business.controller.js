import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import * as service from "./business.service.js";

export const branches = crudController(service.branches, { title: "Branches", columns: [{ key: "name", label: "Name" }, { key: "code", label: "Code" }, { key: "phone", label: "Phone" }, { key: "address", label: "Address" }] });
export const profile = handle((ctx) => service.getProfile(ctx));
export const updateBusiness = handle((ctx, req) => service.updateBusiness(ctx, req.body), "Saved");
export const updateSettings = handle(async (ctx, req) => { const d = await service.updateSettings(ctx, req.body); changed(ctx, "session"); return d; }, "Saved");
export const permissions = handle((ctx) => service.listPermissions(ctx));
export const savePermissions = handle(async (ctx, req) => { const d = await service.savePermissions(ctx, req.body); changed(ctx, "session"); return d; }, "Permissions saved");
export const resetPermissions = handle(async (ctx, req) => { const d = await service.resetPermissions(ctx, req.params.role); changed(ctx, "session"); return d; }, "Permissions reset");
