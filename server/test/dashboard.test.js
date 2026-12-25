import { expect, it } from "vitest";
import { factory, newBusiness, today, useDatabase } from "./setup/app.js";

useDatabase();
const day = today();
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

it("adds up profit, money in and out, investment and who made what", async () => {
  const biz = await newBusiness(), { api } = biz, f = await factory(biz), cat = (n) => biz.lib.expense_category.find((c) => c.name === n)._id;
  const second = await api.post("/hr/employees", { name: "Suresh", wageType: "daily", wageRate: 50000 });
  await api.post("/production", f.entry({ pieces: 60, rejects: 5, materials: [] }));
  await api.post("/production", f.entry({ pieces: 40, operatorId: second._id, materials: [] }));

  await api.post("/accounts/entries", { type: "capital", day, accountId: biz.bank, amount: 1000000 });
  await api.post("/accounts/entries", { type: "drawing", day, accountId: biz.bank, amount: 100000 });
  await api.post("/accounts/entries", { type: "transfer", day, accountId: biz.bank, toAccountId: biz.cash, amount: 200000 });
  const draft = await api.post("/invoices", { partyId: f.customer._id, day, lines: [{ description: "Embroidery", qty: 1, rate: 500000, taxRate: 0 }] });
  await api.post(`/invoices/${draft._id}/post`, {}, 200);
  await api.post("/payments", { direction: "in", partyId: f.customer._id, accountId: biz.bank, day, amount: 300000, mode: "bank", allocations: [] });
  const rent = await api.post("/expenses", { day, categoryId: cat("Rent"), amount: 150000, accountId: biz.bank });
  await api.post("/expenses", { day, categoryId: cat("Income tax"), amount: 20000, accountId: biz.cash });
  const wrong = await api.post("/expenses", { day, categoryId: cat("Office"), amount: 99999, accountId: biz.bank });
  await api.post(`/expenses/${wrong._id}/reverse`, { reason: "Typed twice" }, 200);
  await api.post("/expenses", { kind: "asset", day, amount: 400000, accountId: biz.bank, machineId: f.machine._id });
  await api.post("/loans", { name: "Machine loan", principal: 600000, annualRate: 12, months: 12, startDay: day, accountId: biz.bank });

  // ownerIn also holds the 50 cones of opening stock
  const d = await api.get(`/dashboard?from=${day}&to=${day}`), m = d.money;
  expect(m).toMatchObject({ revenue: 500000, operating: 150000, tax: 20000, netProfit: 330000 });
  expect(m.costs.reduce((s, c) => s + c.amount, 0)).toBe(m.totalCost);
  expect(m.revenue + m.otherIncome - m.totalCost).toBe(m.netProfit);
  // cancelled expense and the transfer between own accounts are not money in or out
  expect(m.cash).toMatchObject({ in: 1900000, out: 670000 });
  expect(m.cash.in - m.cash.out).toBe(m.cash.balance);
  expect(m.investment).toEqual({ ownerIn: 1500000, ownerOut: 100000, loanTaken: 600000, loanLeft: 600000, total: 2000000, machinesBought: 400000, profitSoFar: 330000 });
  expect(m.pending.noBill.count).toBe(3);

  const { work } = d.production;
  expect(work.machines).toMatchObject([{ code: f.machine.code, pieces: 95, rejects: 5, workers: 2, people: ["Ramesh", "Suresh"], days: 1 }]);
  expect(work.employees.map((e) => [e.name, e.pieces, e.machines])).toEqual([["Ramesh", 55, [f.machine.code]], ["Suresh", 40, [f.machine.code]]]);
  expect(work.dates).toMatchObject([{ day, machine: f.machine.code, workers: 2, pieces: 95 }]);

  // proof can be attached later without touching the money
  const file = await api.raw("post", "/files", { file: PNG, name: "rent.png", fields: { module: "expenses" } }, 201);
  const saved = await api.post(`/expenses/${rent._id}/bills`, { bills: [{ fileId: file._id, name: file.name }] }, 200);
  expect(saved.bills).toHaveLength(1);
  expect((await api.get(`/expenses?proof=added`)).items.map((e) => e._id)).toEqual([rent._id]);
  expect((await api.get(`/dashboard?from=${day}&to=${day}`)).money).toMatchObject({ netProfit: 330000, pending: { noBill: { count: 2 } } });
  await api.del(`/expenses/${rent._id}/bills/${file._id}`);
});

it("rejects another business's file as a bill", async () => {
  const a = await newBusiness(), b = await newBusiness("Other");
  const file = await b.api.raw("post", "/files", { file: PNG, name: "x.png", fields: { module: "expenses" } }, 201);
  await a.api.post("/expenses", { day, categoryId: a.lib.expense_category[0]._id, amount: 100, accountId: a.bank, bills: [{ fileId: file._id }] }, 400);
});
