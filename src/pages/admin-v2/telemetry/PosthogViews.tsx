import { Link } from "react-router-dom";
import type { ProviderKey } from "@/components/admin/telemetry/telemetryChoices";
import { LATENCY_STAGES, type LatencyTelemetry, type TimelineMetric } from "@/components/admin/telemetry/useLatencyTelemetry";
import { Bars } from "@/components/adminV2/Bars";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { adminV2TabPath } from "@/services/adminV2Menu";
import type { PosthogLatencyStats } from "@/services/posthogLatencyStats";
import { PercentilePairs, TimeChart } from "./charts";
import { blockerName, PROVIDER_NAMES, rate, STAGE_NAMES } from "./words";

interface Props { telemetry: LatencyTelemetry; stats: PosthogLatencyStats }

const METRICS: ReadonlyArray<[TimelineMetric, string]> = [["endToEnd", STAGE_NAMES.endToEnd], ["firstSound", STAGE_NAMES.firstSound], ["responseReady", STAGE_NAMES.responseReady]];
const SERIES = [{ key: "p50", label: "Médiane (p50)", color: "var(--adm2-s1)" }, { key: "p95", label: "Pire 5 % (p95)", color: "var(--adm2-s2)" }];
const names: Record<(typeof LATENCY_STAGES)[number]["key"], string> = { ...STAGE_NAMES, max: STAGE_NAMES.llm, gmPost: "GM post-tour (hors attente)" };
const NAME_OF = Object.fromEntries(LATENCY_STAGES.map((stage) => [stage.label, names[stage.key]]));
const comma = (text: string) => text.replace(".", ",");

