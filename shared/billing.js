// Job-work billing, machine time and GST. Pure functions; every rate is integer paise.
export const BILLING_METHODS = ["per_piece", "per_metre", "per_1000_stitches", "per_head", "per_frame", "negotiated"];
export const EXTRA_BASIS = ["fixed", "per_piece", "per_metre"];
const p = (v) => (v / 100).toFixed(2).replace(/\.00$/, "");
const n = (v) => Number(v || 0);

export const calcLine = ({ method = "per_piece", rate = 0, qty = 0, stitchesPerPiece = 0, metres = 0, heads = 1, frames, extras = [] }) => {
  const runs = n(frames) || Math.ceil(n(qty) / Math.max(1, n(heads)));
  const units = { per_piece: n(qty), per_metre: n(metres) || n(qty), per_1000_stitches: (n(stitchesPerPiece) * n(qty)) / 1000, per_head: Math.max(1, n(heads)) * runs, per_frame: runs, negotiated: 1 }[method];
  const base = Math.round(units * n(rate));
  const extraLines = extras.map((e) => {
    const count = e.basis === "per_piece" ? n(qty) : e.basis === "per_metre" ? n(metres) : 1;
    return { label: e.label, basis: e.basis, rate: n(e.rate), amount: Math.round(count * n(e.rate)) };
  });
  const extraTotal = extraLines.reduce((s, e) => s + e.amount, 0);
  const formula = {
    per_piece: `${n(qty)} × ${p(rate)}`, per_metre: `${units} m × ${p(rate)}`,
    per_1000_stitches: `${n(stitchesPerPiece)} × ${n(qty)} ÷ 1000 × ${p(rate)}`,
    per_head: `${n(heads)} × ${runs} × ${p(rate)}`, per_frame: `${runs} × ${p(rate)}`, negotiated: p(rate),
  }[method];
  return { units, base, extras: extraLines, extraTotal, total: base + extraTotal, formula, runs, totalStitches: n(stitchesPerPiece) * n(qty) };
};

// All heads sew together, so one run makes `heads` pieces.
export const machineTime = ({ qty, stitchesPerPiece, heads, rpm, efficiency = 1, setupMinutes = 0, changeMinutes = 0 }) => {
  const runs = Math.ceil(n(qty) / Math.max(1, n(heads)));
  const machineStitches = runs * n(stitchesPerPiece);
  const stitching = machineStitches / Math.max(1, n(rpm));
  return { runs, machineStitches, stitchingMinutes: stitching, totalMinutes: stitching / Math.min(1, Math.max(0.05, n(efficiency) || 1)) + n(setupMinutes) + runs * n(changeMinutes) };
};

export const splitGst = (taxable, rate, interstate) => {
  if (!rate) return { cgst: 0, sgst: 0, igst: 0 };
  if (interstate) return { cgst: 0, sgst: 0, igst: Math.round((taxable * rate) / 100) };
  const half = Math.round((taxable * rate) / 200);
  return { cgst: half, sgst: half, igst: 0 };
};
export const invoiceTotals = (lines, { interstate = false, roundOff = false, discount = 0 } = {}) => {
  const gross = lines.reduce((s, l) => s + l.amount, 0);
  let left = Math.min(discount, gross);
  const out = lines.map((l, i) => {
    const share = i === lines.length - 1 ? left : Math.min(left, Math.round((discount * l.amount) / (gross || 1)));
    left -= share;
    const taxable = l.amount - share;
    return { ...l, discount: share, taxable, ...splitGst(taxable, n(l.taxRate), interstate) };
  });
  const sum = (k) => out.reduce((s, l) => s + l[k], 0);
  const t = { lines: out, gross, discount: sum("discount"), taxable: sum("taxable"), cgst: sum("cgst"), sgst: sum("sgst"), igst: sum("igst") };
  const exact = t.taxable + t.cgst + t.sgst + t.igst;
  t.total = roundOff ? Math.round(exact / 100) * 100 : exact;
  t.roundOff = t.total - exact;
  return t;
};
