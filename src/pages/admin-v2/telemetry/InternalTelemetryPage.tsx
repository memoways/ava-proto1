import { useState } from "react";
import { Link } from "react-router-dom";
import { useLatencyDashboard } from "@/components/admin/telemetry/useLatencyDashboard";
import { useLatencyTelemetry } from "@/components/admin/telemetry/useLatencyTelemetry";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { adminTabPath } from "@/services/adminNavigation";
import type { LatencySample } from "@/services/latencyAnalytics";
import { ControlView } from "./ControlView";
import { ServicesView } from "./ServicesView";
import { StageTiles, StagesView } from "./StagesView";
import { Rereading, TelemetryFilters } from "./TelemetryFilters";
import { VoiceTimelineView } from "./VoiceTimelineView";
import { day, plural, SERIES } from "./words";

const VIEWS = [
  { value: "stages", label: "Par étape" }, { value: "services", label: "Comparer les services" },
  { value: "control", label: "Contrôle interne" }, { value: "v2", label: "Chronologie vocale V2" },
] as const;
type View = (typeof VIEWS)[number]["value"];
const NONE: LatencySample[] = [];

/** « Télémétrie interne » of the new admin: every voice turn, from Ava's own base. Same logic as the current panel. */
export default function InternalTelemetryPage() {
  const telemetry = useLatencyTelemetry({ sharedChoices: true });
  const { internal, internalError, internalPeriod, loading, v2Period } = telemetry;
  const [view, setView] = useState<View>("stages");
  const period = internalPeriod ?? v2Period;
  const samples = internal?.samples ?? NONE;
  const dashboard = useLatencyDashboard(samples, period, SERIES);

  return (
    <div className="adm2-stack" data-testid="internal-telemetry-page">
      <TelemetryFilters telemetry={telemetry} other="Latences PostHog" />
      <p className="adm2-help">
        <strong>Mesure :</strong> chaque tour vocal, enregistré par Ava dans sa base, même sans PostHog. <strong>Ne mesure pas :</strong> les tours que le navigateur n’a pas pu enregistrer.{" "}
        <Link className="adm2-link" to={adminTabPath("latency-telemetry")}>Voir Latences PostHog</Link>{" "}
        <HelpTip subject="Source : AVA interne">Tous les environnements sont lus ensemble, sauf les parties en bac à sable, à inclure avec la case du haut. Une étape sans mesure est notée « non mesuré », jamais zéro.</HelpTip>
      </p>
      <section className="adm2-stack" aria-label="Statistiques de latence">
        <div className="adm2-line">
          <h2>Statistiques de latence par tour <span className="adm2-tag">AVA interne</span></h2>
          {internal ? <p className="adm2-help">{plural(samples.length, "tour vocal", "tours vocaux")} · points {dashboard.bucket.label} · du {day(period.from)} au {day(period.to)}</p> : null}
        </div>
        <Rereading telemetry={telemetry} />
        {internal?.samplesCapped ? <p role="alert" className="adm2-notice">Lecture limitée aux 20 000 premiers événements : réduisez la période. Les tours les plus récents manquent.</p> : null}
        {!internal ? (
          loading ? <p className="adm2-help" role="status">Chargement des mesures internes…</p>
            : <p role="alert" className="adm2-notice adm2-notice-bad"><strong>Mesures AVA internes indisponibles pour cette période.</strong> {internalError ? `${internalError}. ` : ""}Vérifiez la période, vos droits d’admin ou la table des tours vocaux.</p>
        ) : samples.length ? <StageTiles samples={samples} period={period} dashboard={dashboard} />
          : <p className="adm2-notice">Aucun tour vocal interne mesuré sur cette période et ces filtres. C’est une absence de données, pas une latence nulle.</p>}
      </section>
      <div><Segments label="Vue de la télémétrie interne" options={VIEWS} value={view} onChange={(next) => setView(next)} /></div>
      {view === "v2" ? <VoiceTimelineView from={v2Period.from} to={v2Period.to} />
        : !internal ? <p className="adm2-empty">Rien à montrer sans les mesures internes.</p>
          : view === "control" ? <ControlView telemetry={telemetry} internal={internal} />
            : !samples.length ? <p className="adm2-empty">Aucun tour vocal à montrer.</p>
              : view === "stages" ? <StagesView dashboard={dashboard} /> : <ServicesView dashboard={dashboard} />}
    </div>
  );
}
