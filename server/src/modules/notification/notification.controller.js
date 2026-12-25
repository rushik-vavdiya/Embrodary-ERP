import { handle } from "../../core/context.js";
import * as s from "./notification.service.js";

export const list = handle((c, r) => s.list(c, r.query));
export const read = handle((c, r) => s.markRead(c, r.body.ids));
export const preferences = handle((c) => s.preferences(c));
export const savePreferences = handle((c, r) => s.savePreferences(c, r.body.muted), "Saved");
