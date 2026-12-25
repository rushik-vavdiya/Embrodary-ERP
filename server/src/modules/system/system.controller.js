import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import { sendFile } from "../../core/table.js";
import * as s from "./system.service.js";
import * as imp from "./import.service.js";

const col = (key, label, type) => ({ key, label, type });
export const audit = crudController(s.auditLog, { title: "Audit log", columns: [col("createdAt", "Time", "datetime"), col("userName", "Person"), col("action", "Action", "status"), col("entity", "Record"), col("label", "Name"), col("ip", "IP address")] });
export const timeline = handle((c, r) => s.auditLog.list(c, { entityId: r.params.id, limit: "50" }));
export const search = handle((c, r) => s.search(c, r.query.q));
export const backup = handle(async (c, r, res) => sendFile(res, await s.backup(c), "application/gzip", `backup-${c.today()}.json.gz`));
export const previewBackup = handle((c, r) => s.previewBackup(c, r.file));
export const restore = handle(async (c, r) => { const d = await s.restore(c, r.file, r.body.confirm); changed(c, "session"); return d; }, "Backup restored");
export const importTypes = handle((c) => imp.types(c));
export const importPreview = handle((c, r) => imp.preview(c, r.params.type, r.file));
export const importCommit = handle(async (c, r) => { const d = await imp.commit(c, r.params.type, r.file); changed(c); return d; }, "Import finished");
export const importTemplate = handle(async (c, r, res) => sendFile(res, await imp.template(c, r.params.type), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `import-${r.params.type.replace(":", "-")}.xlsx`));
