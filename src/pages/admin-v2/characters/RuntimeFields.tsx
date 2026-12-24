import { Link } from "react-router-dom";
import { activationBlock, closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { nextDesktopCall } from "@/components/admin/characters/runtime/characterVideo";
import type { CharacterRuntime } from "@/components/admin/characters/runtime/useCharacterRuntime";
import { SelectInput, SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { adminTabPath } from "@/services/adminNavigation";
import { settingCharacter } from "@/services/characterSettings";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS } from "@/services/deviceClass";
import { AVATAR_LABELS, ENGINE_LABELS } from "@/services/effectiveVoice";
import { describeCurrentEffectiveVoice } from "@/services/effectiveVoiceCurrent";
import { getOutputSettings, withCharacterVideoChoice } from "@/services/streamingAvatar/settings";
import type { CharacterVideoLink } from "@/services/streamingAvatar/types";
import type { TTSProviderId } from "@/services/tts/types";
import { isLive, type Activation, type CharacterEntry } from "./RuntimeDraft";
import { checkName, ofName, VIDEO_SERVICES, VOICE_SERVICES } from "./RuntimeText";

/** What each block of a character needs. */
export interface CharacterProps {
  name: string;
  entry: CharacterEntry;
  form: SettingForm;
  runtime: CharacterRuntime;
  activation: Activation;
  /** Why some checks say nothing: the sheets, the memories or the settings were not read. */
  unread: { content: boolean; settings: boolean };
}

export function CharacterFace({ name, url }: { name: string; url: string | null }) {
  return url ? <img className="adm2-initial" src={url} alt={`Portrait ${ofName(name)}`} /> : <span className="adm2-initial" aria-hidden>{name.charAt(0)}</span>;
}

export function StatusTags({ entry: { profile, view }, activation, unread }: Pick<CharacterProps, "entry" | "activation" | "unread">) {
  const live = isLive(activation, profile);
  const unknown = unread.content || unread.settings;
  return (
    <span className="adm2-actions">
      <span className={live ? "adm2-tag adm2-tag-ok" : "adm2-tag"}>{live ? "Actif" : "Inactif"}</span>
      <span className={`adm2-tag ${view.ready && !unknown ? "adm2-tag-ok" : "adm2-tag-watch"}`}>{unknown ? "Contrôles non lus" : view.ready ? "Configuré" : "Incomplet"}</span>
    </span>
  );
}

/** Closed while something is missing, as in « Orchestration », and while the game does not know the character. */
export function ActiveField({ name, entry: { profile }, form, activation }: CharacterProps) {
  const key = profile.character_key;
  const current = activation.profiles.find(({ id }) => id === profile.id);
  const open = current?.enabled || activation.savedActivation[profile.id];
  const missing = activation.gaps[key];
  const reasons = [
    current ? activationBlock(missing?.map(checkName) ?? missing) : "Activation non lue. Utilisez « Actualiser ».",
    closedInGame(key) ? "Pas encore ouvert dans le jeu" : null,
  ].filter((reason): reason is string => reason !== null);
  return (
    <SettingField form={form} id="personnages-actif" path={[key, "enabled"]} of={name}
      blocked={!open && reasons.length > 0 ? `${reasons.map((reason) => reason.replace(/\.$/, "")).join(". ")}.` : undefined} />
  );
}

export function GreetingField({ name, entry: { profile }, form }: CharacterProps) {
  return <SettingField form={form} id="personnages-accueil" path={[profile.character_key, "opening_line"]} of={name} rows={3} placeholder="Première phrase du personnage" />;
}

export function VoiceServiceField({ name, entry: { profile }, form, stacked }: CharacterProps & { stacked?: boolean }) {
  return <SettingField form={form} id="personnages-moteur-voix" path={[profile.character_key, "tts_provider"]} of={name} options={VOICE_SERVICES} stacked={stacked} />;
}

/** The voice comes from « Identifiants »: says when it is missing, or not applied yet. */
export function VoiceNotice({ name, entry: { profile, view }, unread }: CharacterProps) {
  const ids = <Link className="adm2-link" to={adminTabPath("character-ids")}>Identifiants</Link>;
  if (unread.settings || !profile.tts_provider) return null;
  if (!view.catalogued) {
    return <p className="adm2-error">Aucune voix {ofName(name)} pour ce service. Ajoutez-la dans {ids}.{profile.tts_voice_id ? ` Le jeu garde pour l’instant ${profile.tts_voice_id}.` : ""}</p>;
  }
  return profile.tts_voice_id && view.catalogued !== profile.tts_voice_id
    ? <p className="adm2-help">Le jeu utilise encore {profile.tts_voice_id}. Enregistrer le profil applique la voix de {ids}.</p>
    : null;
}

/** What the game plays first on each device, with the choices on screen. */
export function PlayedVoice({ entry: { profile, view }, runtime, short }: CharacterProps & { short?: boolean }) {
  const key = profile.character_key;
  const known = settingCharacter(key);
  if (!known) return null;
  const closed = closedInGame(key);
  const avatar = withCharacterVideoChoice(runtime.avatarSettings, key, view.videoChoice);
  const played = DEVICE_CLASSES.map((device) => ({
    device: DEVICE_CLASS_LABELS[device],
    voice: describeCurrentEffectiveVoice(device, known, { ttsProvider: profile.tts_provider, ttsVoiceId: profile.tts_voice_id }, { avatar }),
  }));
  if (short) {
    const speakers = new Map<string, string[]>();
    for (const { device, voice } of played) {
      const speaker = voice.speaker === "avatar" && voice.avatarProvider ? `voix de ${AVATAR_LABELS[voice.avatarProvider]}` : ENGINE_LABELS[voice.engine as TTSProviderId] ?? voice.engine;
      speakers.set(speaker, [...(speakers.get(speaker) ?? []), device.toLowerCase()]);
    }
    return <p className="adm2-help"><strong>{closed ? "Prévu, pas encore ouvert dans le jeu" : "Joué"} :</strong> {[...speakers].map(([speaker, devices]) => (speakers.size === 1 ? `${speaker}, sur tous les appareils` : `${speaker} (${devices.join(", ")})`)).join(" ; ")}</p>;
  }
  return (
    <>
      {closed ? <p className="adm2-help">Prévu : le jeu ne fait pas encore parler ce personnage.</p> : null}
      <ul className="adm2-lines">{played.map(({ device, voice: { summary } }) => <li key={device}><strong>{device} :</strong> {summary}</li>)}</ul>
    </>
  );
}

export function VideoServiceField({ name, entry: { profile, view }, form, stacked }: CharacterProps & { stacked?: boolean }) {
  const saved = view.savedVideo.link;
  const provider = (link: unknown) => (link as CharacterVideoLink | null | undefined)?.provider ?? null;
  return (
    <SettingField form={form} id="personnages-video-service" path={[profile.character_key, "video", "link"]} of={name} stacked={stacked}
      show={(link) => String(VIDEO_SERVICES.find(({ value }) => value === provider(link))?.label ?? provider(link))}>
      {({ value, onChange, ...field }) => (
        <SelectInput {...field} value={provider(value)} options={VIDEO_SERVICES}
          onChange={(next) => onChange(next === null ? null : next === saved?.provider ? saved : { provider: next })} />
      )}
    </SettingField>
  );
}

/** Desktop call with the general video switch as it is now. */
export function NextCall({ entry: { profile, view }, runtime }: CharacterProps) {
  return (
    <p className="adm2-help">
      <strong>{closedInGame(profile.character_key) ? "Prévu sur ordinateur" : "Prochain appel sur ordinateur"} :</strong> {nextDesktopCall(runtime.avatarSettings, profile.character_key, view.videoChoice, getOutputSettings().mode)}
    </p>
  );
}
