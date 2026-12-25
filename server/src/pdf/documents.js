import QRCode from "qrcode";
import { amountInWords, formatDate, formatMoney, formatNumber } from "../../../shared/format.js";
import { label } from "../core/i18n.js";
import { Pdf } from "./engine.js";

const MUTED = "#57534e";
const kit = (ctx) => ({ money: (v) => formatMoney(v, { currency: ctx.business.currency }), num: (v, d) => formatNumber(v, d), date: (v) => formatDate(v, { lang: ctx.lang, timeZone: /^\d{4}-\d\d-\d\d$/.test(v) ? "UTC" : ctx.tz }), code: (v) => label(ctx.lang, v) });
const partyBlock = (pdf, title, p = {}) => {
  pdf.need(70);
  pdf.para(title, { size: 7.5, color: MUTED, gap: 0 });
  pdf.para(p.name || "", { size: 10.5, bold: true, gap: 0 });
  pdf.para([p.address, [p.city, p.state, p.pincode].filter(Boolean).join(", ")].filter(Boolean).join(", "), { size: 8.5, gap: 0 });
  pdf.para([p.phone, p.gstin && `GSTIN ${p.gstin}`].filter(Boolean).join("  ·  "), { size: 8.5, gap: 8 });
};
const totalsBlock = (pdf, rows) => {
  const w = pdf.width * 0.42, x = pdf.left + pdf.width - w;
  for (const [l, v, bold] of rows) { pdf.need(16); if (bold) pdf.doc.rect(x - 4, pdf.y, w + 4, 16).fill("#f5f5f4"); pdf.text(l, x, pdf.y + 1, { size: 9, bold, width: w * 0.55 }); pdf.text(v, x + w * 0.45, pdf.y + 1, { size: 9, bold, width: w * 0.55 - 4, align: "right" }); pdf.y += 16; }
  pdf.y += 6;
};
const signature = (pdf, left, right) => {
  pdf.need(60); pdf.y += 34;
  if (left) pdf.text(left, pdf.left, pdf.y, { size: 8, color: MUTED, width: 200 });
  pdf.text(right || `${pdf.t("For")} ${pdf.ctx.business.name}`, pdf.left + pdf.width - 240, pdf.y, { size: 8, color: MUTED, width: 240, align: "right" });
  pdf.y += 16;
};
const qr = async (pdf, url, x, y, size) => pdf.doc.image(await QRCode.toBuffer(url, { margin: 0, width: 300, errorCorrectionLevel: "M" }), x, y, { width: size });
const col = (pdf, l, width, right) => ({ label: pdf.t(l), width, align: right ? "right" : "left" });

