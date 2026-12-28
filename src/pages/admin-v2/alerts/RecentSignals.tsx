import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ALERT_LIMITS, FALLBACK_ALERT_COUNT, LLM_BUDGET_WARNING_TOKENS, P95_TARGET_MS, localeLabel, useRecentAlerts, type AlertSource,
} from "@/components/admin/alerts/useRecentAlerts";
import { moment } from "@/components/admin/alerts/incidentText";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Stat } from "@/components/adminV2/Stat";
import { adminSessionPath, adminTabPath } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { CHARACTER_RESCUE_LINE_ERROR } from "@/services/voiceTelemetry";
import { ALL_ALERT_LOCALES, type AlertLocaleFilter } from "@/services/alertsByLocale";
import { LOCALES, UNKNOWN_LOCALE } from "@/services/locale/locales";

type Recent = ReturnType<typeof useRecentAlerts>;

const SOURCES: Record<AlertSource, string> = {
  sessions: "les parties", errors: "les erreurs voix", turns: "les tours de parole", latencies: "les temps de réponse", usage: "la taille des appels aux modèles", llmFailures: "les échecs des modèles",
};
const LANGUAGES = [ALL_ALERT_LOCALES, ...LOCALES, UNKNOWN_LOCALE] as AlertLocaleFilter[];
const COMPONENTS: Record<string, string> = { stt: "Écoute", tts: "Voix", video: "Vidéo", llm: "Modèle" };
const number = (value: number) => value.toLocaleString("fr-FR");
const ms = (value: number) => `${number(value)} ms`;

function Figures({ recent }: { recent: Recent }) {
  const { metrics, shown, failureSummary, failed, loaded, capped } = recent;
  const stat = (label: string, source: AlertSource, value: number, alert: boolean, detail: string, help: ReactNode) => (
    <Stat label={label} help={help}
      value={!loaded ? "…" : failed[source] ? null : `${capped(source) ? "au moins " : ""}${number(value)}`}
      state={!loaded ? undefined : failed[source] ? { tone: "bad", text: "Lecture impossible" } : alert ? { tone: "bad", text: "Alerte" } : undefined}
      detail={detail} />
  );
  const voiceErrors = shown.errors.length - metrics.scoreFailures;
  return (
    <div className="adm2-stats adm2-stats-wide">
      {stat("Erreurs voix", "errors", voiceErrors, voiceErrors > 0, "écoute, voix et vidéo", "Erreurs notées pendant les appels, sans celles du questionnaire. Alerte dès la première.")}
      {stat("Note proposée en échec", "errors", metrics.scoreFailures, metrics.scoreFailures > 0, "questionnaire", "Le questionnaire parlé n’a pas réussi à proposer une note à partir de la réponse du joueur.")}
      {stat("Modèle LLM indisponible", "llmFailures", failureSummary.retired, failureSummary.retired > 0, "modèle retiré, réponse 404", "Appels refusés parce que le modèle n’est plus proposé. Il faut en choisir un autre.")}
      {stat("Solutions de secours", "turns", metrics.fallbacks, metrics.fallbacks >= FALLBACK_ALERT_COUNT, `alerte à partir de ${FALLBACK_ALERT_COUNT}`, "Tours où le service prévu a été remplacé par un autre.")}
      <Stat label="Cas lents (p95)" help="19 tours sur 20 vont plus vite que ce temps."
        value={!loaded ? "…" : failed.latencies || metrics.p95 === null ? null : ms(metrics.p95)}
        state={!loaded ? undefined : failed.latencies ? { tone: "bad", text: "Lecture impossible" } : (metrics.p95 ?? 0) > P95_TARGET_MS ? { tone: "bad", text: "Alerte" } : undefined}
        detail={`objectif ${ms(P95_TARGET_MS)}${loaded && capped("latencies") ? `, sur ${ALERT_LIMITS.latencies} tours lus au plus` : ""}`} />
      {stat("Budgets LLM", "usage", metrics.budgetWarnings, metrics.budgetWarnings > 0, `réponses à ${number(LLM_BUDGET_WARNING_TOKENS)} tokens ou plus`, "Appels à un modèle anormalement longs, donc plus lents et plus chers.")}
    </div>
  );
}

