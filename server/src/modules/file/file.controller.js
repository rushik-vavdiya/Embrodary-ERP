import { handle } from "../../core/context.js";
import { sendFile } from "../../core/table.js";
import * as service from "./file.service.js";

export const upload = handle((ctx, req) => service.save(ctx, req.file, req.body.module), "File uploaded", 201);
export const download = handle(async (ctx, req, res) => { const f = await service.read(ctx, req.params.id); sendFile(res, f.data, f.type, f.name || "file"); });
