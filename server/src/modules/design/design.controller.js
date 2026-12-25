import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { bytesOf } from "../../core/model.js";
import { changed } from "../../core/realtime.js";
import { sendFile } from "../../core/table.js";
import { parse } from "../../core/validation.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as s from "./design.service.js";
import { meta } from "./design.validation.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
const TYPES = { svg: "image/svg+xml", json: "application/json" };
const send = (res, f) => sendFile(res, bytesOf(f.data), TYPES[f.format] || "application/octet-stream", f.name);
export const designs = {
  ...crudController(s.designs, { title: "Designs", columns: [col("code", "Code"), col("name", "Name"), col("partyId.name", "Customer"), col("status", "Status", "status"), col("version", "Version", "number"), col("stats.stitches", "Stitches", "number"), col("stats.width", "Width (mm)", "number"), col("stats.height", "Height (mm)", "number"), col("stats.colors", "Colours", "number")] }),
  create: live((c, r) => s.create(c, r.body), "Design created", 201), importFile: live((c, r) => s.importFile(c, r.file, parse(meta.partial(), r.body)), "File imported", 201), open: handle((c, r) => s.open(c, r.params.id)), saveDoc: handle((c, r) => s.saveDoc(c, r.params.id, r.body), "Saved"),
  versions: handle((c, r) => s.versions(c, r.params.id)), saveVersion: live((c, r) => s.saveVersion(c, r.params.id, r.body.note), "Version saved", 201), restoreVersion: live((c, r) => s.restoreVersion(c, r.params.id, Number(r.params.no)), "Version restored"), decide: live((c, r) => s.decide(c, r.params.id, r.body), "Saved"),
  exportFile: handle(async (c, r, res) => { const f = await s.exportFile(c, r.params.id, r.body.format); changed(c); send(res, f); }), files: handle((c, r) => s.files(c, r.params.id)), readFile: handle(async (c, r, res) => send(res, await s.readFile(c, r.params.id))),
  share: live((c, r) => s.share(c, r.params.id, r.body.days), "Link created", 201), unshare: live((c, r) => s.unshare(c, r.params.id), "Link closed"),
};
export const publicView = async (req, res) => sendResponse(res, 200, "OK", await s.publicView(req.params.token));
export const respond = async (req, res) => sendResponse(res, 200, "Thank you. Your answer was sent.", await s.respond(req.params.token, req.body));
