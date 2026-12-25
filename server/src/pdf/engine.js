import PDFDocument from "pdfkit";
import { t } from "../core/i18n.js";

const file = (n) => new URL(`../../fonts/${n}.ttf`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1").replace(/%20/g, " ");
const FONTS = { latin: "NotoSans", gu: "NotoSansGujarati", hi: "NotoSansDevanagari" };
const scriptOf = (ch) => { const c = ch.codePointAt(0); return c >= 0x0a80 && c <= 0x0aff ? "gu" : (c >= 0x0900 && c <= 0x097f) || (c >= 0xa8e0 && c <= 0xa8ff) ? "hi" : /[\u200c\u200d\s]/.test(ch) ? null : "latin"; };
// One line can mix scripts ("ઓર્ડર ORD/26-27/0001 ₹500"): each part gets the font that has it
const runs = (text) => {
  const out = [];
  for (const ch of text) { const s = scriptOf(ch), last = out[out.length - 1]; if (last && (!s || last.s === s)) last.text += ch; else out.push({ s: s || "latin", text: ch }); }
  return out;
};
const INK = "#1c1917", MUTED = "#57534e", LINE = "#d6d3d1", SOFT = "#f5f5f4";

export class Pdf {
  constructor(ctx, { landscape = false, size = "A4", margin = 36 } = {}) {
    this.ctx = ctx; this.margin = margin;
    this.doc = new PDFDocument({ size, layout: landscape ? "landscape" : "portrait", margin, bufferPages: true, info: { Title: "", Producer: "Surat Embroidery ERP" } });
    for (const [k, n] of Object.entries(FONTS)) { this.doc.registerFont(`${k}`, file(`${n}-Regular`)); this.doc.registerFont(`${k}-b`, file(`${n}-Bold`)); }
    this.y = margin; this.left = margin; this.width = this.doc.page.width - margin * 2;
    this.chunks = [];
    this.done = new Promise((resolve, reject) => { this.doc.on("data", (c) => this.chunks.push(c)); this.doc.on("end", () => resolve(Buffer.concat(this.chunks))); this.doc.on("error", reject); });
  }
  t(text, params) { return t(this.ctx.lang, text, params); }
  get bottom() { return this.doc.page.height - this.margin - 14; }
  font(s, bold, size) { this.doc.font(bold ? `${s}-b` : s).fontSize(size); return this.doc; }
  measure(text, { size = 9, bold } = {}) { return runs(text).reduce((w, r) => w + this.font(r.s, bold, size).widthOfString(r.text), 0); }
  wrap(text, width, style) {
    const lines = [];
    for (const para of String(text ?? "").split("\n")) {
      let line = "";
      for (let word of para.split(/(?<=\s)/)) {
        if (this.measure((line + word).trimEnd(), style) <= width) { line += word; continue; }
        if (line) lines.push(line.trimEnd());
        while (this.measure(word.trimEnd(), style) > width && word.length > 1) { let n = word.length - 1; while (n > 1 && this.measure(word.slice(0, n), style) > width) n--; lines.push(word.slice(0, n)); word = word.slice(n); }
        line = word;
      }
      lines.push(line.trimEnd());
    }
    return lines;
  }
  line(text, x, y, { size = 9, bold, color = INK, align, width } = {}) {
    if (align && align !== "left") { const w = this.measure(text, { size, bold }); x += align === "right" ? width - w : (width - w) / 2; }
    for (const r of runs(text)) { const d = this.font(r.s, bold, size).fillColor(color), w = d.widthOfString(r.text); d.text(r.text, x, y, { lineBreak: false, baseline: "alphabetic" }); x += w; }
  }
  // Draws wrapped text and returns its height
  text(text, x, y, { width = this.width, size = 9, ...style } = {}) {
    const h = size * 1.5;
    this.wrap(text, width, { size, ...style }).forEach((l, i) => l && this.line(l, x, y + i * h + size * 1.1, { size, width, ...style }));
    return this.wrap(text, width, { size, ...style }).length * h;
  }
  para(text, style = {}) { if (!text) return; const h = this.wrap(text, this.width, style).length * (style.size || 9) * 1.5; this.need(h); this.text(text, this.left, this.y, style); this.y += h + (style.gap ?? 4); }
  need(h) { if (this.y + h > this.bottom) { this.doc.addPage(); this.y = this.margin; return true; } return false; }
  rule() { this.doc.moveTo(this.left, this.y).lineTo(this.left + this.width, this.y).lineWidth(0.6).strokeColor(LINE).stroke(); this.y += 6; }
  // columns: [{ label, width (share), align }], rows: string[][]
  table(columns, rows, { totals, size = 8.5, boldRows = [], swatch } = {}) {
    const sum = columns.reduce((s, c) => s + (c.width || 1), 0), w = columns.map((c) => ((c.width || 1) / sum) * this.width), pad = 4, h = size * 1.5;
    const draw = (cells, { head, bold, hex } = {}) => {
      const lines = cells.map((c, i) => this.wrap(c ?? "", w[i] - pad * 2, { size, bold: head || bold })), height = Math.max(...lines.map((l) => l.length)) * h + pad * 1.6;
      if (this.need(height) && !head) draw(columns.map((c) => c.label), { head: true });
      if (head || bold) this.doc.rect(this.left, this.y, this.width, height).fill(SOFT);
      let x = this.left;
      lines.forEach((ls, i) => { ls.forEach((l, j) => l && this.line(l, x + pad, this.y + pad * 0.8 + j * h + size * 1.1, { size, bold: head || bold, color: head ? MUTED : INK, align: columns[i].align, width: w[i] - pad * 2 })); x += w[i]; });
      if (hex) this.doc.rect(this.left + w[0] + pad, this.y + 3, w[1] - pad * 2, height - 6).lineWidth(0.4).fillAndStroke(hex, "#a8a29e");
      this.y += height;
      this.doc.moveTo(this.left, this.y).lineTo(this.left + this.width, this.y).lineWidth(0.4).strokeColor(LINE).stroke();
    };
    draw(columns.map((c) => c.label), { head: true });
    rows.forEach((r, i) => draw(r, { bold: boldRows.includes(i), hex: swatch?.[i] }));
    if (totals) draw(totals, { bold: true });
    this.y += 8;
  }
  // label / value pairs in columns
  facts(pairs, cols = 3) {
    const list = pairs.filter(([, v]) => v !== undefined && v !== null && v !== ""), w = this.width / cols;
    for (let i = 0; i < list.length; i += cols) {
      const row = list.slice(i, i + cols), hs = row.map(([, v]) => this.wrap(String(v), w - 8, { size: 9, bold: true }).length * 13.5 + 12), h = Math.max(...hs);
      this.need(h);
      row.forEach(([l, v], j) => { this.text(l, this.left + j * w, this.y, { size: 7.5, color: MUTED, width: w - 8 }); this.text(String(v), this.left + j * w, this.y + 10.5, { size: 9, bold: true, width: w - 8 }); });
      this.y += h + 2;
    }
    this.y += 4;
  }
  heading(title, number) {
    const b = this.ctx.business, half = this.width * 0.62, top = this.y;
    let l = this.text(b.name, this.left, top, { size: 15, bold: true, width: half });
    const where = [b.address, [b.city, b.state, b.pincode].filter(Boolean).join(", ")].filter(Boolean).join(", ");
    for (const s of [where, [b.phone, b.email].filter(Boolean).join("  ·  "), b.gstin && `GSTIN ${b.gstin}`]) if (s) l += this.text(s, this.left, top + l, { size: 8, color: MUTED, width: half });
    const rx = this.left + half, rw = this.width - half;
    let r = this.text(title, rx, top, { size: 14, bold: true, width: rw, align: "right", color: "#0f766e" });
    if (number) r += this.text(number, rx, top + r, { size: 10, bold: true, width: rw, align: "right" });
    this.y = top + Math.max(l, r) + 8;
    this.rule();
  }
  async end(title = "") {
    this.doc.info.Title = title;
    const { start, count } = this.doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      this.doc.switchToPage(i);
      const m = this.doc.page.margins.bottom; this.doc.page.margins.bottom = 0; // stops pdfkit adding a page for the footer
      this.line(this.t("Page {{page}} of {{pages}}", { page: i + 1, pages: count }), this.left, this.doc.page.height - this.margin + 4, { size: 7.5, color: MUTED, align: "right", width: this.width });
      this.doc.page.margins.bottom = m;
    }
    this.doc.end();
    return this.done;
  }
}
