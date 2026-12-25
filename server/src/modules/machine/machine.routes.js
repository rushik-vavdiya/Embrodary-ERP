import { validate } from "../../middlewares/validate.middleware.js";
import { can, canAny } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import * as c from "./machine.controller.js";
import * as s from "./machine.validation.js";

const work = canAny(["machines", "edit"], ["production", "create"]); // operators change status, not settings
export default crudRoutes("machines", c.machines, { create: s.machine, update: s.machine.partial() }, { extra: (r) => {
  r.get("/floor", can("machines"), c.machines.floor);
  r.get("/performance", can("machines"), c.machines.performance);
  r.get("/:id/detail", can("machines"), c.machines.detail);
  r.get("/:id/qr", can("machines"), c.machines.qr);
  r.post("/:id/status", work, validate(s.status), c.machines.status);
  r.post("/:id/faults", work, validate(s.fault), c.machines.addFault);
  r.post("/:id/faults/:head/fix", can("machines", "edit"), c.machines.fixFault);
} });
export const maintenanceRoutes = crudRoutes("maintenance", c.maintenance, { create: s.maintenance, update: s.maintenance.omit({ machineId: true, type: true }).partial() }, { extra: (r) => r.post("/:id/complete", can("maintenance", "edit"), validate(s.complete), c.maintenance.complete) });
