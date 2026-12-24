import { useId } from "react";
import { Link } from "react-router-dom";
import { useVoiceTurnDiagnostics, type VoiceTurnFilterValues } from "@/components/admin/telemetry/useVoiceTurnDiagnostics";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { adminSessionPath } from "@/services/adminNavigation";
import { ENVIRONMENTS, getActiveEnvironment } from "@/services/environmentContext";
import { day, duration, plural } from "./words";

const FILTERS = [
  ["character", "Personnage"], ["provider", "Service"], ["model", "Modèle"], ["transport", "Transport"],
  ["code_version", "Version du code"], ["prompt_version", "Version des prompts"], ["config_version", "Version des réglages"], ["turn_id", "Identifiant du tour"],
] as const;
const ORIGINS: Record<string, string> = {
  capture_start: "Début de l’enregistrement", ptt_release: "Fin du push-to-talk", app_turn_decision: "Fin de parole décidée par Ava", transcript_final: "Transcription finalisée", text_submitted: "Envoi de texte",
};
const STATUSES: Record<string, string> = {
  started: "commencé", completed: "terminé", interrupted: "interrompu", cancelled: "annulé", timeout: "délai dépassé", failed: "échoué", no_audio: "sans son",
};
const EVENTS: Record<string, string> = { voice_turn_started: "début du tour", voice_turn_finished: "fin du tour", voice_turn_gm: "Game Master" };
const COVERAGE: Record<string, string> = { complete: "complète", partial: "partielle" };

const written = (filters: VoiceTurnFilterValues) => JSON.stringify(FILTERS.map(([key]) => filters[key] ?? ""));

/** Attempts, Game Master and events of the current call page, 100 events at a time. */
export function VoiceTimelineView({ from, to }: { from: string; to: string }) {
  const id = useId();
  const { page, filters, setFilters, applied, error, loading, load } = useVoiceTurnDiagnostics({ from, to });
  const environment = getActiveEnvironment();
  const waiting = page !== null && written(filters) !== written(applied);
  return (
    <section className="adm2-card adm2-stack" aria-label="Chronologie vocale V2">
      <div className="adm2-card-head">
        <h2>Chronologie vocale V2 : {ENVIRONMENTS.find((item) => item.id === environment)?.label ?? environment}</h2>
        <HelpTip subject="Chronologie vocale V2">
          Tentatives de réponse et passages du Game Master, dans l’environnement choisi en haut de la page. La sortie du son est estimée par le logiciel ; la fin réelle de la parole n’est pas mesurée. Seule la période du haut s’applique ici, pas les sept filtres.
        </HelpTip>
      </div>
      <form className="adm2-filters adm2-filters-even" onSubmit={(event) => { event.preventDefault(); void load(); }}>
        {FILTERS.map(([key, name]) => (
          <label key={key} htmlFor={`${id}-${key}`}><span>{name}</span>
            <input id={`${id}-${key}`} className="adm2-input" value={filters[key] ?? ""} onChange={(event) => { const { value } = event.target; setFilters((current) => ({ ...current, [key]: value })); }} />
          </label>
        ))}
        <button type="submit" className="adm2-button adm2-button-main" disabled={loading}>Appliquer les filtres V2</button>
        {waiting && !loading ? <p><span className="adm2-tag adm2-tag-watch" role="status">choix pas encore appliqués</span></p> : null}
      </form>
      <p className="adm2-help">Écrire la valeur exacte. Service, modèle et transport portent sur la voix (TTS).</p>
      {loading ? <p className="adm2-help" role="status">Lecture…</p> : null}
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">{error}</p> : null}
      {page ? (
        <>
          <p>
            {plural(page.summary.attempts, "tentative")} · {plural(page.summary.gmObservations, "observation")} GM · couverture : {Object.entries(page.summary.coverage).map(([state, count]) => `${COVERAGE[state] ?? state} ${count}`).join(", ") || "aucune"} · {plural(page.invalidRows, "ligne invalide", "lignes invalides")}
            <span className="adm2-help"> (sur la page affichée)</span>
          </p>
          {Object.keys(page.summary.byOrigin).length ? (
            <div className="adm2-table-scroll">
              <table className="adm2-table" aria-label="Sortie estimée par origine">
                <thead><tr><th>Temps compté depuis</th><th className="adm2-number">Sortie estimée p50</th><th className="adm2-number">p95</th><th className="adm2-number">Mesurées</th></tr></thead>
                <tbody>
                  {Object.entries(page.summary.byOrigin).map(([origin, stats]) => (
                    <tr key={origin}><td>{ORIGINS[origin] ?? origin}</td><td className="adm2-number">{duration(stats.outputEstimatedMs.p50)}</td><td className="adm2-number">{duration(stats.outputEstimatedMs.p95)}</td><td className="adm2-number">{stats.outputEstimatedMs.count} / {stats.attempts}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="adm2-help">p50 et p95 par interpolation linéaire : ils peuvent différer un peu des autres vues.</p>
            </div>
          ) : null}
          {page.events.length ? (
            <ul className="adm2-lines" aria-label="Événements">
              {page.events.map((event) => (
                <li key={event.id}>
                  <details>
                    <summary>{day(event.created_at)} · {event.turn.character} · {event.turn.turn_id} · {STATUSES[event.turn.status] ?? event.turn.status} · {EVENTS[event.event_name] ?? event.event_name}</summary>
                    {event.turn.session_id ? <p><Link className="adm2-link" to={adminSessionPath(event.turn.session_id)}>Voir la partie</Link></p> : null}
                    <pre className="adm2-pre">{JSON.stringify(event.turn, null, 2)}</pre>
                  </details>
                </li>
              ))}
            </ul>
          ) : <p className="adm2-empty">{page.invalidRows ? "Aucune ligne lisible sur cette page." : "Aucune donnée V2 dans cette fenêtre."}</p>}
          <div className="adm2-actions">
            <button type="button" className="adm2-button" disabled={loading || page.page.offset === 0} onClick={() => void load(Math.max(0, page.page.offset - 100), applied)}>Page précédente</button>
            <button type="button" className="adm2-button" disabled={loading || page.page.nextOffset === null} onClick={() => void load(page.page.nextOffset ?? 0, applied)}>Page suivante</button>
          </div>
          {page.page.capped ? <p role="alert" className="adm2-notice">Limite de 3 000 événements atteinte : réduisez la fenêtre.</p> : null}
        </>
      ) : null}
    </section>
  );
}
