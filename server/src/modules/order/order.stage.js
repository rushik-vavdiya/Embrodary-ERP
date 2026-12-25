import { STAGES } from "./order.model.js";

const at = (s) => STAGES.indexOf(s);
export const setStage = (order, stage, by = "System", note) => {
  if (order.stage === stage) return;
  order.stage = stage;
  order.stageHistory.push({ stage, at: new Date(), by, note });
};
// Quantities decide the stage once production starts, so it is always right, also after a reversal
export const syncStage = (order) => {
  if (["cancelled", "closed", "on_hold"].includes(order.stage)) return;
  const all = (f) => order.items.every(f), some = (f) => order.items.some(f);
  let stage;
  if (all((i) => i.deliveredQty >= i.qty)) stage = all((i) => i.invoicedQty >= i.qty) ? "invoiced" : "dispatched";
  else if (all((i) => i.passedQty >= i.qty)) stage = "packing";
  else if (some((i) => i.reworkQty > 0)) stage = "rework";
  else if (all((i) => i.producedQty - i.rejectedQty >= i.qty)) stage = "quality";
  else if (some((i) => i.producedQty > 0)) stage = "production";
  if (stage) setStage(order, stage);
  else if (at(order.stage) >= at("production")) setStage(order, "assigned"); // everything was reversed
};
