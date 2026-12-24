import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Segments } from "@/components/adminV2/Segments";
import type { Percentile } from "@/components/admin/telemetry/useLatencyDashboard";
import { duration, type TimeRow } from "./words";

export interface Series { key: string; label: string; color: string }

const PERCENTILES = [{ value: "p50", label: "Médiane (p50)" }, { value: "p95", label: "Pire 5 % (p95)" }] as const;
const TICK = { fontSize: 13, fill: "var(--adm2-t3)" };
const TOOLTIP = { background: "var(--adm2-raised)", border: "1px solid var(--adm2-edge)", borderRadius: 10, color: "var(--adm2-t1)", fontSize: 13 };
const seconds = (value: number) => `${(value / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} s`;

export function PercentileChoice({ label, value, onChange }: { label: string; value: Percentile; onChange: (value: Percentile) => void }) {
  return <Segments label={label} options={PERCENTILES} value={value} onChange={onChange} />;
}

export function Legend({ series }: { series: readonly Series[] }) {
  return (
    <ul className="adm2-legend" aria-label="Couleurs du graphique">
      {series.map((item) => <li key={item.key}><span className="adm2-dot" style={{ background: item.color }} aria-hidden />{item.label}</li>)}
    </ul>
  );
}

/** The same figures, to read and to copy. */
function Figures({ label, rows, series }: { label: string; rows: readonly TimeRow[]; series: readonly Series[] }) {
  const counted = rows.some((row) => row.turns !== undefined);
  return (
    <details className="adm2-figures">
      <summary>Voir les chiffres</summary>
      <div className="adm2-table-scroll">
        <table className="adm2-table" aria-label={`Chiffres : ${label}`}>
          <thead><tr><th>Début</th>{counted ? <th className="adm2-number">Tours</th> : null}{series.map((item) => <th key={item.key} className="adm2-number">{item.label}</th>)}</tr></thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.label}-${index}`}>
                <td>{row.label}</td>
                {counted ? <td className="adm2-number">{row.turns ?? 0}</td> : null}
                {series.map((item) => <td key={item.key} className="adm2-number">{duration(row.values[item.key])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Durations over time. A missing measure cuts the line: it is never drawn as zero. */
export function TimeChart({ label, rows, series, stacked = false, legend = true }: { label: string; rows: readonly TimeRow[]; series: readonly Series[]; stacked?: boolean; legend?: boolean }) {
  const frame = (
    <>
      <CartesianGrid stroke="var(--adm2-line)" vertical={false} />
      <XAxis dataKey="label" tick={TICK} stroke="var(--adm2-edge)" minTickGap={28} />
      <YAxis tick={TICK} stroke="var(--adm2-edge)" tickFormatter={seconds} width={56} />
      <Tooltip contentStyle={TOOLTIP} cursor={{ fill: "var(--adm2-hover)", stroke: "var(--adm2-edge)" }} formatter={(value, name) => [duration(value as number | null), name]}
        labelFormatter={(text, points) => { const turns = (points?.[0]?.payload as TimeRow | undefined)?.turns; return turns === undefined ? text : `${text} · ${turns} tour(s)`; }} />
    </>
  );
  const data = rows as TimeRow[];
  const margin = { top: 8, right: 12, left: 0, bottom: 0 };
  return (
    <>
      {legend ? <Legend series={series} /> : null}
      <div className="adm2-chart" role="group" aria-label={`Graphique : ${label}`}>
        <ResponsiveContainer width="100%" height="100%">
          {stacked ? (
            <BarChart data={data} margin={margin} accessibilityLayer>
              {frame}
              {series.map((item) => <Bar key={item.key} dataKey={(row: TimeRow) => row.values[item.key] ?? null} name={item.label} stackId="wait" fill={item.color} stroke="var(--adm2-card)" isAnimationActive={false} />)}
            </BarChart>
          ) : (
            <LineChart data={data} margin={margin} accessibilityLayer>
              {frame}
              {series.map((item) => (
                <Line key={item.key} type="monotone" dataKey={(row: TimeRow) => row.values[item.key] ?? null} name={item.label} stroke={item.color} strokeWidth={2}
                  dot={{ r: 2.5, fill: item.color, strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <Figures label={label} rows={rows} series={series} />
    </>
  );
}

/** Median and p95 of each item, one under the other: every length has its figure. */
export function PercentilePairs({ label, items }: { label: string; items: ReadonlyArray<{ key: string; label: string; p50: number | null; p95: number | null; count: number }> }) {
  const longest = Math.max(1, ...items.flatMap((item) => [item.p50 ?? 0, item.p95 ?? 0]));
  const line = (name: string, value: number | null, color: string): ReactNode => (
    <div>
      <span>{name}</span>
      <span className="adm2-track" aria-hidden><i style={{ width: `${((value ?? 0) / longest) * 100}%`, background: color }} /></span>
      <span>{duration(value)}</span>
    </div>
  );
  return (
    <ul className="adm2-pairs" aria-label={label}>
      {items.map((item) => (
        <li key={item.key}>
          <p><strong>{item.label}</strong> <span className="adm2-help">{item.count > 0 ? `${item.count.toLocaleString("fr-FR")} mesure${item.count > 1 ? "s" : ""}` : "aucune mesure"}</span></p>
          {item.count > 0 || item.p50 !== null ? <>{line("Médiane", item.p50, "var(--adm2-s1)")}{line("p95", item.p95, "var(--adm2-s2)")}</> : null}
        </li>
      ))}
    </ul>
  );
}
