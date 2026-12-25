import { handle } from "../../core/context.js";
import { crudController } from "../../core/crud.js";
import { changed } from "../../core/realtime.js";
import { dayField, optDay, parse, z } from "../../core/validation.js";
import { month } from "./hr.validation.js";
import * as s from "./hr.service.js";

const col = (key, label, type, total) => ({ key, label, type, total });
const live = (fn, message, status) => handle(async (c, r) => { const d = await fn(c, r); changed(c); return d; }, message, status);
export const shifts = crudController(s.shifts, { title: "Shifts", columns: [col("name", "Name"), col("start", "Start"), col("end", "End")] });
export const holidays = crudController(s.holidays, { title: "Holidays", columns: [col("day", "Date", "date"), col("name", "Name")] });
export const employees = crudController(s.employees, { title: "Employees", columns: [col("code", "Code"), col("name", "Name"), col("phone", "Phone"), col("designation", "Designation"), col("joiningDay", "Joining date", "date"), col("wageType", "Wage type", "status"), col("wageRate", "Wage rate", "money"), col("shiftId.name", "Shift"), col("skills", "Skills")] });
export const leaves = { ...crudController(s.leaves, { title: "Leave", columns: [col("employeeId.name", "Employee"), col("from", "From", "date"), col("to", "To", "date"), col("type", "Type", "status"), col("status", "Status", "status")] }), decide: live((c, r) => s.decideLeave(c, r.params.id, r.body.status), "Saved") };
export const advances = { ...crudController(s.advances, { title: "Advances", columns: [col("day", "Date", "date"), col("employeeId.name", "Employee"), col("amount", "Amount", "money", true), col("recovered", "Recovered", "money", true), col("status", "Status", "status")] }), create: live((c, r) => s.giveAdvance(c, r.body), "Advance saved", 201), reverse: live((c, r) => s.reverseAdvance(c, r.params.id, r.body.reason), "Advance reversed") };
export const salaries = { ...crudController(s.salaries, { title: "Salaries", columns: [col("month", "Month"), col("employee.name", "Employee"), col("days.payable", "Paid days", "number"), col("basic", "Basic pay", "money", true), col("overtime", "Overtime", "money", true), col("incentive", "Incentive", "money", true), col("bonus", "Bonus", "money", true), col("deductions", "Deductions", "money", true), col("advanceRecovery", "Advance recovered", "money", true), col("net", "Net pay", "money", true), col("paid", "Paid", "money", true), col("status", "Status", "status")] }),
  run: live((c, r) => s.runPayroll(c, r.body), "Payroll calculated"), edit: live((c, r) => s.editSalary(c, r.params.id, r.body), "Saved"), post: live((c, r) => s.postSalary(c, r.params.id), "Salary posted"), pay: live((c, r) => s.paySalary(c, r.params.id, r.body), "Salary paid"), reverse: live((c, r) => s.reverseSalary(c, r.params.id, r.body.reason), "Salary reversed") };
export const attendance = {
  day: handle((c, r) => s.attendanceDay(c, parse(z.object({ day: dayField }).loose(), { day: r.query.day || c.today() }).day)),
  month: handle((c, r) => s.attendanceMonth(c, parse(z.object({ month }), { month: r.query.month || c.today().slice(0, 7) }).month)),
  save: live((c, r) => s.saveAttendance(c, r.body), "Attendance saved"),
};
export const productivity = handle((c, r) => { const q = parse(z.object({ from: optDay, to: optDay }).loose(), r.query); return s.productivity(c, { from: q.from || `${c.today().slice(0, 7)}-01`, to: q.to || c.today() }); });