export function EvolutionView({ telemetry: { timelineMetric, setTimelineMetric, timelineChartData, latencyChartData, blockerChartData }, stats }: Props) {
  return (
    <>
      <section className="adm2-card" aria-label="Évolution des latences">
        <div className="adm2-line">
          <h2>Évolution des latences, en secondes</h2>
          <select className="adm2-input adm2-input-fit" aria-label="Mesure de la chronologie" value={timelineMetric} onChange={(event) => setTimelineMetric(event.target.value as TimelineMetric)}>
            {METRICS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {timelineChartData.length
          ? <TimeChart label="évolution des latences" rows={timelineChartData.map(({ timestamp, turns, p50, p95 }) => ({ label: timestamp, turns, values: { p50, p95 } }))} series={SERIES} />
          : <p className="adm2-empty">Pas assez de points horodatés pour afficher l’évolution.</p>}
      </section>
      <div className="adm2-alerts-lists">
        <section className="adm2-card" aria-label="Décomposition de la latence">
          <div className="adm2-card-head">
            <h2>Décomposition de la latence</h2>
            <HelpTip subject="Décomposition de la latence">Médiane et p95 de chaque étape. Un grand écart entre les deux : des tours très inégaux. Le Game Master travaille après la réponse : il ne fait pas attendre.</HelpTip>
          </div>
          <PercentilePairs label="Décomposition de la latence" items={latencyChartData.map(({ label, p50, p95, measured }) => ({ key: label, label: NAME_OF[label] ?? label, p50, p95, count: measured }))} />
        </section>
        <section className="adm2-card" aria-label="Étapes qui bloquent le plus">
          <div className="adm2-card-head">
            <h2>Étapes qui bloquent le plus</h2>
            <HelpTip subject="Étapes qui bloquent le plus">Pour chaque tour, l’étape qui dépasse le plus le temps prévu. Un tour où tout tient dans les temps compte dans « {blockerName("unknown")} ».</HelpTip>
          </div>
          {blockerChartData.length
            ? <Bars items={blockerChartData.map(({ key, count }) => ({ key, label: blockerName(key), count, color: key === "unknown" ? "var(--adm2-edge)" : undefined }))} total={stats.blockers.reduce((sum, blocker) => sum + blocker.count, 0)} color="var(--adm2-s2)" />
            : <p className="adm2-empty">Aucune étape signalée.</p>}
        </section>
      </div>
    </>
  );
}

export function BreakdownView({ telemetry: { providerDimension, setProviderDimension, providerChartData, actionChartData }, stats }: Props) {
  return (
    <div className="adm2-alerts-lists">
      <section className="adm2-card" aria-label="Répartition technique">
        <div className="adm2-line">
          <h2>Répartition technique</h2>
          <select className="adm2-input adm2-input-fit" aria-label="Dimension technique" value={providerDimension} onChange={(event) => setProviderDimension(event.target.value as ProviderKey)}>
            {(Object.keys(PROVIDER_NAMES) as ProviderKey[]).map((key) => <option key={key} value={key}>{PROVIDER_NAMES[key]}</option>)}
          </select>
        </div>
        {providerChartData.length ? (
          <>
            <Bars items={providerChartData.slice(0, 8).map((item) => ({ ...item, label: item.key }))} total={stats.totals.turns} />
            <p className="adm2-help">Nombre de tours, et part des {stats.totals.turns.toLocaleString("fr-FR")} tours.{providerChartData.length > 8 ? ` ${providerChartData.length - 8} autre(s) non affiché(s).` : ""}</p>
          </>
        ) : <p className="adm2-empty">Cette dimension n’est pas mesurée.</p>}
      </section>
      <section className="adm2-card" aria-label="Actions d’expérience">
        <h2>Actions d’expérience</h2>
        <p className="adm2-help">Vidéos et passages d’un personnage à l’autre (handoffs) sur la période.</p>
        <table className="adm2-table" aria-label="Actions d’expérience">
          <thead><tr><th>Action</th><th className="adm2-number">Nombre</th></tr></thead>
          <tbody>{actionChartData.map((action) => <tr key={action.label}><td>{action.label}</td><td className="adm2-number">{action.count.toLocaleString("fr-FR")}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}

export function CompareView({ telemetry: { comparison, internal, internalError, loading } }: { telemetry: LatencyTelemetry }) {
  return (
    <section className="adm2-card" aria-label="Comparaison sans fusion">
      <div className="adm2-line">
        <h2>Comparaison sans fusion</h2>
        <Link className="adm2-button" to={adminV2TabPath("latency-internes")}>Ouvrir Télémétrie interne</Link>
      </div>
      <p className="adm2-help">Chaque colonne garde sa source. Un tour est le même des deux côtés quand il a le même identifiant.</p>
      {loading ? <p className="adm2-help" role="status">Lecture des mesures internes…</p> : internal ? (
        <>
          <div className="adm2-table-scroll">
            <table className="adm2-table" aria-label="Mêmes mesures dans PostHog et AVA interne">
              <thead><tr><th>Mesure</th><th className="adm2-number">PostHog</th><th className="adm2-number">AVA interne</th></tr></thead>
              <tbody>{comparison.map((row) => <tr key={row.label}><td>{row.label}</td><td className="adm2-number">{comma(row.posthog)}</td><td className="adm2-number">{comma(row.internal)}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="adm2-help">
            Couverture premier son : {internal.measuredFirstSound}/{internal.turnCount} ({rate(internal.firstSoundCoverageRate)}) · non mesurés : {internal.unmeasuredFirstSound} · absents de l’interne : {internal.missingInInternal} · uniquement internes : {internal.onlyInternal} · persistance : {rate(internal.persistenceRate)}
          </p>
          {internal.samplesCapped ? <p className="adm2-notice">Côté Ava, lecture limitée aux 20 000 premiers événements : la comparaison est incomplète.</p> : null}
        </>
      ) : <p role="alert" className="adm2-notice adm2-notice-bad">Comparaison interne non disponible{internalError ? ` (${internalError})` : ""} ; les statistiques PostHog restent valides.</p>}
    </section>
  );
}
