import { dayField, objectId, optId, positive, str, z } from "../../core/validation.js";

const line = z.object({ orderId: optId, itemId: optId, description: str(300).optional(), fabric: str().optional(), qty: positive, unit: str(20).optional(), note: str(300).optional() });
export const challan = z.object({ kind: z.enum(["delivery", "fabric_in", "fabric_out"]), day: dayField, partyId: objectId, orderId: optId, branchId: optId, partyRef: str(60).optional(), lines: z.array(line).min(1, "Add at least one line").max(100), transporterId: optId, vehicle: str(30).optional(), ewayBill: str(30).optional(), receivedBy: str(100).optional(), notes: str(1000).optional() });
