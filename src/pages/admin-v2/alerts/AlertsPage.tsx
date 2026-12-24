import { useState } from "react";
import { Link } from "react-router-dom";
import { incidentAdvice, incidentEnd, incidentTitle, moment } from "@/components/admin/alerts/incidentText";
import { useIncidentAlerts } from "@/components/admin/alerts/useIncidentAlerts";
import { useRecentAlerts } from "@/components/admin/alerts/useRecentAlerts";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { changedFieldsSaver, useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { adminTabPath } from "@/services/adminNavigation";
import { INCIDENT_ALERTS_KEY, type Incident, type IncidentSettings } from "@/services/incidentAlerts";
import { PublicGateNotices } from "./PublicGateNotices";
import { RecentSignals } from "./RecentSignals";

type Alerts = ReturnType<typeof useIncidentAlerts>;

const THRESHOLDS = [
  ["alertes-erreurs-service", "serviceErrors"], ["alertes-erreurs-minutes", "serviceMinutes"], ["alertes-reponses-ratees", "mutedReplies"],
  ["alertes-video-appels", "videoCalls"], ["alertes-video-minutes", "videoMinutes"],
] as const;

const calls = (count: number) => `${count} appel${count > 1 ? "s" : ""} touché${count > 1 ? "s" : ""}`;

function OpenIncident({ incident }: { incident: Incident }) {
  const { grave, severity, impact, action, tab } = incidentAdvice(incident);
  return (
    <li>
      <div>
        <p>
          <span className={`adm2-tag ${grave ? "adm2-tag-bad" : "adm2-tag-watch"}`}>{severity}</span> <strong>{incidentTitle(incident)}</strong>
        </p>
        <p>{impact}</p>
        <p><strong>À faire :</strong> {action}</p>
        <p className="adm2-help">
          Depuis {moment(incident.firstSeenAt)} · dernière erreur {moment(incident.lastSeenAt)}{incident.calls > 0 ? ` · ${calls(incident.calls)}` : ""} · message Telegram {incident.sent ? "envoyé" : "non envoyé"}
        </p>
      </div>
      {tab ? <Link className="adm2-button" to={adminTabPath(tab.id)}>{tab.label}</Link> : null}
    </li>
  );
}

/** First thing read: what is open now, or why nobody can say. */
function Now({ alerts }: { alerts: Alerts }) {
  const { report, error, environmentLabel, refresh } = alerts;
  const open = report?.incidents.filter((incident) => !incident.closedAt) ?? [];
  const watched = report !== null && report.settings.enabled && report.watching && !report.lastError && !error;
  return (
    <section className="adm2-card adm2-alerts-now" aria-label="En ce moment">
      <div className="adm2-card-head">
        <h2>En ce moment</h2>
        <HelpTip subject="En ce moment">
          Pannes relevées dans l’environnement {environmentLabel}, relues toutes les 30 secondes. La surveillance réagit aux appels : sans appel, elle ne peut voir ni une panne, ni sa fin. Une panne se ferme seule quand un appel remarche, ou après une heure sans nouvelle erreur.
        </HelpTip>
        {report === null && !error ? null : watched && open.length === 0
          ? <span className="adm2-tag adm2-tag-ok">Aucune panne en cours</span>
          : open.length > 0 ? <span className="adm2-tag adm2-tag-bad">{open.length} panne{open.length > 1 ? "s" : ""} en cours</span>
            : <span className="adm2-tag adm2-tag-bad">État inconnu</span>}
      </div>
      {report === null && !error ? <p className="adm2-help" role="status">Lecture des alertes…</p> : null}
      {error ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p><strong>Alertes indisponibles.</strong> {report ? "La dernière relecture a échoué : ce qui suit date de la lecture d’avant." : "Rien ne dit s’il y a une panne en ce moment."} ({error})</p>
          <button type="button" className="adm2-button" onClick={() => void refresh()}>Réessayer</button>
        </div>
      ) : null}
      {report && !report.settings.enabled ? (
        <p role="alert" className="adm2-notice adm2-notice-bad"><strong>Alertes éteintes.</strong> Aucune panne n’est relevée ni envoyée pour {environmentLabel} : une liste vide ici ne prouve rien.</p>
      ) : null}
      {report && !report.watching ? (
        <p role="alert" className="adm2-notice adm2-notice-bad"><strong>Surveillance non installée.</strong> Aucune panne ne sera relevée et aucune alerte ne partira.</p>
      ) : null}
      {report?.lastError ? <p role="alert" className="adm2-notice adm2-notice-bad"><strong>Dernière erreur de la surveillance :</strong> {report.lastError}</p> : null}
      {open.length > 0 ? <ul className="adm2-lines">{open.map((incident) => <OpenIncident key={incident.id} incident={incident} />)}</ul> : null}
      {watched && open.length === 0 ? <p className="adm2-help">La surveillance marche. Elle ne voit que les pannes rencontrées pendant un appel.</p> : null}
    </section>
  );
}

