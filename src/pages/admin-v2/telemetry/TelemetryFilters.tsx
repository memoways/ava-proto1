import { useId } from "react";
import type { LatencyTelemetry } from "@/components/admin/telemetry/useLatencyTelemetry";
import { localPeriodRange, type FilterKey } from "@/components/admin/telemetry/telemetryChoices";
import { Segments } from "@/components/adminV2/Segments";
import type { PosthogPeriod } from "@/services/posthogLatencyStats";
import { FILTER_NAMES, plural } from "./words";

const PERIODS: ReadonlyArray<{ value: PosthogPeriod; label: string }> = [
  { value: "24h", label: "24 heures" }, { value: "7d", label: "7 jours" }, { value: "30d", label: "30 jours" }, { value: "custom", label: "Personnalisée" },
];

/** Period and filters of the two latency pages: applied in one, they are the same in the other. */
export function TelemetryFilters({ telemetry, other }: { telemetry: LatencyTelemetry; other: string }) {
  const id = useId();
  const { period, setPeriod, from, setFrom, to, setTo, filters, setFilters, filterOptions, includeSandbox, setIncludeSandbox, loading, load, resetFilters, activeFilterCount, waiting } = telemetry;
  const wrongDates = period === "custom" && localPeriodRange(period, from, to) === null;
  return (
    <section className="adm2-card adm2-stack" aria-label="Période et filtres">
      <div className="adm2-line">
        <Segments label="Période" options={PERIODS} value={period} onChange={(next) => setPeriod(next)} />
        <div className="adm2-actions">
          <label className="adm2-check"><input type="checkbox" checked={includeSandbox} onChange={(event) => setIncludeSandbox(event.target.checked)} />Inclure les sandboxes</label>
          <button type="button" className="adm2-button" disabled={loading || wrongDates} onClick={() => void load()}>{loading ? "Lecture…" : "Actualiser"}</button>
        </div>
      </div>
      {period === "custom" ? (
        <div className="adm2-filters">
          <label htmlFor={`${id}-from`}><span>Début</span><input id={`${id}-from`} type="datetime-local" className="adm2-input adm2-input-date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label htmlFor={`${id}-to`}><span>Fin</span><input id={`${id}-to`} type="datetime-local" className="adm2-input adm2-input-date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <p className="adm2-help">{wrongDates ? "Choisissez un début et une fin, la fin après le début." : "Cliquez sur « Appliquer les filtres ». PostHog refuse plus de 93 jours."}</p>
        </div>
      ) : null}
      <div className="adm2-filters adm2-filters-even">
        {(Object.keys(FILTER_NAMES) as FilterKey[]).map((key) => (
          <label key={key} htmlFor={`${id}-${key}`}>
            <span>{FILTER_NAMES[key]}</span>
            <select id={`${id}-${key}`} className="adm2-input" value={filters[key]} onChange={(event) => { const { value } = event.target; setFilters((current) => ({ ...current, [key]: value })); }}>
              <option value="">Tous</option>
              {filters[key] && !filterOptions[key].includes(filters[key]) ? <option value={filters[key]}>{filters[key]}</option> : null}
              {filterOptions[key].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className="adm2-line">
        <p className="adm2-help">Les choix sont les valeurs vues dans Ava et dans PostHog. Une fois appliqués, ils valent aussi dans {other}.</p>
        <div className="adm2-actions">
          {activeFilterCount > 0 ? <span className="adm2-tag">{plural(activeFilterCount, "filtre")} {activeFilterCount > 1 ? "actifs" : "actif"}</span> : null}
          {waiting && !loading ? <span className="adm2-tag adm2-tag-watch" role="status">choix pas encore appliqués</span> : null}
          <button type="button" className="adm2-button adm2-button-quiet" disabled={!activeFilterCount || loading || wrongDates} onClick={resetFilters}>Réinitialiser</button>
          <button type="button" className="adm2-button adm2-button-main" disabled={loading || wrongDates} onClick={() => void load()}>Appliquer les filtres</button>
        </div>
      </div>
    </section>
  );
}

/** Figures of the previous reading stay on screen while the next one is asked: it is said. */
export function Rereading({ telemetry: { loading, stats, internal } }: { telemetry: LatencyTelemetry }) {
  return loading && (stats || internal) ? <p className="adm2-help" role="status">Lecture en cours : des chiffres affichés peuvent encore être ceux d’avant.</p> : null;
}
