import { defineModel, day, money, num, ref, text } from "../../core/model.js";

export const Account = defineModel("Account", { name: { type: String, required: true }, type: { type: String, enum: ["cash", "bank", "upi"], required: true }, details: text, openingBalance: { type: Number, default: 0 } }, { indexes: [[{ name: 1 }, { unique: true }]] });

// Double-entry journal. Entries are never edited or deleted: a mistake is reversed by
// a second entry that points back to the first.
export const FinancialTransaction = defineModel("FinancialTransaction", {
  day: { ...day, required: true }, refType: { type: String, required: true }, refId: ref(undefined), refKey: String, number: text, narration: text, branchId: ref("Branch"),
  lines: [{ _id: false, code: { type: String, required: true }, group: { type: String, required: true }, debit: money, credit: money, partyId: ref("Party"), accountId: ref("Account"), orderId: ref("ProductionOrder"), machineId: ref("Machine"), employeeId: ref("Employee"), category: String }],
  reversalOf: ref("FinancialTransaction"), reversedBy: ref("FinancialTransaction"),
}, { indexes: [[{ day: 1 }], [{ refType: 1, refId: 1 }], [{ "lines.partyId": 1, day: 1 }], [{ refType: 1, refKey: 1 }, { unique: true, partialFilterExpression: { refKey: { $type: "string" } } }]] });

const line = {
  orderId: ref("ProductionOrder"), itemId: ref(undefined), description: { type: String, required: true }, hsn: text, qty: num, unit: text, rate: money, amount: money, discount: money, taxable: money,
  taxRate: num, cgst: money, sgst: money, igst: money, formula: text,
};
export const INVOICE_KINDS = ["sale", "credit_note", "purchase", "subcontract", "expense"];
export const Invoice = defineModel("Invoice", {
  kind: { type: String, enum: INVOICE_KINDS, required: true }, number: String, supplierRef: text, day: { ...day, required: true }, dueDay: day, partyId: ref("Party", { required: true }), party: Object, branchId: ref("Branch"),
  orderIds: [ref("ProductionOrder")], challanIds: [ref("Challan")], againstId: ref("Invoice"), interstate: Boolean, discountInput: money, lines: [line],
  gross: money, discount: money, taxable: money, cgst: money, sgst: money, igst: money, roundOff: { type: Number, default: 0 }, total: money,
  paid: money, credited: money, balance: money, status: { type: String, enum: ["draft", "posted", "cancelled"], default: "draft" }, cancelReason: text, notes: text, terms: text, lastReminderAt: Date,
}, { indexes: [[{ kind: 1, number: 1 }, { unique: true, partialFilterExpression: { number: { $type: "string" } } }], [{ partyId: 1, status: 1 }], [{ status: 1, dueDay: 1 }], [{ kind: 1, day: 1 }]] });

export const Payment = defineModel("Payment", {
  number: String, direction: { type: String, enum: ["in", "out"], required: true }, partyId: ref("Party", { required: true }), accountId: ref("Account", { required: true }), day: { ...day, required: true }, amount: money,
  mode: { type: String, enum: ["cash", "bank", "upi", "cheque", "card"], default: "bank" }, reference: text, notes: text, allocations: [{ _id: false, invoiceId: ref("Invoice"), number: String, amount: money }], unallocated: money,
  status: { type: String, enum: ["posted", "reversed"], default: "posted" }, reverseReason: text,
}, { indexes: [[{ number: 1 }, { unique: true }], [{ partyId: 1, day: 1 }]] });

export const Expense = defineModel("Expense", {
  number: String, kind: { type: String, enum: ["expense", "asset"], default: "expense" }, day: { ...day, required: true }, categoryId: ref("LibraryItem"), category: text, group: text, amount: money, taxRate: num, tax: money, total: money,
  partyId: ref("Party"), accountId: ref("Account"), bills: [{ _id: false, fileId: ref("Attachment", { required: true }), name: String }], invoiceId: ref("Invoice"), machineId: ref("Machine"), orderId: ref("ProductionOrder"), branchId: ref("Branch"), reference: text, notes: text,
  status: { type: String, enum: ["posted", "reversed"], default: "posted" }, reverseReason: text,
}, { indexes: [[{ day: 1 }], [{ number: 1 }, { unique: true }]] });

export const Loan = defineModel("Loan", {
  name: { type: String, required: true }, lender: text, principal: money, annualRate: num, months: Number, startDay: day, emi: money, accountId: ref("Account"), notes: text,
  schedule: [{ _id: false, no: Number, dueDay: day, amount: money, interest: money, principal: money, paidDay: day }], outstanding: money, status: { type: String, enum: ["active", "closed"], default: "active" },
});
