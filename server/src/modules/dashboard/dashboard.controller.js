import { handle } from "../../core/context.js";
import { parse, rangeQuery } from "../../core/validation.js";
import { dashboard } from "./dashboard.service.js";

export const get = handle((c, r) => dashboard(c, parse(rangeQuery, r.query)));
