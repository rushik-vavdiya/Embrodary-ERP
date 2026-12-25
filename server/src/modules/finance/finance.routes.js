import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { can, canAny } from "../../core/context.js";
import { crudRoutes } from "../../core/crud.js";
import { reason } from "../../core/validation.js";
import * as c from "./finance.controller.js";
import * as s from "./finance.validation.js";

// Posted money records have no edit or archive route: they are reversed with an entry.
const posted = (module, controller, schema, extra) => {
  const r = Router();
  extra(r);
  r.get("/", can(module), controller.list);
  r.get("/export", can(module, "export"), controller.export);
  r.post("/", can(module, "create"), validate(schema), controller.create);
  r.get("/:id", can(module), controller.get);
  return r;
};
export const invoiceRoutes = posted("invoices", c.invoices, s.invoice, (r) => {
  r.get("/ageing", can("invoices"), c.invoices.ageing);
  r.get("/from-order/:id", can("invoices", "create"), c.invoices.fromOrder);
  r.patch("/:id", can("invoices", "edit"), validate(s.invoice.partial()), c.invoices.update);
  r.post("/:id/post", can("invoices", "approve"), c.invoices.post);
  r.post("/:id/cancel", can("invoices", "approve"), validate(reason), c.invoices.cancel);
  r.post("/:id/credit-note", can("invoices", "approve"), validate(s.creditNote), c.invoices.creditNote);
  r.post("/:id/remind", can("invoices", "edit"), c.invoices.remind);
});
export const paymentRoutes = posted("payments", c.payments, s.payment, (r) => {
  r.post("/:id/allocate", can("payments", "edit"), validate(s.allocate), c.payments.allocate);
  r.post("/:id/reverse", can("payments", "approve"), validate(reason), c.payments.reverse);
});
export const expenseRoutes = posted("expenses", c.expenses, s.expense, (r) => {
  r.post("/:id/reverse", can("expenses", "approve"), validate(reason), c.expenses.reverse);
  r.post("/:id/bills", can("expenses", "create"), validate(s.bills), c.expenses.addBills);
  r.delete("/:id/bills/:fileId", can("expenses", "approve"), c.expenses.removeBill);
});
export const loanRoutes = posted("accounts", c.loans, s.loan, (r) => r.post("/:id/pay", can("accounts", "create"), validate(s.emi), c.loans.pay));

export const accountRoutes = Router();
accountRoutes.get("/day-book", can("accounts"), c.dayBook);
accountRoutes.get("/statement", can("accounts"), c.statement);
accountRoutes.get("/profit-and-loss", can("accounts"), c.profitAndLoss);
accountRoutes.post("/entries", can("accounts", "create"), validate(s.entry), c.entry);
accountRoutes.post("/entries/:id/reverse", can("accounts", "approve"), validate(reason), c.reverseEntry);
accountRoutes.post("/depreciation", can("accounts", "create"), validate(s.depreciation), c.depreciate);
accountRoutes.get("/", canAny(["accounts", "view"], ["payments", "create"], ["expenses", "create"], ["payroll", "create"]), c.accounts.list);
accountRoutes.use("/", crudRoutes("accounts", c.accounts, { create: s.account, update: s.accountUpdate }));