function LastIncidents({ incidents }: { incidents: Incident[] }) {
  return (
    <section className="adm2-card" aria-label="Dernières pannes">
      <div className="adm2-card-head">
        <h2>Dernières pannes</h2>
        <HelpTip subject="Dernières pannes">Les vingt dernières : modèle, mémoire et images, limite de requêtes, volume de demandes, voix, transcription, personnage muet, vidéo coupée.</HelpTip>
      </div>
      {incidents.length === 0 ? <p className="adm2-empty">Aucune panne relevée.</p> : (
        <div className="adm2-table-scroll">
          <table className="adm2-table" aria-label="Dernières pannes">
            <thead><tr><th>Panne</th><th>Début</th><th className="adm2-number">Appels touchés</th><th>Fin</th><th>Message Telegram</th></tr></thead>
            <tbody>
              {incidents.map((incident) => (
                <tr key={incident.id}>
                  <td>{incidentTitle(incident)}</td>
                  <td>{moment(incident.firstSeenAt)}</td>
                  <td className="adm2-number">{incident.calls}</td>
                  <td>{incident.closedAt ? <>{incidentEnd(incident)}{incident.outcome === "recovered" ? `, dernière erreur ${moment(incident.lastSeenAt)}` : ""}</> : <span className="adm2-tag adm2-tag-bad">{incidentEnd(incident)}</span>}</td>
                  <td>{incident.sent ? "envoyé" : "non envoyé"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Telegram({ alerts, form }: { alerts: Alerts; form: SettingForm }) {
  return (
    <SettingCard title="Alertes Telegram" help="Un message quand une panne commence, un autre au premier appel qui remarche.">
      <SettingField form={form} id="alertes-envoi" path={["enabled"]} />
      {alerts.draft.enabled ? null : <p className="adm2-notice">Éteintes : plus aucune panne n’est relevée, ni sur cette page, ni sur Telegram.</p>}
      <div className="adm2-actions adm2-actions-end">
        <p className="adm2-help">Réglage de l’environnement {alerts.environmentLabel}.</p>
        <button type="button" className="adm2-button" disabled={alerts.testing} onClick={() => void alerts.test()}>
          {alerts.testing ? "Envoi…" : "Envoyer un message d’essai"}
        </button>
      </div>
    </SettingCard>
  );
}

/** « Alertes » of the new admin: what is broken now, then the last 24 hours. Same logic as the current panels. */
export default function AlertsPage() {
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<IncidentSettings>(INCIDENT_ALERTS_KEY, names));
  const alerts = useIncidentAlerts({ saveChanged });
  const recent = useRecentAlerts();
  const { report, draft, setDraft } = alerts;
  const form = useSettingForm({ value: draft, saved: report?.settings ?? draft, setValue: setDraft, names });

  return (
    <div className="adm2-stack" data-testid="alerts-page">
      <ChangesInBar form={form} disabled={report === null} />
      <Now alerts={alerts} />
      <PublicGateNotices recent={recent} />
      <RecentSignals recent={recent} />
      {report ? (
        <>
          <LastIncidents incidents={report.incidents} />
          <Telegram alerts={alerts} form={form} />
          <Fold title="Quand prévenir : seuils des pannes" count={THRESHOLDS.length} changed={form.count(...THRESHOLDS.map(([, field]) => [field]))}>
            <section className="adm2-card" aria-label="Seuils des pannes">
              {THRESHOLDS.map(([id, field]) => <SettingField key={id} form={form} id={id} path={[field]} />)}
            </section>
          </Fold>
        </>
      ) : null}
    </div>
  );
}
