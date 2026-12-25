import { expect, it } from "vitest";
import { FinancialTransaction } from "../src/modules/finance/finance.model.js";
import { factory, newBusiness, today, useDatabase } from "./setup/app.js";

useDatabase();
const day = today();
const invoiceFor = async (biz, party, amount = 100000, taxRate = 18, extra = {}) => { const d = await biz.api.post("/invoices", { partyId: party, day, lines: [{ description: "Embroidery", qty: 1, rate: amount, taxRate }], ...extra }); return biz.api.post(`/invoices/${d._id}/post`, {}, 200); };
const pay = (biz, party, amount, allocations = [], extra = {}, status = 201) => biz.api.post("/payments", { direction: "in", partyId: party, accountId: biz.bank, day, amount, mode: "bank", allocations, ...extra }, status);
const balance = async (biz, id) => (await biz.api.get(`/parties/${id}/overview`)).balance;

it("splits GST by state and gives numbers without gaps", async () => {
  const biz = await newBusiness(), f = await factory(biz), far = await biz.api.post("/parties", { name: "Mumbai Traders", stateCode: "27" });
  const a = await invoiceFor(biz, f.customer._id, 100050), b = await invoiceFor(biz, far._id, 100050);
  expect(a).toMatchObject({ cgst: 9005, sgst: 9005, igst: 0, total: 118100, roundOff: 40 });
  expect(b).toMatchObject({ cgst: 0, sgst: 0, igst: 18009, total: 118100 });
  expect(a.number.endsWith("/0001") && b.number.endsWith("/0002")).toBe(true);
});

it("tracks part payments, advances and reversals", async () => {
  const biz = await newBusiness(), f = await factory(biz), id = f.customer._id, inv = await invoiceFor(biz, id);
  expect((await balance(biz, id)).receivable).toBe(118000);
  await pay(biz, id, 200000, [{ invoiceId: inv._id, amount: 118001 }], {}, 409);
  const part = await pay(biz, id, 50000, [{ invoiceId: inv._id, amount: 50000 }]);
  const advance = await pay(biz, id, 100000);
  expect(advance.unallocated).toBe(100000);
  expect((await balance(biz, id)).receivable).toBe(-32000);
  await biz.api.post(`/payments/${advance._id}/allocate`, { allocations: [{ invoiceId: inv._id, amount: 68000 }] }, 200);
  expect((await biz.api.get(`/invoices/${inv._id}`)).balance).toBe(0);
  await biz.api.post(`/invoices/${inv._id}/cancel`, { reason: "Wrong party" }, 409); // paid
  await biz.api.post(`/payments/${part._id}/reverse`, { reason: "Cheque bounced" }, 200);
  expect((await biz.api.get(`/invoices/${inv._id}`))).toMatchObject({ balance: 50000, paid: 68000 });
  expect((await balance(biz, id)).receivable).toBe(18000);
  const accounts = await biz.api.get("/accounts");
  expect(accounts.items.find((a) => a._id === biz.bank).balance).toBe(100000);
});

it("never takes more than an invoice owes, even in parallel", async () => {
  const biz = await newBusiness(), f = await factory(biz), inv = await invoiceFor(biz, f.customer._id);
  const all = await Promise.all([1, 2, 3].map(() => biz.api.raw("post", "/payments", { direction: "in", partyId: f.customer._id, accountId: biz.bank, day, amount: 118000, mode: "bank", allocations: [{ invoiceId: inv._id, amount: 118000 }] })));
  expect(all.filter((r) => r.status === 201)).toHaveLength(1);
  expect((await biz.api.get(`/invoices/${inv._id}`)).balance).toBe(0);
});

