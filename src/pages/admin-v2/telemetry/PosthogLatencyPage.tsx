import { useState } from "react";
import { Link } from "react-router-dom";
import { POSTHOG_DASHBOARD_URL } from "@/components/admin/telemetry/telemetryChoices";
import { useLatencyTelemetry } from "@/components/admin/telemetry/useLatencyTelemetry";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { Stat } from "@/components/adminV2/Stat";
import { adminV2TabPath } from "@/services/adminV2Menu";
import type { PosthogLatencyStats } from "@/services/posthogLatencyStats";
import { BreakdownView, CompareView, EvolutionView } from "./PosthogViews";
import { SlowTurnsView } from "./SlowTurnsView";
import { Rereading, TelemetryFilters } from "./TelemetryFilters";
import { blockerName, day, plural, rate } from "./words";

const VIEWS = [
  { value: "evolution", label: "Évolution et étapes" }, { value: "slow", label: "Tours les plus lents" },
  { value: "breakdown", label: "Répartition et actions" }, { value: "compare", label: "Comparer avec l’interne" },
] as const;
type View = (typeof VIEWS)[number]["value"];

function Indicators({ stats: { totals, blockers } }: { stats: PosthogLatencyStats }) {
  const worst = blockers.find((blocker) => blocker.key !== "unknown");
  return (
    <div className="adm2-stats">
      <Stat label="Sessions analysées" value={totals.sessions.toLocaleString("fr-FR")} detail={plural(totals.turns, "tour voix", "tours voix")} />
      <Stat label="Erreurs" value={totals.errorRate === null ? null : rate(totals.errorRate)} state={totals.errors ? { tone: "bad", text: "Erreurs" } : undefined} detail={`${plural(totals.errors, "tour")} en échec`} />
      <Stat label="Solutions de secours (fallbacks)" value={totals.fallbackRate === null ? null : rate(totals.fallbackRate)} state={totals.fallbacks ? { tone: "watch", text: "À surveiller" } : undefined} detail={plural(totals.fallbacks, "tour rattrapé", "tours rattrapés")} />
      <Stat label="Étape qui bloque le plus" value={worst ? blockerName(worst.key) : "Aucune"} state={worst ? { tone: "watch", text: plural(worst.count, "fois", "fois") } : undefined}
        detail={worst ? "l’étape le plus souvent trop longue" : "aucune étape signalée"} />
    </div>
  );
}

/** « Latences PostHog » of the new admin: what the players' browsers sent. Same logic as the current panel. */
export default function PosthogLatencyPage() {
  const telemetry = useLatencyTelemetry({ sharedChoices: true });
  const { stats, error, loading } = telemetry;
  const [view, setView] = useState<View>("evolution");
  // Sent by the function, not in the type shared with the classic panel.
  const capped = (stats as (PosthogLatencyStats & { capped?: boolean }) | null)?.capped === true;

  return (
    <div className="adm2-stack" data-testid="posthog-latency-page">
      <TelemetryFilters telemetry={telemetry} other="Télémétrie interne" />
      <div className="adm2-line">
        <p className="adm2-help adm2-source">
          <strong>Mesure :</strong> ce que le navigateur des joueurs envoie, regroupé par PostHog. <strong>Ne mesure pas :</strong> les tours dont l’envoi a été bloqué ou perdu.{" "}
          <Link className="adm2-link" to={adminV2TabPath("latency-internes")}>Voir Télémétrie interne</Link>{" "}
          <HelpTip subject="Source : PostHog">Tous les environnements sont lus ensemble, sauf les parties en bac à sable, à inclure avec la case du haut. Une étape sans mesure est notée « non mesuré », jamais zéro.</HelpTip>
        </p>
        <a className="adm2-button" href={POSTHOG_DASHBOARD_URL} target="_blank" rel="noreferrer">Ouvrir dans PostHog</a>
      </div>
      {error ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p><strong>PostHog indisponible.</strong> {error}</p>
          <p>Les mesures d’Ava restent dans <Link className="adm2-link" to={adminV2TabPath("latency-internes")}>Télémétrie interne</Link>. Vérifiez la période, le rôle admin, le secret Lovable, le quota et l’identifiant de projet PostHog.</p>
        </div>
      ) : null}
      {!stats && loading ? <p className="adm2-help" role="status">Chargement des mesures PostHog…</p> : null}
      {!stats && !loading && !error ? <p className="adm2-notice">Aucune donnée PostHog pour cette période. Cela ne signifie pas zéro.</p> : null}
      {stats ? (
        <>
          <div className="adm2-line">
            <p className="adm2-help"><span className="adm2-tag">Source PostHog</span> fraîcheur {day(stats.freshAt)} · Période : {day(stats.period.from)} → {day(stats.period.to)}</p>
            <a className="adm2-link" href={POSTHOG_DASHBOARD_URL} target="_blank" rel="noreferrer">Dashboard projet 137897</a>
          </div>
          <Rereading telemetry={telemetry} />
          {capped ? <p role="alert" className="adm2-notice">Lecture limitée aux 10 000 derniers événements : les plus anciens manquent. Réduisez la période.</p> : null}
          {!stats.hasData ? (
            <p className="adm2-notice">PostHog a répondu, mais aucun événement ne correspond sur cette période. C’est une absence de données, pas une mesure égale à zéro.</p>
          ) : (
            <>
              <Indicators stats={stats} />
              <div><Segments label="Vue des latences PostHog" options={VIEWS} value={view} onChange={(next) => setView(next)} /></div>
              {view === "evolution" ? <EvolutionView telemetry={telemetry} stats={stats} /> : view === "slow" ? <SlowTurnsView telemetry={telemetry} stats={stats} />
                : view === "breakdown" ? <BreakdownView telemetry={telemetry} stats={stats} /> : <CompareView telemetry={telemetry} />}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
