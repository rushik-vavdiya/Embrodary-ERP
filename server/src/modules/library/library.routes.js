import { crudRoutes } from "../../core/crud.js";
import * as c from "./library.controller.js";
import { createSchema, updateSchema } from "./library.validation.js";

export default crudRoutes("library", c.library, { create: createSchema, update: updateSchema }, {
  extra: (r) => { r.get("/types", c.types); r.get("/pick", c.pickList); }, // pickers are needed on most screens, so any member may read them
});
