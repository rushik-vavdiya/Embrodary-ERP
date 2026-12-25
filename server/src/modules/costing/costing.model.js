import { defineModel, day, money, ref, text } from "../../core/model.js";

export const CostSheet = defineModel("CostSheet", { name: { type: String, required: true }, day, partyId: ref("Party"), designId: ref("Design"), orderId: ref("ProductionOrder"), input: { type: Object, required: true }, components: [Object], result: Object, total: money, perPiece: money, notes: text }, { minimize: false });
