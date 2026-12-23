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
}

/** One figure and what it means. */
export function Stat({ label, value, unit, help, state, detail }: Props) {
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
      {state ? <div><span className={`adm2-tag adm2-tag-${state.tone}`}>{state.text}</span></div> : null}
      {detail ? <div className="adm2-help">{detail}</div> : null}
    </div>
  );
}
