import { handle } from "../../core/context.js";
import { changed } from "../../core/realtime.js";
import * as s from "./ingest.service.js";

export const list = handle((c) => s.list(c));
export const create = handle((c, r) => s.create(c, r.body), "Key created. Copy it now: it is shown only once.", 201);
export const revoke = handle((c, r) => s.revoke(c, r.params.id), "Key revoked");
export const readings = handle((c) => s.readings(c));
export const ingest = handle(async (c, r) => { const d = await s.ingest(c, r.apiKey, r.body.events); if (d.accepted) changed(c); return d; });