function ByLanguage({ recent: { byLocale, failed, loaded } }: { recent: Recent }) {
  const cell = (source: AlertSource, value: ReactNode) => (failed[source] ? "non lu" : value);
  return (
    <section className="adm2-card" aria-label="Par langue de session">
      <div className="adm2-card-head">
        <h2>Par langue de session</h2>
        <HelpTip subject="Par langue de session">Langue notée au moment de l’événement, sinon celle de sa partie des dernières 24 heures. « Inconnue » quand aucune des deux n’est notée.</HelpTip>
      </div>
      {!loaded ? <p className="adm2-help" role="status">Lecture…</p> : byLocale.length === 0 ? <p className="adm2-empty">{Object.keys(failed).length ? "Rien à montrer : des lectures ont échoué." : "Aucun signal depuis 24 heures."}</p> : (
        <div className="adm2-table-scroll">
          <table className="adm2-table" aria-label="Alertes par langue de session">
            <thead>
              <tr>
                <th>Langue</th><th className="adm2-number">Sessions</th><th className="adm2-number">Erreurs voix</th><th>Pannes par fournisseur</th>
                <th className="adm2-number">Secours</th><th className="adm2-number">Tours critiques</th><th className="adm2-number">p95</th><th className="adm2-number">Modèle en échec</th>
              </tr>
            </thead>
            <tbody>
              {byLocale.map((line) => (
                <tr key={line.locale}>
                  <td>{localeLabel(line.locale)}</td>
                  <td className="adm2-number">{cell("sessions", line.sessions)}</td>
                  <td className="adm2-number">{cell("errors", line.voiceErrors)}</td>
                  <td>{cell("errors", line.providers.length ? line.providers.map((item) => `${item.provider} ${item.count}`).join(" · ") : "—")}</td>
                  <td className="adm2-number">{cell("turns", line.fallbacks)}</td>
                  <td className="adm2-number">{cell("turns", line.criticalTurns)}</td>
                  <td className="adm2-number">{cell("latencies", line.p95Ms === null ? "—" : ms(line.p95Ms))}</td>
                  <td className="adm2-number">{cell("llmFailures", line.llmFailures)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type RecentError = Recent["shown"]["errors"][number];
const isRescue = (error: RecentError) => error.error_type === CHARACTER_RESCUE_LINE_ERROR;
/** Who said a rescue line, and why: the player only hears a character who does not follow. */
function rescueText({ metadata_json: details }: RecentError): string {
  const character = (details?.metadata as { character?: unknown } | undefined)?.character;
  const cause = typeof details?.error_message === "string" ? ` : ${details.error_message}` : "";
  return `${typeof character === "string" ? displayNameForCharacter(character) : "Un personnage"} a dit une phrase de secours au lieu de répondre${cause}`;
}

function Errors({ recent: { shown, metrics, failed, loaded, capped } }: { recent: Recent }) {
  return (
    <section className="adm2-card" aria-label="Erreurs récentes">
      <h2>Erreurs récentes</h2>
      <p className="adm2-help">
        {loaded && !failed.turns ? `${capped("turns") ? "Au moins " : ""}${metrics.criticalTurns} tour(s) critique(s) ou échoué(s), ` : ""}objectif p95 ≤ {P95_TARGET_MS / 1000} s. Les 15 dernières erreurs au plus.
      </p>
      {!loaded ? null : failed.errors ? <p className="adm2-error">Erreurs non lues : {failed.errors}</p> : shown.errors.length === 0 ? <p className="adm2-empty">Aucune erreur voix récente.</p> : (
        <ul className="adm2-lines">
          {shown.errors.slice(0, 15).map((error) => (
            <li key={error.id}>
              <p><strong>{COMPONENTS[error.component] ?? error.component}</strong> · {isRescue(error) ? rescueText(error) : error.error_type}{error.provider ? ` · ${error.provider}` : ""}</p>
              <p className="adm2-help">{moment(error.created_at)}{error.session_id ? <> · <Link className="adm2-link" to={adminSessionPath(error.session_id)}>Voir la partie</Link></> : " · partie non notée"}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ModelFailures({ recent: { failureSummary, failed, loaded } }: { recent: Recent }) {
  return (
    <section className="adm2-card" aria-label="Appels de modèle en échec">
      <div className="adm2-card-head">
        <h2>Appels de modèle en échec</h2>
        <HelpTip subject="Appels de modèle en échec">Lus dans le journal des appels aux modèles, pour les parties des dernières 24 heures. Un modèle retiré répond 404 : il faut en choisir un autre.</HelpTip>
      </div>
      {!loaded ? null : failed.llmFailures ? <p className="adm2-error">Échecs non lus : {failed.llmFailures}</p> : failureSummary.groups.length === 0 ? <p className="adm2-empty">Aucun appel de modèle en échec.</p> : (
        <ul className="adm2-lines">
          {failureSummary.groups.slice(0, 12).map((group) => (
            <li key={`${group.feature}|${group.model}|${group.retiredModel}`}>
              <p><strong>{group.model}</strong> · {group.feature}{group.retiredModel ? <> <span className="adm2-tag adm2-tag-bad">modèle retiré (404)</span></> : null}</p>
              <p className="adm2-help">{group.count} échec(s) · {group.lastMessage}</p>
            </li>
          ))}
        </ul>
      )}
      {failureSummary.groups.length > 12 ? <p className="adm2-help">… et {failureSummary.groups.length - 12} autre(s) groupe(s).</p> : null}
      <Link className="adm2-button" to={adminTabPath("llm")}>Changer un modèle</Link>
    </section>
  );
}

/** What the journals of the last 24 hours say, for the chosen language. */
export function RecentSignals({ recent }: { recent: Recent }) {
  const { localeFilter, setLocaleFilter, loading, load, failed } = recent;
  const unread = (Object.keys(failed) as AlertSource[]).map((source) => SOURCES[source]);
  return (
    <>
      <section className="adm2-stack" aria-label="Dernières 24 heures">
        <div className="adm2-line">
          <h2>Dernières 24 heures</h2>
          <div className="adm2-filters">
            <label htmlFor="alerts-language">
              <span>Langue de session</span>
              <select id="alerts-language" aria-label="Langue de session des alertes" className="adm2-input" value={localeFilter} onChange={(event) => setLocaleFilter(event.target.value as AlertLocaleFilter)}>
                {LANGUAGES.map((locale) => <option key={locale} value={locale}>{locale === ALL_ALERT_LOCALES ? "Toutes" : localeLabel(locale)}</option>)}
              </select>
            </label>
            <button type="button" className="adm2-button" disabled={loading} onClick={() => void load()}>{loading ? "Lecture…" : "Rafraîchir"}</button>
          </div>
        </div>
        {unread.length ? <p role="alert" className="adm2-notice adm2-notice-bad"><strong>Chiffres incomplets.</strong> Non lu : {unread.join(", ")}. Ce n’est pas un zéro.</p> : null}
        <Figures recent={recent} />
      </section>
      <div className="adm2-alerts-lists"><Errors recent={recent} /><ModelFailures recent={recent} /></div>
      <ByLanguage recent={recent} />
    </>
  );
}
