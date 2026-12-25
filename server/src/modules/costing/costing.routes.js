import { validate } from "../../middlewares/validate.middleware.js";
import { can } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import * as c from "./costing.controller.js";
import * as s from "./costing.validation.js";

export default crudRoutes("costing", c.sheets, { create: s.sheet, update: s.sheet.partial() }, { extra: (r) => {
  r.post("/compute", can("costing"), validate(s.compute), c.compute);
  r.get("/order/:id", can("costing"), c.order);
} });
