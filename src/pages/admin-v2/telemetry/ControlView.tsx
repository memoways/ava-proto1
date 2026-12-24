import { useId } from "react";
import type { LatencyTelemetry } from "@/components/admin/telemetry/useLatencyTelemetry";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Stat } from "@/components/adminV2/Stat";
import type { InternalLatencyComparison } from "@/services/posthogLatencyStats";
import { INTERNAL_CANARY_THRESHOLDS, type CanaryCheckStatus, type CanaryDecision } from "@/services/releaseReadiness";
import { duration, plural, rate } from "./words";

const DECISIONS: Record<CanaryDecision, { name: string; text: string; tone: string }> = {
  promote: { name: "PROMOUVOIR", text: "Les six critères sont tenus.", tone: "adm2-tag-ok" },
  rollback: { name: "REVENIR EN ARRIÈRE", text: "Au moins un critère est refusé.", tone: "adm2-tag-bad" },
  hold: { name: "DONNÉES MANQUANTES / ATTENTE", text: "Aucun critère refusé, mais au moins un ne peut pas encore être jugé.", tone: "adm2-tag-watch" },
};
const CHECKS: Record<CanaryCheckStatus, { name: string; tone: string }> = {
  pass: { name: "Tenu", tone: "adm2-tag-ok" }, fail: { name: "Refusé", tone: "adm2-tag-bad" }, hold: { name: "En attente", tone: "adm2-tag-watch" },
};
const LIMIT = INTERNAL_CANARY_THRESHOLDS.maximumP95FirstSoundMs;

/** Same verdict as the current panel: `evaluateCanaryReadiness`, with the limits it really uses. */
export function ControlView({ telemetry: { canary, costBudget, setCostBudget, stats, loading }, internal }: { telemetry: LatencyTelemetry; internal: InternalLatencyComparison }) {
  const id = useId();
  const decision = canary ? DECISIONS[canary.decision] : null;
  const tooSlow = (internal.p95FirstSoundMs ?? 0) > LIMIT;
  return (
    <>
      <section className="adm2-stats" aria-label="Contrôle interne : couverture">
        <Stat label="Sessions / tours" value={`${internal.sessionCount} / ${internal.turnCount}`} detail="avec la période et les filtres du haut" />
        <Stat label="Premier son p50 / p95" value={internal.measuredFirstSound ? `${duration(internal.p50FirstSoundMs)} / ${duration(internal.p95FirstSoundMs)}` : null}
          state={tooSlow ? { tone: "bad", text: "Au-dessus de la limite" } : undefined} detail={`limite de la décision : p95 ≤ ${LIMIT / 1000} s`} />
        <Stat label="Couverture premier son" value={internal.firstSoundCoverageRate === null ? null : rate(internal.firstSoundCoverageRate)}
          state={internal.unmeasuredFirstSound ? { tone: "watch", text: "Incomplète" } : undefined} detail={`${internal.measuredFirstSound} mesuré(s) · ${internal.unmeasuredFirstSound} non mesuré(s)`} />
        <Stat label="Erreurs internes" value={internal.errorRate === null ? null : rate(internal.errorRate)}
          state={internal.errorCount ? { tone: "bad", text: "Erreurs" } : undefined} detail={`${plural(internal.errorCount, "tour")} en échec`} />
      </section>
      <section className="adm2-card" aria-label="Décision de publication">
        <div className="adm2-card-head">
          <h2>Décision de publication</h2>
          <HelpTip subject="Décision de publication">
            Un avis calculé, qui ne publie rien. Premier son, erreurs et persistance viennent d’Ava. La persistance est la part des tours vus par PostHog retrouvés dans Ava : sans PostHog, elle n’est pas mesurée. Le coût additionne modèles et voix, sur 1 000 lignes au plus de chaque journal.
          </HelpTip>
          {decision && !loading ? <span className={`adm2-tag ${decision.tone}`} data-testid="canary-decision">{decision.name}</span> : null}
        </div>
        {loading ? <p className="adm2-help" role="status">Lecture en cours : la décision attend les nouveaux chiffres.</p> : canary && decision ? (
          <>
            <p>{decision.text}{stats ? "" : " PostHog n’a pas répondu : la persistance ne peut pas être jugée."}</p>
            <ul className="adm2-lines" aria-label="Critères de la décision">
              {canary.checks.map((check) => (
                <li key={check.key} className="adm2-line">
                  <span>{check.detail.replace(/(\d)\.(\d)/g, "$1,$2")} <span className="adm2-help">({check.key === "costPerSessionUsd" ? "coûts internes" : "AVA interne"})</span></span>
                  <span className={`adm2-tag ${CHECKS[check.status].tone}`}>{CHECKS[check.status].name}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <div className="adm2-filters">
          <label htmlFor={`${id}-budget`}><span>Budget maximum par session (USD)</span>
            <input id={`${id}-budget`} type="number" min={0} step={0.001} className="adm2-input adm2-input-date" placeholder="à approuver" value={costBudget} onChange={(event) => setCostBudget(event.target.value)} />
          </label>
          <p className="adm2-help">Sert à ce calcul seulement : il n’est pas enregistré.</p>
        </div>
      </section>
    </>
  );
}
