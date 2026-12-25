import { useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useErp } from "../../context/BusinessProvider.jsx";
import { Panel, Table } from "./index.jsx";

const color = (i) => `var(--series-${i + 1})`;
const Tip = ({ active, payload, label, format, labelOf }) => (active && payload?.length ? (
  <div className="rounded-md border border-stone-200 bg-white px-3 py-2 text-xs shadow-lg"><p className="mb-1 font-medium">{labelOf ? labelOf(label) : label}</p>{payload.map((p) => <p key={p.dataKey} className="flex items-center gap-2 text-stone-600"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}<b className="ml-auto pl-3 font-semibold text-stone-900 tabular-nums">{format(p.value)}</b></p>)}</div>
) : null);
const axis = { tick: { fontSize: 11, fill: "var(--chart-text)" }, tickLine: false, axisLine: false };
const compact = (v) => (Math.abs(v) >= 1e7 ? `${+(v / 1e7).toFixed(1)} Cr` : Math.abs(v) >= 1e5 ? `${+(v / 1e5).toFixed(1)} L` : Math.abs(v) >= 1e3 ? `${+(v / 1e3).toFixed(1)}k` : String(+(+v).toFixed(1)));

// kind: "bar" (upright), "rank" (sideways), "line". One axis only; the numbers are always one click away as a table.
export default function Chart({ title, note, data, x, series, kind: asked = "bar", stacked, format = (v) => v, labelOf, target, height = 240, money, className }) {
  const { t } = useErp(), [table, setTable] = useState(false), many = series.length > 1, kind = asked === "line" && data?.length < 3 ? "bar" : asked, tick = (v) => compact(money ? v / 100 : v), empty = !data?.length || data.every((d) => series.every((s) => !d[s.key]));
  const tip = <Tooltip cursor={{ fill: "#f5f5f4", stroke: "#d6d3d1" }} content={<Tip format={format} labelOf={labelOf} />} isAnimationActive={false} />;
  const legend = many && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-stone-600">{v}</span>} />;
  const goal = target > 0 && <ReferenceLine y={target} stroke="#57534e" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: `${t("Target")} ${format(target)}`, position: "insideTopRight", fontSize: 11, fill: "#57534e" }} />;
  return (
    <Panel title={title} note={note} className={className} actions={!empty && <button className="text-xs text-stone-500 hover:text-stone-900 hover:underline" onClick={() => setTable(!table)}>{t(table ? "Show chart" : "Show table")}</button>}>
      {empty ? <p className="flex items-center justify-center text-sm text-stone-500" style={{ height: height / 2 }}>{t("No records in this period")}</p> : table ? <div className="max-h-64 overflow-y-auto"><Table rows={data} keyOf={(r, i) => i} columns={[{ key: x, label: " ", render: (r) => (labelOf ? labelOf(r[x]) : r[x]) }, ...series.map((s) => ({ key: s.key, label: s.name, right: true, render: (r) => format(r[s.key] || 0) }))]} /></div> : (
        <ResponsiveContainer width="100%" height={kind === "rank" ? Math.max(120, data.length * 34 + (many ? 30 : 10)) : height}>
          {kind === "rank" ? (
            <BarChart data={data} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}><CartesianGrid horizontal={false} stroke="var(--chart-grid)" /><XAxis type="number" {...axis} tickFormatter={tick} /><YAxis type="category" dataKey={x} width={120} {...axis} tickFormatter={labelOf} />{tip}{legend}{series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={t(s.name)} fill={color(s.color ?? i)} barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />)}</BarChart>
          ) : (
            <ComposedChart data={data} margin={{ left: 0, right: 8, top: 14, bottom: 0 }}><CartesianGrid vertical={false} stroke="var(--chart-grid)" /><XAxis dataKey={x} {...axis} tickFormatter={labelOf} minTickGap={18} /><YAxis {...axis} width={48} tickFormatter={tick} />{tip}{legend}{goal}
              {series.map((s, i) => (kind === "line" ? (many ? <Line key={s.key} type="monotone" dataKey={s.key} name={t(s.name)} stroke={color(s.color ?? i)} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} /> : <Area key={s.key} type="monotone" dataKey={s.key} name={t(s.name)} stroke={color(i)} strokeWidth={2} fill={color(i)} fillOpacity={0.1} activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />) : <Bar key={s.key} dataKey={s.key} name={t(s.name)} stackId={stacked ? "a" : undefined} fill={color(s.color ?? i)} maxBarSize={24} radius={stacked && i < series.length - 1 ? 0 : [4, 4, 0, 0]} stroke={stacked ? "#fff" : undefined} strokeWidth={stacked ? 2 : 0} isAnimationActive={false} />))}
            </ComposedChart>)}
        </ResponsiveContainer>)}
    </Panel>
  );
}
