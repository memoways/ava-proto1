import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface LinePoint {
  id: string;
  title: string;
  /** Written under the axis. */
  short: string;
  date: string;
  /** Milliseconds, by line; a missing measure cuts the line. */
  values: Record<string, number | null>;
}
export interface LineStyle { key: string; name: string; color: string; dash?: string }

interface Props {
  label: string;
  points: LinePoint[];
  lines: LineStyle[];
  /** Red line, named in the legend. */
  targetMs?: number;
  highlighted?: string | null;
  onPick?: (sessionId: string) => void;
}

/** Round steps from 0 to above the longest duration, in seconds. */
function axisTicks(longest: number): number[] {
  const step = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 60].find((size) => longest / size <= 5) ?? 300;
  return Array.from({ length: Math.max(1, Math.ceil(longest / step - 1e-9)) + 1 }, (_, index) => Number((index * step).toFixed(2)));
}

const TICK = { fontSize: 13, fill: "var(--adm2-t3)" };

/** Durations of the sessions one after the other, in seconds. The same figures are in a table beside it. */
export function SessionLines({ label, points, lines, targetMs, highlighted, onPick }: Props) {
  const rows = points.map(({ id, values }) => ({ id, ...Object.fromEntries(lines.map(({ key }) => [key, values[key] == null ? null : (values[key] as number) / 1000])) }));
  const ticks = axisTicks(Math.max((targetMs ?? 0) / 1000, ...points.flatMap(({ values }) => Object.values(values).map((ms) => (ms ?? 0) / 1000))));
  const point = (id: unknown) => points.find((candidate) => candidate.id === id);
  return (
    <figure className="adm2-lat-chart" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} accessibilityLayer margin={{ top: 14, right: 16, left: 0, bottom: 0 }}
          onClick={(state) => { if (state?.activeLabel) onPick?.(String(state.activeLabel)); }}>
          <CartesianGrid stroke="var(--adm2-line)" vertical={false} />
          <XAxis dataKey="id" tick={TICK} tickFormatter={(id) => point(id)?.short ?? ""} stroke="var(--adm2-edge)" tickLine={false} interval="preserveStartEnd" minTickGap={18} padding={{ left: 14, right: 14 }} />
          <YAxis tick={TICK} tickFormatter={(value: number) => `${value} s`} stroke="var(--adm2-edge)" axisLine={false} tickLine={false} width={52}
            ticks={ticks} domain={[0, ticks[ticks.length - 1]]} />
          <Tooltip cursor={{ stroke: "var(--adm2-edge)" }} isAnimationActive={false} wrapperStyle={{ zIndex: 5 }} content={({ active, label: id }) => {
            const shown = active ? point(id) : undefined;
            return shown ? (
              <div className="adm2-tip">
                <strong>{shown.title}</strong>
                <div className="adm2-help">{shown.date}</div>
                {lines.filter(({ key }) => shown.values[key] != null).map(({ key, name, color }) => (
                  <div key={key} className="adm2-lat-tip-line"><span><i style={{ background: color }} aria-hidden />{name}</span><b>{((shown.values[key] as number) / 1000).toFixed(2)} s</b></div>
                ))}
              </div>
            ) : null;
          }} />
          {targetMs && <ReferenceLine y={targetMs / 1000} stroke="var(--adm2-red)" />}
          {highlighted && point(highlighted) && <ReferenceLine x={highlighted} stroke="var(--adm2-t1)" strokeDasharray="3 3" />}
          {lines.map(({ key, name, color, dash }) => (
            <Line key={key} dataKey={key} name={name} type="linear" stroke={color} strokeWidth={dash ? 1.5 : 2.2} strokeDasharray={dash} connectNulls={false} isAnimationActive={false}
              dot={{ r: dash ? 2 : 4, fill: color, stroke: "var(--adm2-card)", strokeWidth: dash ? 0 : 1.5, strokeDasharray: "0" }} activeDot={{ r: 5, stroke: "var(--adm2-card)" }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function LineLegend({ lines }: { lines: Array<Pick<LineStyle, "name" | "color" | "dash">> }) {
  return (
    <ul className="adm2-lat-legend">
      {lines.map(({ name, color, dash }) => <li key={name}><i className={dash ? "adm2-lat-dash" : undefined} style={dash ? { borderColor: color } : { background: color }} aria-hidden />{name}</li>)}
    </ul>
  );
}
