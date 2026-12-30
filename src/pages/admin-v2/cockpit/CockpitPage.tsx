import { useCallback, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { incidentEnd, incidentTitle, moment } from "@/components/admin/alerts/incidentText";
import { useDeviceSettings } from "@/components/admin/devices/useDeviceSettings";
import { amount, usd } from "@/components/admin/festival/festivalText";
import { useConcurrencyLimits } from "@/components/admin/festival/useConcurrencyLimits";
import { useFestivalBudget } from "@/components/admin/festival/useFestivalBudget";
import { useLocalePublication } from "@/components/admin/locales/useLocalePublication";
import { sessionDuration, sessionEndLabel } from "@/components/admin/sessions/sessionEnd";
import { accountLabel } from "@/components/admin/sessionTitle";
import { settingFact } from "@/components/adminV2/facts";
import { SettingRow } from "@/components/adminV2/SettingRow";
import { Spark } from "@/components/adminV2/Spark";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { adminSessionPath, adminTabPath } from "@/services/adminNavigation";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { describeCurrentEffectiveVoice } from "@/services/effectiveVoiceCurrent";
import type { EnvironmentId } from "@/services/environmentContext";
import type { VideoBlock } from "@/services/festivalBudget";
import { loadIncidentReport } from "@/services/incidentAlerts";
import { DEFAULT_LOCALE, LOCALES, LOCALE_ADMIN_NAMES, type Locale } from "@/services/locale";
import { loadPosthogLatencyStats } from "@/services/posthogLatencyStats";
import { sessionCharacterLabel } from "@/services/sessionCharacters";
import type { OutputMode } from "@/services/streamingAvatar";
import { checkName } from "../characters/RuntimeText";
import type { Played } from "../devices/DeviceResult";
import { loadCallSettings } from "./callReads";
import { CharacterCalls, StationNotice } from "./CharacterCalls";
import {
  checkSettingsReadable, countFeedbackToHandle, countGapsWithProduction, FEEDBACK_DAYS, incidentsOfTheDay, loadCharacterStates, loadLatestSessions,
  loadTestModesNow, type CharacterState,
} from "./cockpitReads";
import { PublicPasswordCard } from "./PublicPasswordCard";

type Budget = ReturnType<typeof useFestivalBudget>;
type Seats = ReturnType<typeof useConcurrencyLimits>;
type Publication = ReturnType<typeof useLocalePublication>;

const FAST = 30_000;
const SLOW = 5 * 60_000;
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;
const seconds = (ms: number) => (ms / 1000).toLocaleString("fr-CH", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const latency = () => loadPosthogLatencyStats({ period: "24h", include_sandbox: false });

/** First page of the new admin: what happens now, the emergency switch, the password of the public site, and what deserves a look. */
export default function CockpitPage({ outputMode }: { outputMode: OutputMode }) {
  const environmentId = useAdminEnvironment().environmentId as EnvironmentId;
  const budget = useFestivalBudget();
  const seats = useConcurrencyLimits();
  const publication = useLocalePublication();
  const characters = useRead(loadCharacterStates);
  return (
    <div className="adm2-stack" data-testid="cockpit-page">
      <p className="adm2-help">Environnement : <strong>{budget.environmentLabel}</strong>. Les places, le coût et les pannes sont relus toutes les 30 secondes.</p>
      <div className="adm2-stats adm2-live">
        <Players seats={seats} />
        <ResponseTime />
        <Incidents environmentId={environmentId} />
        <Spending budget={budget} />
      </div>
      <div className="adm2-split adm2-split-side">
        <div className="adm2-stack">
          <NextCall outputMode={outputMode} budget={budget} seats={seats} publication={publication} characters={characters} />
          <Characters {...characters} />
          <LatestSessions environmentId={environmentId} />
        </div>
        <div className="adm2-stack">
          <VoiceEverywhere budget={budget} />
          <PublicPasswordCard production={environmentId === "prod"} />
          <ToWatch environmentId={environmentId} publication={publication} />
        </div>
      </div>
    </div>
  );
}

function Open({ tab, children }: { tab: string; children: ReactNode }) {
  return <Link className="adm2-link" to={adminTabPath(tab)}>{children}</Link>;
}

function Players({ seats: { occupancy, occupancyError, live, liveVideo, liveVoice } }: { seats: Seats }) {
  const counted = !occupancyError && occupancy?.limits.enabled ? occupancy.limits : null;
  const places = counted ? counted.videoMax + counted.voiceMax : 0;
  return (
    <Stat label="Joueurs en ce moment" value={counted && String(live.length)} unit={counted ? `sur ${places} places` : undefined}
      gauge={counted ? { value: live.length, max: places } : undefined}
      detail={<>{counted ? `${liveVideo} en vidéo, ${liveVoice} en voix` : occupancyError ? "Occupation indisponible" : occupancy ? "Limites de places éteintes : rien n’est compté" : "Lecture des places…"}. <Open tab="festival">Places</Open></>} />
  );
}

function ResponseTime() {
  const { value, error } = useRead(latency, SLOW);
  const median = value?.latency.firstSound.p50 ?? null;
  const points = value?.timeline.map((point) => point.firstSoundP50) ?? [];
  return (
    <Stat label="Temps de réponse" value={median === null ? null : `${seconds(median)} s`}
      help="Du dernier mot du joueur au premier son du personnage : une réponse sur deux est plus rapide. Mesure PostHog, sans les bacs à sable."
      detail={(
        <>
          <Spark values={points} label="Temps de réponse sur 24 heures" />
          {error ? "PostHog ne répond pas" : value ? `${plural(value.latency.firstSound.measured, "réponse mesurée", "réponses mesurées")} en 24 h` : "Lecture…"}. <Open tab="latency-telemetry">Latences</Open>
        </>
      )} />
  );
}

function Incidents({ environmentId }: { environmentId: string }) {
  const { value, error } = useRead(useCallback(() => loadIncidentReport(environmentId), [environmentId]), FAST);
  const recent = value ? incidentsOfTheDay(value.incidents) : [];
  const open = recent.filter((incident) => !incident.closedAt).length;
  // Alerts switched off detect nothing: no incident then says nothing about the services.
  const watched = Boolean(value?.watching && value.settings.enabled && !value.lastError);
  const state = !value ? "Lecture…" : value.lastError ? `La surveillance est en erreur : ${value.lastError}` : !value.settings.enabled ? "Alertes éteintes : rien n’est surveillé" : !value.watching ? "La surveillance n’est pas installée" : null;
  const last = recent[0];
  // The server gives its last 20 incidents.
  const more = recent.length > 0 && recent.length === value?.incidents.length && recent.length >= 20;
  return (
    <Stat label="Pannes, 24 heures" value={value && !error && (watched || recent.length > 0) ? `${recent.length}${more ? " ou plus" : ""}` : null}
      state={open ? { tone: "bad", text: `${open} en cours` } : undefined}
      detail={(
        <>
          {error ? "Alertes indisponibles" : state ?? (last ? `${incidentTitle(last)}, ${moment(last.lastSeenAt)}, ${incidentEnd(last)}` : "Aucune panne vue")}. <Open tab="alerts">Alertes</Open>
        </>
      )} />
  );
}

function Spending({ budget: { report, error } }: { budget: Budget }) {
  const envelope = report?.settings.envelopeUsd ?? null;
  return (
    <Stat label="Coût estimé" value={report && usd(report.cost.totalUsd)} unit={envelope ? `sur ${amount(envelope)} $` : undefined}
      gauge={report && envelope ? { value: report.cost.totalUsd, max: envelope } : undefined}
      detail={<>{report && error ? "Actualisation impossible : ce chiffre peut dater" : report ? `${amount(report.videoMinutesToday, 1)} min de vidéo aujourd’hui` : error ? "Coût indisponible" : "Lecture…"}. <Open tab="festival">Budget</Open></>} />
  );
}

const BLOCKED: Record<VideoBlock, string> = {
  voice_everywhere: "« Voix partout » est allumé",
  video_daily_cap: "le plafond vidéo du jour est atteint",
  budget_reached: "l’enveloppe du festival est atteinte",
};

type Characters = { value: CharacterState[] | null; error: string | null };

function NextCall({ outputMode, budget, seats, publication, characters }: { outputMode: OutputMode; budget: Budget; seats: Seats; publication: Publication; characters: Characters }) {
  const { value, loading, catalogue, profiles } = useDeviceSettings({ everyone: true });
  const settings = useRead(checkSettingsReadable);
  const calls = useRead(loadCallSettings);
  const waiting = loading || (!settings.value && !settings.error) || (!budget.report && !budget.error) || (!seats.occupancy && !seats.occupancyError);
  const partial = Boolean(budget.error || seats.occupancyError);
  const played: Played = (device, character) => describeCurrentEffectiveVoice(device, character, profiles[character] ?? null, {
    deviceServices: value[device], catalogue, configuredOutput: outputMode, avatar: calls.value?.avatar,
  });
  const limits = seats.occupancy?.limits;
  const full = Boolean(limits?.enabled && seats.liveVideo >= limits.videoMax);
  const block = budget.report?.videoBlock;
  const forced = block ? BLOCKED[block] : full ? "aucune place vidéo n’est libre" : null;
  const isPublic = (locale: Locale) => locale === DEFAULT_LOCALE || publication.saved[locale] === "public";
  return (
    <section className="adm2-card" aria-label="Ce que le joueur aura s’il appelle maintenant">
      <div className="adm2-card-head"><h2>Ce que le joueur aura s’il appelle maintenant</h2><Open tab="devices">Appareils</Open></div>
      {waiting ? <p className="adm2-help" role="status">Lecture…</p> : settings.error ? <p role="alert" className="adm2-notice">Réglages illisibles ({settings.error}).</p> : (
        <>
          {partial ? <p role="alert" className="adm2-notice">Places ou budget illisibles : un joueur peut avoir la voix là où la vidéo est annoncée.</p> : null}
          {!seats.loading && seats.value.enabled ? <StationNotice limits={seats.value} /> : null}
          {characters.error || calls.error ? <p role="alert" className="adm2-notice">Personnages illisibles ({characters.error ?? calls.error}).</p>
            : !characters.value || !calls.value ? <p className="adm2-help" role="status">Lecture…</p>
            : <CharacterCalls characters={characters.value} ready={calls.value.ready} listed={calls.value.listed} played={played} forced={forced} />}
        </>
      )}
      <div className="adm2-with-tip">
        <span>Langues ouvertes au public</span>
        {settings.error ? <span className="adm2-help">lecture impossible</span> : publication.loading || !settings.value ? <span className="adm2-help">Lecture…</span> : LOCALES.filter(isPublic).map((locale) => <span key={locale} className="adm2-tag adm2-tag-ok">{LOCALE_ADMIN_NAMES[locale]}</span>)}
        <Open tab="locales">Langues</Open>
      </div>
    </section>
  );
}

function Characters({ value, error }: Characters) {
  return (
    <section className="adm2-card" aria-label="Personnages">
      <div className="adm2-card-head"><h2>Personnages</h2><Open tab="character-runtime">Ouvrir</Open></div>
      {error ? <p role="alert" className="adm2-notice">Personnages illisibles ({error}).</p> : !value ? <p className="adm2-help" role="status">Lecture…</p> : (
        <ul className="adm2-people">
          {value.map(({ key, name, portrait, active, missing }) => (
            <li key={key}>
              {portrait ? <img src={portrait} alt="" /> : <span aria-hidden className="adm2-initial">{name[0]}</span>}
              <div>
                <strong>{name}</strong>
                <span className={active ? "adm2-tag adm2-tag-ok" : "adm2-tag"}>{active ? "Actif" : "Inactif"}</span>
                {missing === null ? <p className="adm2-help">Vérification impossible</p> : missing.length ? <p className="adm2-help">Manque : {missing.map(checkName).join(", ")}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LatestSessions({ environmentId }: { environmentId: string }) {
  const { value, error } = useRead(useCallback(() => loadLatestSessions(environmentId), [environmentId]), FAST);
  return (
    <section className="adm2-card" aria-label="Dernières parties">
      <div className="adm2-card-head"><h2>Dernières parties</h2><Open tab="sessions">Toutes les parties</Open></div>
      {error ? <p role="alert" className="adm2-notice">Parties illisibles ({error}).</p> : !value ? <p className="adm2-help" role="status">Lecture…</p>
        : value.length === 0 ? <p className="adm2-empty">Aucune partie dans cet environnement.</p> : (
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Partie</th><th scope="col">Personnage</th><th scope="col">Quand</th><th scope="col">Durée</th><th scope="col">Fin</th></tr></thead>
            <tbody>
              {value.map((session) => (
                <tr key={session.id}>
                  <th scope="row"><Link className="adm2-link" to={adminSessionPath(session.id)}>{session.name || accountLabel(session)}</Link></th>
                  <td>{sessionCharacterLabel(session)}</td>
                  <td>{session.started_at ? moment(session.started_at) : "Date inconnue"}</td>
                  <td>{sessionDuration(session.duration_seconds)}</td>
                  <td><span className="adm2-tag">{sessionEndLabel(session)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** The one switch acting at once on this page. The budget is read again just before writing (`switchVoiceEverywhere`). */
function VoiceEverywhere({ budget: { report, error, saving, environmentLabel, switchVoiceEverywhere } }: { budget: Budget }) {
  const { confirm, dialog } = useConfirm();
  const change = async (on: boolean) => {
    if (await confirm({
      title: on ? "Passer tout le monde en voix ?" : "Permettre de nouveau la vidéo ?",
      text: `Environnement : ${environmentLabel}. Appliqué tout de suite aux nouveaux appels. Les conversations en cours continuent.`,
      action: on ? "Passer en voix" : "Permettre la vidéo",
    })) await switchVoiceEverywhere(on);
  };
  return (
    <section className="adm2-card adm2-card-danger" aria-label="Arrêt d’urgence">
      {dialog}
      <div className="adm2-card-head"><h2>Arrêt d’urgence</h2></div>
      {report ? (
        <SettingRow label="Passer tout le monde en voix" help="Plus aucune vidéo ne démarre tant qu’il est allumé." immediate>
          {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={report.settings.voiceEverywhere} disabled={saving}
            onChange={(event) => void change(event.target.checked)} />}
        </SettingRow>
      ) : <p className="adm2-help" role={error ? "alert" : "status"}>{error ? `Interrupteur indisponible (${error}).` : "Lecture…"}</p>}
      {report && error ? <p role="alert" className="adm2-notice">Actualisation impossible ({error}). L’interrupteur affiché peut dater.</p> : null}
      <p className="adm2-help">Les conversations en cours continuent.</p>
    </section>
  );
}

/** A count to act on, or its reassuring zero. A failed read says so: it is never shown as « rien à faire ». */
function Watch({ read: { value, error }, nothing, some, tab, action, children }: {
  read: { value: number | null; error: string | null }; nothing: string; some: (count: number) => string; tab: string; action: string; children?: ReactNode;
}) {
  return (
    <li>
      <div className="adm2-line">
        <span>{error ? `${action} : lecture impossible` : value === null ? "Lecture…" : value ? some(value) : nothing}</span>
        {error || value ? <Link className="adm2-button" to={adminV2TabPath(tab)}>{action}</Link> : value === 0 ? <span className="adm2-tag adm2-tag-ok">OK</span> : null}
      </div>
      {children}
    </li>
  );
}

function ToWatch({ environmentId, publication }: { environmentId: EnvironmentId; publication: Publication }) {
  const tests = useRead(loadTestModesNow);
  const feedback = useRead(countFeedbackToHandle);
  const gaps = useRead(useCallback(() => (environmentId === "prod" ? Promise.resolve(0) : countGapsWithProduction(environmentId)), [environmentId]));
  const modes = tests.value ?? [];
  return (
    <section className="adm2-card" aria-label="À regarder">
      <div className="adm2-card-head"><h2>À regarder</h2></div>
      <ul className="adm2-items">
        <Watch read={{ value: tests.value && modes.length, error: tests.error }} nothing="Aucun mode de test actif" some={(count) => plural(count, "mode de test actif", "modes de test actifs")}
          tab="modes-test" action="Modes de test">
          {modes.length ? <p className="adm2-help">{modes.map(({ id }) => settingFact(id).label).join(", ")}</p> : null}
        </Watch>
        {LOCALES.filter((locale) => locale !== DEFAULT_LOCALE && publication.saved[locale] === "public").map((locale) => {
          const check = publication.publication[locale];
          const left = check && !check.ok ? check.notValidated.length : 0;
          return <Watch key={locale} read={{ value: publication.translationRows === null ? null : left, error: publication.translationsUnread ? "illisible" : null }} tab="locales" action="Langues"
            nothing={`${LOCALE_ADMIN_NAMES[locale]} : textes des écrans validés`} some={(count) => `${LOCALE_ADMIN_NAMES[locale]} : ${plural(count, "texte")} des écrans à valider`} />;
        })}
        <Watch read={feedback} nothing={`Retours vidéo tous traités (${FEEDBACK_DAYS} jours)`} some={(count) => `${plural(count, "retour vidéo", "retours vidéo")} à traiter (${FEEDBACK_DAYS} jours)`}
          tab="video-decisions" action="Retours vidéo" />
        {environmentId === "prod" ? null : (
          <Watch read={gaps} nothing="Aucun écart avec la production pour le joueur" some={(count) => `${plural(count, "réglage différent", "réglages différents")} de la production`}
            tab="compare-environments" action="Comparer" />
        )}
      </ul>
    </section>
  );
}
