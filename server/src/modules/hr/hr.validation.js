import { count, dayField, name, objectId, optDay, optId, paise, qty, str, z } from "../../core/validation.js";
import { WAGE_TYPES } from "./hr.model.js";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 08:00");
export const shift = z.object({ name, start: time, end: time });
export const employee = z.object({
  name, code: str(30).optional(), phone: str(20).optional(), address: str(500).optional(), designation: str(80).optional(), joiningDay: optDay, leavingDay: optDay, wageType: z.enum(WAGE_TYPES).optional(), wageRate: paise.optional(),
  shiftId: optId, machineId: optId, branchId: optId, skills: z.array(str(40)).max(30).optional(), costGroup: z.enum(["production", "office"]).optional(), incentiveBasis: z.enum(["none", "pieces", "stitches"]).optional(), incentiveTarget: qty.optional(), incentiveRate: paise.optional(),
  bankDetails: str(300).optional(), emergencyContact: str(100).optional(), notes: str(1000).optional(), documents: z.array(z.object({ fileId: objectId, name: str(120) })).max(20).optional(),
});
const mark = z.object({ employeeId: objectId, status: z.enum(["present", "absent", "half_day", "leave", "holiday"]), shiftId: optId, overtimeHours: qty.max(24).optional(), note: str().optional() });
export const attendance = z.object({ day: dayField, marks: z.array(mark).min(1).max(500) });
export const leave = z.object({ employeeId: objectId, from: dayField, to: dayField, type: z.enum(["paid", "unpaid", "sick"]), reason: str(300).optional() }).refine((v) => v.to >= v.from, { path: ["to"], message: "The end must be after the start" });
export const decide = z.object({ status: z.enum(["approved", "rejected"]) });
export const holiday = z.object({ name, day: dayField });
export const advance = z.object({ employeeId: objectId, day: dayField, amount: paise.min(1, "Must be more than zero"), accountId: objectId, note: str(300).optional() });
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Enter a valid month");
export const run = z.object({ month, employeeIds: z.array(objectId).max(1000).optional() });
export const salaryEdit = z.object({ bonus: paise.optional(), deductions: paise.optional(), deductionNote: str(300).optional(), advanceRecovery: paise.optional() });
export const pay = z.object({ day: dayField, accountId: objectId, amount: paise.min(1, "Must be more than zero"), reference: str(100).optional() });
export { count };
