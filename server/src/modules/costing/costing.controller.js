import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import * as s from "./costing.service.js";

const col = (key, label, type) => ({ key, label, type });
export const sheets = crudController(s.sheets, { title: "Cost sheets", columns: [col("name", "Name"), col("day", "Date", "date"), col("partyId.name", "Customer"), col("designId.name", "Design"), col("input.qty", "Quantity", "number"), col("input.stitchesPerPiece", "Stitches per piece", "number"), col("total", "Total cost", "money"), col("perPiece", "Cost per piece", "money")] });
export const compute = handle((c, r) => s.compute(c, r.body));
export const order = handle((c, r) => s.estimateVsActual(c, r.params.id));
