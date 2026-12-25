// The "add" button of each screen: [label, address that opens the form]
const form = (path, label) => [label, `${path}?new=1`];
export const ADD = {
  "/orders": form("/orders", "New order"), "/quotations": form("/quotations", "New quotation"), "/parties": form("/parties", "Add party"), "/rate-cards": form("/rate-cards", "Add rate card"),
  "/designs": form("/designs", "New design"), "/costing": ["New cost sheet", "/costing/new"], "/planning": form("/planning", "Plan a job"), "/production": form("/production", "New entry"),
  "/subcontract": form("/subcontract", "Send work out"), "/challans": ["New challan", "/challans/new"], "/fabric": ["Receive fabric", "/challans/new?kind=fabric_in"],
  "/machines": form("/machines", "Add machine"), "/maintenance": form("/maintenance", "Plan maintenance"), "/inventory": form("/inventory", "Add item"), "/movements": form("/movements", "Move stock"),
  "/purchases": form("/purchases", "New purchase order"), "/warehouses": form("/warehouses", "Add warehouse"), "/invoices": ["New invoice", "/invoices/new"], "/payments": form("/payments", "Record payment"),
  "/expenses": form("/expenses", "Add expense"), "/loans": form("/loans", "Add loan"), "/accounts": form("/accounts", "New entry"), "/employees": form("/employees", "Add employee"),
  "/leave": form("/leave", "Add leave request"), "/advances": form("/advances", "Give advance"), "/payroll": form("/payroll", "Run a month"), "/attendance": ["Mark a day", "/attendance"],
};
// The permission needed is that of the screen; fabric is received on the challan page
export const canAdd = (can, item) => !!ADD[item.to] && (!item.module || can(item.module, "create"));
