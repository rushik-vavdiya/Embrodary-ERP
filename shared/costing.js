// Costing engine. A cost sheet is a list of components; each has a basis (the formula)
// and a rate, both editable by the owner. Nothing here is a fixed price model.
import { calcLine, machineTime } from "./billing.js";

export const COST_GROUPS = ["material", "machine", "labour", "other"];
const f = (v, d = 2) => String(+Number(v).toFixed(d));
const r = (paise) => `₹${f(paise / 100)}`;

// basis -> how many units are charged. `fixed: true` does not grow with quantity.
export const BASES = {
  per_piece: { units: (c) => c.qty, show: (c, u) => `${f(u)} pcs` },
  per_metre: { units: (c) => c.metres, show: (c, u) => `${f(u)} m` },
  per_1000_stitches: { units: (c) => c.totalStitches / 1000, show: (c, u) => `${f(u)} × 1000 st` },
  per_machine_hour: { units: (c) => c.hours, show: (c, u) => `${f(u)} h` },
  per_run: { units: (c) => c.runs, show: (c, u) => `${f(u)} runs` },
  per_shift: { units: (c) => c.hours / c.shiftHours, show: (c, u) => `${f(u)} shifts` },
  per_sequin: { units: (c) => c.sequins, show: (c, u) => `${f(u)} sequins` },
  per_kwh: { units: (c) => c.hours * c.powerKw, show: (c, u) => `${f(c.hours)} h × ${f(c.powerKw)} kW` },
  top_thread_km: { units: (c) => (c.totalStitches / 1000) * c.topMPer1000 / 1000, show: (c, u) => `${f(u)} km` },
  bobbin_thread_km: { units: (c) => (c.totalStitches / 1000) * c.bobbinMPer1000 / 1000, show: (c, u) => `${f(u)} km` },
  needle_life: { units: (c) => (c.machineStitches * c.heads) / c.needleLife, show: (c, u) => `${f(u, 3)} needles` },
  depreciation: { units: (c) => (c.machinePrice / c.machineLifeHours) * c.hours, show: (c) => `${r(c.machinePrice)} ÷ ${f(c.machineLifeHours)} h × ${f(c.hours)} h`, noRate: true },
  fixed: { units: () => 1, show: () => "1", fixed: true },
  pct_material: { pct: ["material"] },
  pct_direct: { pct: ["material", "machine", "labour"] },
  pct_revenue: { pct: "revenue" },
};
export const BASIS_LIST = Object.keys(BASES);

export const DEFAULT_COMPONENTS = [
  ["fabric", "Fabric", "material", "per_metre", 0, false], ["top_thread", "Top thread", "material", "top_thread_km", 3000, true],
  ["bobbin", "Bobbin thread", "material", "bobbin_thread_km", 1200, true], ["backing", "Backing", "material", "per_piece", 80, true],
  ["topping", "Topping", "material", "per_piece", 0, false], ["needles", "Needles", "material", "needle_life", 1500, true],
  ["sequins", "Sequins", "material", "per_sequin", 1, true], ["cord", "Cord", "material", "per_piece", 0, false],
  ["consumables", "Consumables", "material", "per_machine_hour", 300, true], ["wastage", "Wastage", "material", "pct_material", 3, true],
  ["electricity", "Electricity", "machine", "per_kwh", 850, true], ["depreciation", "Depreciation", "machine", "depreciation", 100, true],
  ["maintenance", "Maintenance share", "machine", "per_machine_hour", 1200, true], ["setup", "Setup", "machine", "fixed", 20000, true],
  ["operator", "Operator wages", "labour", "per_machine_hour", 7000, true], ["helper", "Helpers", "labour", "per_machine_hour", 4500, true],
  ["supervision", "Supervision", "labour", "per_machine_hour", 1500, true],
  ["rent", "Rent", "other", "per_machine_hour", 2500, true], ["packing", "Packing", "other", "per_piece", 100, true],
  ["transport", "Transport", "other", "fixed", 0, true], ["subcontract", "Subcontracting", "other", "per_piece", 0, true],
  ["rework", "Rejection and rework", "other", "pct_direct", 2, true], ["overhead", "Overhead", "other", "pct_direct", 5, true],
].map(([key, name, group, basis, rate, enabled]) => ({ key, name, group, basis, rate, enabled }));

