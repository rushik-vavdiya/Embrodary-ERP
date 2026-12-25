// The real add form of each screen, so it can sit on the website page itself
import * as money from "../resources/money.jsx";
import * as people from "../resources/people.jsx";
import * as work from "../resources/production.jsx";
import * as sales from "../resources/sales.jsx";

export const FORMS = {
  "/orders": sales.orders, "/quotations": sales.quotations, "/parties": sales.parties, "/rate-cards": sales.rateCards,
  "/production": work.production, "/subcontract": work.subcontract, "/machines": work.machines, "/maintenance": work.maintenance,
  "/inventory": work.items, "/movements": work.movements, "/purchases": work.purchaseOrders, "/warehouses": work.warehouses,
  "/payments": money.payments, "/expenses": money.expenses, "/loans": money.loans,
  "/employees": people.employees, "/leave": people.leaves, "/advances": people.advances,
};

// What to have ready before a screen, and where to go after it
export const LINKS = {
  "/orders": [["/parties", "/designs"], ["/planning"]], "/quotations": [["/parties"], ["/orders"]], "/parties": [[], ["/orders"]], "/rate-cards": [["/parties"], ["/quotations"]],
  "/designs": [["/parties"], ["/orders"]], "/costing": [["/designs"], ["/quotations"]], "/planning": [["/orders", "/machines"], ["/production"]], "/production": [["/orders", "/machines", "/employees"], ["/quality"]],
  "/quality": [["/production"], ["/challans"]], "/subcontract": [["/parties", "/orders"], ["/bills"]], "/challans": [["/quality"], ["/invoices"]], "/fabric": [["/parties"], ["/orders"]],
  "/machines": [[], ["/planning", "/maintenance"]], "/maintenance": [["/machines"], ["/expenses"]], "/inventory": [["/warehouses"], ["/movements", "/purchases"]], "/movements": [["/inventory"], ["/reports"]],
  "/purchases": [["/parties", "/inventory"], ["/bills"]], "/warehouses": [[], ["/inventory"]], "/invoices": [["/challans"], ["/payments"]], "/bills": [["/purchases"], ["/payments"]],
  "/payments": [["/invoices", "/bills"], ["/accounts"]], "/dues": [["/invoices"], ["/payments"]], "/expenses": [[], ["/accounts"]], "/loans": [[], ["/accounts"]], "/accounts": [["/payments", "/expenses"], ["/reports"]],
  "/employees": [[], ["/attendance"]], "/attendance": [["/employees"], ["/payroll"]], "/leave": [["/employees"], ["/attendance"]], "/advances": [["/employees"], ["/payroll"]], "/payroll": [["/attendance"], ["/payments"]],
};
