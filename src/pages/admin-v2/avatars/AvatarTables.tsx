import { Link } from "react-router-dom";
import { ANAM_CUE_LABELS, ANAM_EMOTION_LABELS } from "@/components/admin/avatars/avatarLabels";
import type { VoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { CharacterName, plannedVoice } from "@/components/adminV2/CharacterName";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SettingField, type FieldOption } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { adminTabPath } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS, type DeviceClass } from "@/services/deviceClass";
import { SETTING_CHARACTERS, type SettingCharacter } from "@/services/characterSettings";
import { describeCurrentEffectiveVoice, type EffectiveVoiceOverrides } from "@/services/effectiveVoiceCurrent";
import { TAVUS_AVATAR_CHARACTERS, type StreamingAvatarSettings } from "@/services/streamingAvatar";
import { ANAM_CUE_TAGS, ANAM_DEFAULT_EMOTION_CUES, ANAM_PERFORMANCE_EMOTIONS, ANAM_SMILING_CUE_TAGS } from "../../../../supabase/functions/_shared/streamingAvatarRequest";
import { tavusFaces, tavusTones, tavusVoices } from "../characters/RuntimeText";
import { withVideo } from "./avatarFields";

export function PlayedVoices({ settings, profiles, ready }: { settings: StreamingAvatarSettings; profiles: VoiceProfiles; ready: boolean }) {
  const cell = (device: DeviceClass, character: SettingCharacter, overrides: EffectiveVoiceOverrides) => {
    if (!ready) return "…";
    const profile = profiles[character];
    if (!profile) return "Fiche non lue : voix inconnue.";
    const voice = describeCurrentEffectiveVoice(device, character, profile, overrides);
    return plannedVoice(character, [voice], voice.summary);
  };
  const lines: Array<{ name: string; device: DeviceClass; overrides: EffectiveVoiceOverrides }> = [
    { name: "Avec la vidéo allumée, sur ordinateur", device: "desktop", overrides: withVideo(settings) },
    ...DEVICE_CLASSES.map((device) => ({ name: device === "desktop" ? "Ordinateur" : DEVICE_CLASS_LABELS[device], device, overrides: { avatar: settings } })),
  ];
  return (
    <section className="adm2-card" aria-label="Voix réellement jouée">
      <div className="adm2-card-head">
        <h2>Voix réellement jouée</h2>
        <HelpTip subject="Voix réellement jouée">
          Calculée comme dans le jeu, avec les réglages de cette page, même non enregistrés. Les lignes par appareil suivent les choix actuels de la page Appareils. Emma n’a la vidéo que si sa fiche lui donne un service vidéo.
        </HelpTip>
      </div>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><th scope="col">Appareil</th>{SETTING_CHARACTERS.map((character) => <th key={character} scope="col"><CharacterName id={character} /></th>)}</tr></thead>
          <tbody>
            {lines.map(({ name, device, overrides }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {SETTING_CHARACTERS.map((character) => <td key={character}>{cell(device, character, overrides)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const tavusId = (name: string) => `avatars-streaming-avatar-tavus-personnage-${name}` as SettingId;

/** Read only: each character's own Tavus settings are changed in Personnages. */
export function TavusCharacters({ settings }: { settings: StreamingAvatarSettings }) {
  const { tavus, characterIds } = settings;
  const said = (options: readonly FieldOption[], value: unknown) => options.find((option) => option.value === (value ?? null))?.label ?? String(value);
  const lines: Array<{ id: SettingId; read: (character: string) => string }> = [
    { id: tavusId("visage"), read: (character) => String(characterIds[character]?.tavus?.faceId || tavus.characters[character]?.faceId || "Général") },
    { id: tavusId("source-voix"), read: (character) => said(tavusVoices(settings), tavus.characters[character]?.voiceSource) },
    { id: tavusId("ton-voix"), read: (character) => said(tavusTones(settings), tavus.characters[character]?.echoEmotion) },
    { id: tavusId("emotion-parole"), read: (character) => said(tavusFaces(tavus.emotion), tavus.characters[character]?.emotion) },
    { id: tavusId("emotion-ecoute"), read: (character) => said(tavusFaces(tavus.listeningEmotion), tavus.characters[character]?.listeningEmotion) },
  ];
  return (
    <section className="adm2-card" aria-label="Tavus par personnage">
      <div className="adm2-card-head">
        <h2>Tavus par personnage</h2>
        <HelpTip subject="Tavus par personnage">« Général » : le personnage suit les réglages de cette page. Un personnage avec un autre visage ouvre une nouvelle vidéo à son entrée ; avec le même visage, seules les émotions changent.</HelpTip>
        <span className="adm2-tag">Lecture seule</span>
        <span className="adm2-actions adm2-push">
          <Link className="adm2-button" to={adminTabPath("character-ids")}>Visages</Link>
          <Link className="adm2-button" to={adminTabPath("character-runtime")}>Régler dans Personnages</Link>
        </span>
      </div>
      <div className="adm2-table-scroll">
        <table className="adm2-table adm2-table-pinned">
          <thead><tr><th scope="col">Réglage</th>{TAVUS_AVATAR_CHARACTERS.map((character) => <th key={character} scope="col">{displayNameForCharacter(character)}</th>)}</tr></thead>
          <tbody>
            {lines.map(({ id, read }) => (
              <tr key={id}>
                <th scope="row"><span className="adm2-with-tip">{settingFact(id).label}<HelpTip subject={settingFact(id).label}>{settingFact(id).help}</HelpTip></span></th>
                {TAVUS_AVATAR_CHARACTERS.map((character) => <td key={character}>{read(character)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const CUES = ANAM_CUE_TAGS.map((value) => ({ value, label: ANAM_CUE_LABELS[value] }));
const EMOTIONS_ID = "avatars-streaming-avatar-anam-personnage-emotions";

export function AnamEmotions({ settings, form, confirm }: { settings: StreamingAvatarSettings; form: SettingForm; confirm: Confirm }) {
  const tables = settings.anam.emotionCues;
  const characters = Object.keys(tables);
  const fact = settingFact(EMOTIONS_ID);
  const smiling = characters.map((character) => ({
    character, emotions: ANAM_PERFORMANCE_EMOTIONS.filter((emotion) => ANAM_SMILING_CUE_TAGS.includes(tables[character][emotion])),
  })).filter(({ emotions }) => emotions.length > 0);
  const isDefault = (character: string) => ANAM_PERFORMANCE_EMOTIONS.every((emotion) => tables[character][emotion] === ANAM_DEFAULT_EMOTION_CUES[emotion]);
  const reset = async (character: string) => {
    if (await confirm({
      title: `Remettre les expressions ${displayNameForCharacter(character)} par défaut ?`,
      text: "Les dix expressions de ce personnage sont remplacées dans la saisie. Rien n’est enregistré avant « Enregistrer ».",
      action: "Remettre par défaut",
    })) form.set(["anam", "emotionCues", character], { ...ANAM_DEFAULT_EMOTION_CUES });
  };
  return (
    <section className="adm2-card" aria-label={fact.label}>
      <div className="adm2-card-head">
        <h2>{fact.label}</h2>
        <HelpTip subject={fact.label}>{fact.help} À gauche, l’émotion de la réplique ; à droite, ce que reçoit le visage. « Aucune balise » laisse le style de jeu général. Les valeurs par défaut ne sourient jamais.</HelpTip>
      </div>
      {smiling.map(({ character, emotions }) => (
        <p key={character} className="adm2-notice" role="status">{displayNameForCharacter(character)} sourit pour : {emotions.map((emotion) => ANAM_EMOTION_LABELS[emotion]).join(", ")}.</p>
      ))}
      <div className="adm2-table-scroll">
        <table className="adm2-table adm2-grid-fields">
          <thead><tr><th scope="col">Émotion</th>{characters.map((character) => <th key={character} scope="col">{displayNameForCharacter(character)}</th>)}</tr></thead>
          <tbody>
            {ANAM_PERFORMANCE_EMOTIONS.map((emotion) => (
              <tr key={emotion}>
                <th scope="row">{ANAM_EMOTION_LABELS[emotion]}</th>
                {characters.map((character) => {
                  const path = ["anam", "emotionCues", character, emotion];
                  return (
                    <td key={character} className={form.changed(path) ? "adm2-cell-changed" : undefined}>
                      <SettingField form={form} id={EMOTIONS_ID} path={path} options={CUES} bare of={`${displayNameForCharacter(character)}, ${ANAM_EMOTION_LABELS[emotion]}`} />
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <th scope="row">Défauts</th>
              {characters.map((character) => (
                <td key={character}><button type="button" className="adm2-button adm2-button-quiet" disabled={isDefault(character)} onClick={() => void reset(character)}>Remettre {displayNameForCharacter(character)} par défaut</button></td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
