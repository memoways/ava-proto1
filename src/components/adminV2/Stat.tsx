import type { ReactNode } from "react";
import { HelpTip } from "./HelpTip";

interface Props {
  label: string;
  /** Already formatted; `null` = not measured, shown as such and never as zero. */
  value: string | null;
  unit?: string;
  help?: ReactNode;
  /** The state in words; its colour only repeats it. */
  state?: { tone: "ok" | "watch" | "bad"; text: string };
  detail?: ReactNode;
  /** Bar under the figure: how much of a limit is used. Amber from 80 %, red from 100 %. */
  gauge?: { value: number; max: number };
}

function Gauge({ value, max, label }: { value: number; max: number; label: string }) {
  const used = max > 0 ? value / max : 1;
  const tone = used >= 1 ? "bad" : used >= 0.8 ? "watch" : "ok";
  return (
    <div className="adm2-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, used) * 100)}>
      <i className={`adm2-gauge-${tone}`} style={{ width: `${Math.min(1, used) * 100}%` }} />
    </div>
  );
}

/** One figure and what it means. */
export function Stat({ label, value, unit, help, state, detail, gauge }: Props) {
  return (
    <div className="adm2-stat">
      <div className="adm2-stat-name">
        <span>{label}</span>
        {help ? <HelpTip subject={label}>{help}</HelpTip> : null}
      </div>
      <div className="adm2-stat-value">
        {value ?? "Pas de mesure"}
        {value !== null && unit ? <span className="adm2-stat-unit"> {unit}</span> : null}
      </div>
      {gauge ? <Gauge {...gauge} label={label} /> : null}
      {state ? <div><span className={`adm2-tag adm2-tag-${state.tone}`}>{state.text}</span></div> : null}
      {detail ? <div className="adm2-help">{detail}</div> : null}
    </div>
  );
}
