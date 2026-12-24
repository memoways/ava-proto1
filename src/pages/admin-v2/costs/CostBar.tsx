import type { ReactNode } from "react";
import type { UsageRangeOption, UsageReading } from "@/components/admin/costs/usageFigures";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import type { ServiceDefinition } from "@/services/servicePlans";
import type { ReadingState } from "./costWords";

export function ServiceSelect({ services, value, onChange }: { services: readonly ServiceDefinition[]; value: string; onChange: (id: string) => void }) {
  return (
    <label>
      Service
      <select className="adm2-input" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">Tous les services</option>
        {services.map((service) => <option key={service.id} value={service.id}>{service.label}</option>)}
      </select>
    </label>
  );
}

interface Props {
  ranges: readonly UsageRangeOption[];
  period: string;
  onPeriod: (id: string) => void;
  includeSandbox: boolean;
  onIncludeSandbox: (next: boolean) => void;
  /** What the switch does not change on this page. */
  sandboxHelp: ReactNode;
  onRefresh: () => void;
  refreshing: boolean;
  /** The choice of a service, when it changes the whole page. */
  children?: ReactNode;
}

/** Period, service, sandboxes and refresh, at the top of the three pages. */
export function CostBar({ ranges, period, onPeriod, includeSandbox, onIncludeSandbox, sandboxHelp, onRefresh, refreshing, children }: Props) {
  return (
    <div className="adm2-filters">
      <Segments label="Période" options={ranges.map(({ id, label }) => ({ value: id, label }))} value={period} onChange={onPeriod} />
      {children}
      <span className="adm2-with-tip">
        <label className="adm2-check">
          <input type="checkbox" checked={includeSandbox} onChange={(event) => onIncludeSandbox(event.target.checked)} />
          Inclure les sandboxes
        </label>
        <HelpTip subject="Inclure les sandboxes">{sandboxHelp}</HelpTip>
      </span>
      <button type="button" className="adm2-button" disabled={refreshing} onClick={onRefresh}>{refreshing ? "Lecture…" : "Rafraîchir"}</button>
    </div>
  );
}

/** A failed reading, and whether older figures are still on the page. */
export function ReadingNotice({ what, reading, state, loading }: { what: string; reading: UsageReading; state: ReadingState; loading: boolean }) {
  if (!reading.error || loading) return null;
  return (
    <p className="adm2-notice adm2-notice-bad" role="alert">
      {what} : {reading.error}.{state === "ready" ? " Les chiffres affichés datent de la lecture précédente." : " Aucun chiffre n’est affiché à la place."}
    </p>
  );
}