export const invoicePdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx), title = { sale: ctx.business.gstin ? "Tax invoice" : "Invoice", credit_note: "Credit note", purchase: "Purchase bill", subcontract: "Subcontract bill", expense: "Expense bill" }[d.kind];
  pdf.heading(pdf.t(title), d.number || pdf.t("Draft"));
  if (d.status === "cancelled") pdf.para(pdf.t("Cancelled"), { size: 14, bold: true, color: "#b91c1c" });
  partyBlock(pdf, pdf.t(["sale", "credit_note"].includes(d.kind) ? "Bill to" : "Supplier"), d.party);
  pdf.facts([[pdf.t("Date"), k.date(d.day)], [pdf.t("Due date"), d.kind === "credit_note" ? "" : k.date(d.dueDay)], [pdf.t("Order"), d.orderIds?.map((o) => o.number).filter(Boolean).join(", ")], [pdf.t("Against invoice"), d.againstId?.number], [pdf.t("Supplier bill number"), d.supplierRef], [pdf.t("Place of supply"), d.party?.state]]);
  const tax = d.cgst + d.sgst + d.igst > 0;
  pdf.table([col(pdf, "Description", 3.4), col(pdf, "HSN / SAC", 0.9), col(pdf, "Quantity", 1, 1), col(pdf, "Rate", 1.1, 1), ...(d.discount ? [col(pdf, "Discount", 1, 1)] : []), ...(tax ? [col(pdf, "Tax", 0.7, 1)] : []), col(pdf, "Taxable value", 1.4, 1)],
    d.lines.map((l) => [`${l.description}${l.formula ? `\n${l.formula}` : ""}`, l.hsn, `${k.num(l.qty)} ${l.unit || ""}`, k.money(l.rate), ...(d.discount ? [k.money(l.discount)] : []), ...(tax ? [`${k.num(l.taxRate)}%`] : []), k.money(l.taxable)]));
  totalsBlock(pdf, [[pdf.t("Taxable value"), k.money(d.taxable)], ...(d.cgst ? [["CGST", k.money(d.cgst)], ["SGST", k.money(d.sgst)]] : []), ...(d.igst ? [["IGST", k.money(d.igst)]] : []), ...(d.roundOff ? [[pdf.t("Round off"), k.money(d.roundOff)]] : []), [pdf.t("Total"), k.money(d.total), true], ...(d.kind !== "credit_note" && d.paid + d.credited ? [[pdf.t("Paid"), k.money(d.paid)], ...(d.credited ? [[pdf.t("Credited"), k.money(d.credited)]] : []), [pdf.t("Balance"), k.money(d.balance), true]] : [])]);
  if (ctx.business.currency === "INR") pdf.para(amountInWords(d.total), { size: 8.5, color: MUTED });
  if (d.kind === "sale" && (ctx.business.bankDetails || ctx.business.upiId)) pdf.para(`${pdf.t("Pay to")}: ${[ctx.business.bankDetails, ctx.business.upiId && `UPI ${ctx.business.upiId}`].filter(Boolean).join("  ·  ")}`, { size: 8.5 });
  if (d.notes) pdf.para(`${pdf.t("Notes")}: ${d.notes}`, { size: 8.5 });
  if (d.terms) pdf.para(`${pdf.t("Terms")}: ${d.terms}`, { size: 8, color: MUTED });
  signature(pdf, pdf.t("Receiver's signature"));
  return pdf.end(`${title} ${d.number || ""}`);
};
const itemRows = (pdf, k, d, money) => [[col(pdf, "Description", 3), col(pdf, "Quantity", 1, 1), col(pdf, "Stitches per piece", 1.1, 1), ...(money ? [col(pdf, "Billing", 1.3), col(pdf, "Rate", 1, 1), col(pdf, "Amount", 1.2, 1)] : [])],
  d.items.map((i) => [`${i.description || i.productType || ""}${[i.workType, i.fabricType].filter(Boolean).length ? `\n${[i.workType, i.fabricType].filter(Boolean).join(" · ")}` : ""}${money && i.billing.extras?.length ? `\n${i.billing.extras.map((e) => `${e.label}: ${k.money(e.rate)} (${k.code(e.basis)})`).join(", ")}` : ""}`, `${k.num(i.qty)} ${i.unit || ""}`, k.num(i.stitchesPerPiece), ...(money ? [k.code(i.billing.method), k.money(i.billing.rate), k.money(i.amount)] : [])])];