it("reverses with credit notes and cancellations, and keeps the first entry", async () => {
  const biz = await newBusiness(), f = await factory(biz), id = f.customer._id, inv = await invoiceFor(biz, id);
  await biz.api.patch(`/invoices/${inv._id}`, { notes: "x" }, 409); // posted: never edited
  await biz.api.post(`/invoices/${inv._id}/credit-note`, { day, reason: "Rate difference", lines: [{ index: 0, amount: 100001 }] }, 400);
  const note = await biz.api.post(`/invoices/${inv._id}/credit-note`, { day, reason: "Rate difference", lines: [{ index: 0, amount: 10000 }] });
  expect(note.total).toBe(11800);
  expect((await biz.api.get(`/invoices/${inv._id}`))).toMatchObject({ balance: 106200, credited: 11800 });
  await biz.api.post(`/invoices/${note._id}/cancel`, { reason: "Not agreed" }, 200);
  await biz.api.post(`/invoices/${inv._id}/cancel`, { reason: "Not agreed" }, 200);
  expect((await balance(biz, id)).receivable).toBe(0);
  expect(await biz.api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`)).toMatchObject({ revenue: 0, netProfit: 0 });
  const entries = await FinancialTransaction.find({ businessId: biz.businessId, refType: "Invoice" }).lean();
  expect(entries).toHaveLength(4);
  expect(entries.filter((e) => e.reversalOf)).toHaveLength(2);
});

it("keeps machine purchases and loan principal out of profit", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), cat = (n) => biz.lib.expense_category.find((c) => c.name === n)._id;
  await invoiceFor(biz, f.customer._id, 1000000, 0);
  await api.post("/expenses", { day, categoryId: cat("Electricity"), amount: 200000, accountId: biz.bank });
  const rent = await api.post("/expenses", { day, categoryId: cat("Rent"), amount: 100000, accountId: biz.cash });
  await api.post("/expenses", { kind: "asset", day, amount: 5000000, accountId: biz.bank, machineId: f.machine._id });
  const loan = await api.post("/loans", { name: "Machine loan", principal: 1200000, annualRate: 12, months: 12, startDay: day, accountId: biz.bank });
  expect(loan.schedule.reduce((s, e) => s + e.principal, 0)).toBe(1200000);
  await api.post(`/loans/${loan._id}/pay`, { day, accountId: biz.bank }, 200);
  const pl = await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`);
  expect(pl).toMatchObject({ revenue: 1000000, direct: 200000, grossProfit: 800000, operating: 100000, operatingProfit: 700000, finance: 12000, netProfit: 688000 });
  await api.post(`/expenses/${rent._id}/reverse`, { reason: "Paid twice" }, 200);
  expect((await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`)).netProfit).toBe(788000);
});

it("pays salaries with overtime, advance recovery and a clean reversal", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), month = day.slice(0, 7);
  await api.post("/hr/advances", { employeeId: f.operator._id, day, amount: 20000, accountId: biz.cash });
  await api.post("/hr/attendance", { day, marks: [{ employeeId: f.operator._id, status: "present", overtimeHours: 2 }] }, 200);
  await api.post("/hr/salaries/run", { month }, 200);
  const [s] = (await api.get(`/hr/salaries?month=${month}`)).items;
  expect(s).toMatchObject({ basic: 60000, overtime: 15000, advanceRecovery: 20000, gross: 75000, net: 55000 });
  await api.post(`/hr/salaries/${s._id}/post`, {}, 200);
  await api.post(`/hr/salaries/${s._id}/pay`, { day, accountId: biz.cash, amount: 55001 }, 409);
  await api.post(`/hr/salaries/${s._id}/pay`, { day, accountId: biz.cash, amount: 55000 }, 200);
  expect((await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`)).direct).toBe(75000);
  await api.post(`/hr/salaries/${s._id}/reverse`, { reason: "Wrong month" }, 200);
  expect((await api.get(`/accounts/profit-and-loss?from=${day}&to=${day}`)).direct).toBe(0);
  expect((await api.get("/hr/advances")).items[0]).toMatchObject({ recovered: 0, status: "open" });
});

it("keeps every journal entry balanced", async () => {
  const rows = await FinancialTransaction.find({}).setOptions({ crossTenant: true }).lean();
  expect(rows.length).toBeGreaterThan(20);
  for (const e of rows) expect(e.lines.reduce((s, l) => s + l.debit - l.credit, 0)).toBe(0);
});
