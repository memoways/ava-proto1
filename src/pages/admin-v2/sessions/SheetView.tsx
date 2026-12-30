import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { sessionDuration, sessionEndLabel } from "@/components/admin/sessions/sessionEnd";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import { Fold } from "@/components/adminV2/Levels";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { PREPARED_CHARACTERS } from "@/services/characterSettings";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { sessionDeviceLabel } from "@/services/deviceClass";
import { sessionLocaleAdminLabel } from "@/services/locale/locales";
import { sessionCharacterLabel, sessionCharacterMetadata } from "@/services/sessionCharacters";
import { readSessionEffectiveSettings } from "@/services/sessionEffectiveSettings";
import { Rows, type Row } from "./sessionParts";
import { CONTEXTS, dateTime, ENVIRONMENTS } from "./sessionWords";

const Card = ({ title, rows, children }: { title: string; rows?: readonly Row[]; children?: ReactNode }) => (
  <section className="adm2-card" aria-label={title}><h2>{title}</h2>{rows ? <Rows rows={rows} /> : null}{children}</section>
);
const NONE = "Aucune";

function EffectiveSettings({ deviceInfo }: { deviceInfo: unknown }) {
  const record = readSessionEffectiveSettings(deviceInfo);
  const title = "Réglages effectifs au début de l’appel";
  if (!record) return <Card title={title}><p className="adm2-help">Réglages effectifs : non enregistrés (session antérieure au 8 novembre 2026).</p></Card>;
  const source = record.settings_source === "database" ? "base (admin_settings)" : record.settings_source === "fallback" ? "repli : copie locale ou défauts du code" : record.settings_source;
  return (
    <Card title={title} rows={[
      ["Modèle Max", record.max_model],
      ["Modèle du Game Master", record.gm_model],
      ["Sortie", record.output_mode === "streaming_avatar" ? `Avatar ${record.avatar_provider ?? ""}`.trim() : "Voix seule"],
      ["Moteur TTS", [record.tts_provider, record.tts_model].filter(Boolean).join(" · ")],
      ["Voix", record.voice_id ? <><span className="adm2-mono">{record.voice_id}</span> ({record.voice_source})</> : record.voice_source],
      ["Réglages", `${source}${record.settings_fallback_reason ? ` (${record.settings_fallback_reason})` : ""} · ${ENVIRONMENTS[record.settings_environment] ?? record.settings_environment} · ${dateTime(record.settings_updated_at)}`],
      ["Max", record.characters.max.summary],
      ["Emma", record.characters.emma.summary],
      ...PREPARED_CHARACTERS.flatMap((key): Row[] => (record.characters[key] ? [[displayNameForCharacter(key), record.characters[key]!.summary]] : [])),
      ["Hérités de la production", record.settings_inherited_from_prod.join(", ")],
    ]} />
  );
}

/** Everything written with the session besides what was said. */
export function SheetView({ session }: { session: SessionRow }) {
  const characters = sessionCharacterMetadata(session);
  const role = session.player_role && typeof session.player_role === "object" ? session.player_role : null;
  return (
    <div className="adm2-cards">
      <Card title="Appel" rows={[
        ["Début", dateTime(session.started_at)],
        ["Fin", session.ended_at ? dateTime(session.ended_at) : "Pas de fin enregistrée"],
        ["Durée", sessionDuration(session.duration_seconds)],
        ["Statut", session.ended_at ? "Terminée" : "En cours, ou quittée sans raccrocher"],
        ["Raison de fin", session.game_over_reason ? <>{sessionEndLabel({ ...session, ended_at: session.ended_at ?? session.started_at ?? "?" })} <span className="adm2-mono">{session.game_over_reason}</span></> : "Non notée"],
        ["Confiance", session.trust_level ?? "Non notée"],
        ["Branche", session.branch || NONE],
      ]} />
      <Card title="Personnages" rows={[
        ["Personnages rencontrés", characters.character_keys.map(displayNameForCharacter).join(", ") || "Aucune conversation"],
        ["Parcours des personnages", sessionCharacterLabel(session)],
        ["Changements de personnage", String(characters.character_switch_count)],
      ]}>
        <h3 className="adm2-party-sub">Déclencheurs activés</h3>
        {session.triggers_activated?.length
          ? <ul className="adm2-party-tags">{session.triggers_activated.map((trigger) => <li key={trigger} className="adm2-tag">{trigger}</li>)}</ul>
          : <p className="adm2-help">Aucun déclencheur enregistré.</p>}
        <p className="adm2-party-sub"><Link className="adm2-goto" to={`${adminV2TabPath("video-decisions")}?session=${encodeURIComponent(session.id)}`}>Voir les décisions vidéo</Link></p>
      </Card>
      <Card title="Joueur et contexte" rows={[
        ["Compte", session.account_display_name ?? "public"],
        ["Environnement", ENVIRONMENTS[session.environment_id] ?? session.environment_id],
        ["Contexte", CONTEXTS[session.context_type] ?? session.context_type],
        ["Testeur", session.tester_label || "Aucun"],
        ["Invitation", session.test_invitation_id?.slice(0, 8) || NONE],
        ["Campagne", session.campaign_id || NONE],
        ["Appareil", sessionDeviceLabel(session)],
        ["Langue", sessionLocaleAdminLabel(session)],
        ["Trace", session.diagnostic_trace_enabled ? "Tracée" : "Non enregistrée"],
        ["Identifiant", <span className="adm2-mono" key="id">{session.id}</span>],
      ]} />
      <EffectiveSettings deviceInfo={session.device_info} />
      {role ? (
        <Card title="Rôle du joueur" rows={[["Pour le joueur", role.summary_for_user], ["Pour Max", role.summary_for_max]]}>
          <Fold title="JSON complet"><pre className="adm2-pre adm2-text-source adm2-mono" tabIndex={0} aria-label="Rôle du joueur, JSON complet">{JSON.stringify(role, null, 2)}</pre></Fold>
        </Card>
      ) : null}
    </div>
  );
}