export const quotationPdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx);
  pdf.heading(pdf.t("Quotation"), d.number);
  partyBlock(pdf, pdf.t("Quotation for"), d.partyId || d.prospect);
  pdf.facts([[pdf.t("Date"), k.date(d.day)], [pdf.t("Valid till"), k.date(d.validTill)], [pdf.t("Type"), k.code(d.type)]]);
  pdf.table(...itemRows(pdf, k, d, true));
  totalsBlock(pdf, [[pdf.t("Amount"), k.money(d.amount)], ...(d.tax ? [[pdf.t("Tax"), k.money(d.tax)]] : []), [pdf.t("Total"), k.money(d.total), true]]);
  if (d.notes) pdf.para(`${pdf.t("Notes")}: ${d.notes}`, { size: 8.5 });
  if (d.terms) pdf.para(`${pdf.t("Terms")}: ${d.terms}`, { size: 8, color: MUTED });
  signature(pdf);
  return pdf.end(`Quotation ${d.number}`);
};
export const orderPdf = async (ctx, d, { url, job }) => {
  const pdf = new Pdf(ctx), k = kit(ctx), money = ctx.seesMoney && !job;
  pdf.heading(pdf.t(job ? "Job card" : "Order"), d.number);
  if (job) await qr(pdf, url, pdf.left + pdf.width - 84, pdf.y, 84);
  partyBlock(pdf, pdf.t("Customer"), money ? d.partyId : { name: d.partyId?.name });
  pdf.facts([[pdf.t("Date"), k.date(d.day)], [pdf.t("Due date"), k.date(d.dueDay)], [pdf.t("Priority"), k.code(d.priority)], [pdf.t("Type"), k.code(d.type)], [pdf.t("Their reference"), d.customerRef], [pdf.t("Stage"), k.code(d.stage)]], job ? 2 : 3);
  pdf.table(...itemRows(pdf, k, d, money));
  if (money) totalsBlock(pdf, [[pdf.t("Amount"), k.money(d.amount)], ...(d.tax ? [[pdf.t("Tax"), k.money(d.tax)]] : []), [pdf.t("Total"), k.money(d.total), true]]);
  if (job) for (const s of d.snapshot?.designs || []) {
    pdf.para(`${s.code} — ${s.name} (v${s.version})`, { bold: true });
    pdf.facts([[pdf.t("Stitches"), k.num(s.stats?.stitches)], [pdf.t("Size (mm)"), `${k.num(s.stats?.width, 1)} × ${k.num(s.stats?.height, 1)}`], [pdf.t("Colours"), k.num(s.stats?.colors)], [pdf.t("Trims"), k.num(s.stats?.trims)], [pdf.t("Sequins"), k.num(s.stats?.sequins)]], 5);
  }
  if (d.notes) pdf.para(`${pdf.t("Notes")}: ${d.notes}`, { size: 9 });
  if (job) pdf.table([col(pdf, "Date", 1), col(pdf, "Shift", 1), col(pdf, "Machine", 1), col(pdf, "Operator", 1.5), col(pdf, "Pieces", 1), col(pdf, "Rejects", 1), col(pdf, "Downtime", 1)], Array.from({ length: 8 }, () => ["\u00a0", "", "", "", "", "", ""]));
  else signature(pdf);
  return pdf.end(`${job ? "Job card" : "Order"} ${d.number}`);
};
export const challanPdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx), title = { delivery: "Delivery challan", fabric_in: "Inward challan", fabric_out: "Outward challan", subcontract_out: "Job work challan (sent)", subcontract_in: "Job work challan (received)" }[d.kind];
  pdf.heading(pdf.t(title), d.number);
  if (d.status === "cancelled") pdf.para(pdf.t("Cancelled"), { size: 14, bold: true, color: "#b91c1c" });
  partyBlock(pdf, pdf.t(["fabric_in", "subcontract_in"].includes(d.kind) ? "Received from" : "Deliver to"), d.party);
  pdf.facts([[pdf.t("Date"), k.date(d.day)], [pdf.t("Order"), d.orderId?.number], [pdf.t("Their challan no."), d.partyRef], [pdf.t("Vehicle"), d.vehicle], [pdf.t("Transporter"), d.transporterId?.name], [pdf.t("E-way bill"), d.ewayBill]]);
  pdf.table([col(pdf, "Description", 3), col(pdf, "Order", 1.4), col(pdf, "Fabric", 1.4), col(pdf, "Quantity", 1.1, 1), col(pdf, "Note", 1.6)], d.lines.map((l) => [l.description, l.orderId?.number || "", l.fabric, `${k.num(l.qty)} ${l.unit || ""}`, l.note]), { totals: [pdf.t("Total"), "", "", k.num(d.lines.reduce((s, l) => s + l.qty, 0)), ""] });
  if (d.notes) pdf.para(`${pdf.t("Notes")}: ${d.notes}`, { size: 8.5 });
  signature(pdf, `${pdf.t("Receiver's signature")}${d.receivedBy ? ` — ${d.receivedBy}` : ""}`);
  return pdf.end(`${title} ${d.number}`);
};
export const receiptPdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx), title = d.direction === "in" ? "Receipt" : "Payment voucher";
  pdf.heading(pdf.t(title), d.number);
  if (d.status === "reversed") pdf.para(pdf.t("Reversed"), { size: 14, bold: true, color: "#b91c1c" });
  partyBlock(pdf, pdf.t(d.direction === "in" ? "Received from" : "Paid to"), d.partyId || {});
  pdf.facts([[pdf.t("Date"), k.date(d.day)], [pdf.t("Mode"), k.code(d.mode)], [pdf.t("Reference"), d.reference], [pdf.t("Amount"), k.money(d.amount)]]);
  if (ctx.business.currency === "INR") pdf.para(amountInWords(d.amount), { size: 9 });
  if (d.allocations.length) pdf.table([col(pdf, "Invoice", 2), col(pdf, "Amount", 1, 1)], d.allocations.map((a) => [a.number, k.money(a.amount)]));
  if (d.unallocated) pdf.para(`${pdf.t("Advance left")}: ${k.money(d.unallocated)}`);
  signature(pdf);
  return pdf.end(`${title} ${d.number}`);
};
export const payslipPdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx);
  pdf.heading(pdf.t("Payslip"), formatDate(`${d.month}-01`, { lang: ctx.lang, timeZone: "UTC" }).split(" ").slice(1).join(" "));
  pdf.facts([[pdf.t("Employee"), d.employee?.name], [pdf.t("Code"), d.employee?.code], [pdf.t("Designation"), d.employee?.designation], [pdf.t("Wage type"), k.code(d.employee?.wageType)], [pdf.t("Paid days"), k.num(d.days?.payable)], [pdf.t("Absent"), k.num(d.days?.absent)], [pdf.t("Overtime hours"), k.num(d.overtimeHours)], [pdf.t("Pieces"), d.pieces ? k.num(d.pieces) : ""], [pdf.t("Status"), k.code(d.status)]]);
  const how = (l) => d.notes?.find((n) => n.label === l)?.value || "";
  pdf.table([col(pdf, "Earnings", 2), col(pdf, "How it was worked out", 2.4), col(pdf, "Amount", 1, 1)], [["Basic pay", d.basic], ["Overtime", d.overtime], ["Incentive", d.incentive], ["Bonus", d.bonus]].filter(([l, v]) => v || l === "Basic pay").map(([l, v]) => [pdf.t(l), how(l), k.money(v)]), { totals: [pdf.t("Gross pay"), "", k.money(d.gross)] });
  pdf.table([col(pdf, "Deductions", 2), col(pdf, "Note", 2.4), col(pdf, "Amount", 1, 1)], [[pdf.t("Deductions"), d.deductionNote || "", k.money(d.deductions)], [pdf.t("Advance recovered"), "", k.money(d.advanceRecovery)]]);
  totalsBlock(pdf, [[pdf.t("Net pay"), k.money(d.net), true], [pdf.t("Paid"), k.money(d.paid)]]);
  if (ctx.business.currency === "INR") pdf.para(amountInWords(d.net), { size: 8.5, color: MUTED });
  signature(pdf, pdf.t("Employee's signature"));
  return pdf.end(`Payslip ${d.month}`);
};
export const purchaseOrderPdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx);
  pdf.heading(pdf.t("Purchase order"), d.number);
  partyBlock(pdf, pdf.t("Supplier"), d.supplierId || {});
  pdf.facts([[pdf.t("Date"), k.date(d.day)], [pdf.t("Expected"), k.date(d.expectedDay)], [pdf.t("Deliver to"), d.warehouseId?.name]]);
  pdf.table([col(pdf, "Item", 3), col(pdf, "HSN / SAC", 1), col(pdf, "Quantity", 1, 1), col(pdf, "Rate", 1, 1), col(pdf, "Tax", 0.7, 1), col(pdf, "Amount", 1.2, 1)], d.lines.map((l) => [l.itemId?.name || "", l.itemId?.hsn, `${k.num(l.qty)} ${l.itemId?.unit || ""}`, k.money(l.rate), `${k.num(l.taxRate)}%`, k.money(Math.round(l.qty * l.rate))]));
  totalsBlock(pdf, [[pdf.t("Total with tax"), k.money(d.total), true]]);
  if (d.notes) pdf.para(`${pdf.t("Notes")}: ${d.notes}`, { size: 8.5 });
  signature(pdf);
  return pdf.end(`Purchase order ${d.number}`);
};
// DST keeps colour stops but not colours, so this sheet travels with the file
export const colorSheetPdf = async (ctx, d) => {
  const pdf = new Pdf(ctx), k = kit(ctx), s = d.stats || {};
  pdf.heading(pdf.t("Colour sequence sheet"), `${d.code} v${d.version}`);
  const top = pdf.y, box = 190;
  if (d.thumb?.paths?.length) {
    const b = d.thumb.box, w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0), scale = Math.min((box - 12) / w, (box - 12) / h), x = pdf.left + pdf.width - box;
    pdf.doc.rect(x, top, box, box).lineWidth(0.6).strokeColor("#d6d3d1").stroke();
    pdf.doc.save().translate(x + box / 2, top + box / 2).scale(scale).translate(-(b.x0 + b.x1) / 2, -(b.y0 + b.y1) / 2);
    for (const p of d.thumb.paths) pdf.doc.path(p.d).lineWidth(0.35).strokeColor(p.hex).stroke();
    pdf.doc.restore();
  }
  const full = pdf.width; pdf.width = full - box - 16;
  pdf.para(d.name, { size: 12, bold: true });
  pdf.facts([[pdf.t("Stitches"), k.num(s.stitches)], [pdf.t("Size (mm)"), `${k.num(s.width, 1)} × ${k.num(s.height, 1)}`], [pdf.t("Colour changes"), k.num(s.colorChanges)], [pdf.t("Trims"), k.num(s.trims)], [pdf.t("Stops"), k.num(s.stops)], [pdf.t("Sequins"), k.num(s.sequins)], [pdf.t("Top thread"), `${k.num(s.topThreadM)} m`], [pdf.t("Bobbin thread"), `${k.num(s.bobbinM)} m`], [pdf.t("Status"), k.code(d.status)]], 2);
  pdf.width = full; pdf.y = Math.max(pdf.y, top + box + 12);
  pdf.table([col(pdf, "No.", 0.5), col(pdf, "Colour", 0.8), col(pdf, "Thread", 2.4), col(pdf, "Shade code", 1.2), col(pdf, "Colour code", 1), col(pdf, "Stitches", 1, 1), col(pdf, "Thread (m)", 1, 1)], (d.colors || []).map((c, i) => [String(i + 1), "", c.name || "", c.code || "", c.hex, k.num(s.byColor?.[i]?.stitches), k.num(s.byColor?.[i]?.topThreadM)]), { swatch: (d.colors || []).map((c) => c.hex) });
  return pdf.end(`Colour sheet ${d.code}`);
};
export const labelsPdf = async (ctx, machines, urlFor) => {
  const pdf = new Pdf(ctx), cols = 3, w = pdf.width / cols, h = 176;
  for (let i = 0; i < machines.length; i++) {
    if (i && i % cols === 0) pdf.y += h;
    if (i % cols === 0) pdf.need(h);
    const x = pdf.left + (i % cols) * w, m = machines[i];
    pdf.doc.roundedRect(x + 4, pdf.y + 4, w - 8, h - 8, 6).lineWidth(0.6).strokeColor("#d6d3d1").stroke();
    await qr(pdf, urlFor(m), x + (w - 96) / 2, pdf.y + 14, 96);
    pdf.text(m.code, x + 8, pdf.y + 114, { size: 14, bold: true, width: w - 16, align: "center" });
    pdf.text(m.name, x + 8, pdf.y + 135, { size: 9, width: w - 16, align: "center" });
    pdf.text(pdf.t("Scan to enter production"), x + 8, pdf.y + 150, { size: 7.5, color: MUTED, width: w - 16, align: "center" });
  }
  return pdf.end("Machine labels");
};