export const DEFAULT_COST_INPUT = {
  qty: 100, stitchesPerPiece: 10000, heads: 20, rpm: 750, efficiency: 0.75, setupMinutes: 30, metresPerPiece: 0, sequinsPerPiece: 0,
  topMPer1000: 5.5, bobbinMPer1000: 2, powerKw: 2.5, machinePrice: 150000000, machineLifeHours: 50000, needleLife: 5000000, shiftHours: 12, targetMargin: 20,
};

export const computeCost = (raw) => {
  const i = { ...DEFAULT_COST_INPUT, ...raw };
  const t = machineTime(i);
  const ctx = {
    ...i, runs: t.runs, machineStitches: t.machineStitches, totalStitches: i.qty * i.stitchesPerPiece,
    hours: i.actualHours ?? t.totalMinutes / 60, metres: i.metres ?? i.qty * i.metresPerPiece, sequins: i.qty * i.sequinsPerPiece,
    machineLifeHours: Math.max(1, i.machineLifeHours), needleLife: Math.max(1, i.needleLife), shiftHours: Math.max(1, i.shiftHours),
  };
  const billing = i.billing ? calcLine({ ...i.billing, qty: i.qty, stitchesPerPiece: i.stitchesPerPiece, metres: ctx.metres, heads: i.billing.heads || i.heads }) : null;
  const revenue = i.revenue ?? billing?.total ?? 0;
  const components = (i.components || DEFAULT_COMPONENTS).filter((c) => c.enabled !== false && BASES[c.basis]);
  const totals = Object.fromEntries(COST_GROUPS.map((g) => [g, 0]));
  const lines = [];
  const add = (c, amount, formula, kind) => { lines.push({ key: c.key, name: c.name, group: c.group, basis: c.basis, rate: c.rate, amount, formula, kind }); totals[c.group] += amount; };
  // Actual amounts (from production) replace the formula for that component
  const actual = i.actuals || {};
  const waiting = [];
  for (const c of components) {
    const b = BASES[c.basis];
    if (actual[c.key] !== undefined) add(c, actual[c.key], "", "actual");
    else if (b.pct) waiting.push(c);
    else {
      const u = b.units(ctx);
      add(c, Math.round(b.noRate ? (u * c.rate) / 100 : u * c.rate), b.noRate ? `${b.show(ctx, u)}${c.rate === 100 ? "" : ` × ${f(c.rate)}%`}` : b.fixed ? r(c.rate) : `${b.show(ctx, u)} × ${r(c.rate)}`, b.fixed ? "fixed" : "variable");
    }
  }
  const base = { ...totals }; // percentages work on the amounts before any percentage line
  for (const c of waiting) {
    const of = BASES[c.basis].pct;
    const amount = of === "revenue" ? revenue : of.reduce((s, g) => s + base[g], 0);
    add(c, Math.round((amount * c.rate) / 100), `${r(amount)} × ${f(c.rate)}%`, "variable");
  }
  const total = COST_GROUPS.reduce((s, g) => s + totals[g], 0);
  const direct = totals.material + totals.machine + totals.labour;
  const fixed = lines.filter((l) => l.kind === "fixed").reduce((s, l) => s + l.amount, 0);
  const qty = Math.max(1, i.qty), variable = (total - fixed) / qty, price = revenue / qty;
  const margin = Math.min(95, Math.max(0, i.targetMargin)) / 100;
  return {
    lines, groups: totals, total, direct, fixed, revenue, billing,
    runs: t.runs, machineStitches: t.machineStitches, totalStitches: ctx.totalStitches, stitchingMinutes: t.stitchingMinutes, hours: ctx.hours,
    perPiece: Math.round(total / qty), per1000: ctx.totalStitches ? Math.round(total / (ctx.totalStitches / 1000)) : 0, perHour: ctx.hours ? Math.round(total / ctx.hours) : 0,
    grossProfit: revenue - direct, netProfit: revenue - total, margin: revenue ? ((revenue - total) / revenue) * 100 : 0,
    breakEvenQty: price > variable ? Math.ceil(fixed / (price - variable)) || 1 : null,
    requiredPrice: Math.round(total / (1 - margin)), requiredPerPiece: Math.round(total / (1 - margin) / qty),
  };
};
