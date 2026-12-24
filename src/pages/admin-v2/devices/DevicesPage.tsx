import { useState } from "react";
import { Link } from "react-router-dom";
import { DEVICE_CHARACTERS } from "@/components/admin/characters/preparedCharacters";
import { useDeviceSettings } from "@/components/admin/devices/useDeviceSettings";
import type { useOutputMode } from "@/components/admin/frame/useOutputMode";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { CharacterName, plannedVoice } from "@/components/adminV2/CharacterName";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { FactRow, SelectInput, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, charactersSaver, useCharactersForm, useFieldNames, type SettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { adminTabPath } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { SETTING_CHARACTERS, type SettingCharacter } from "@/services/characterSettings";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS, type DeviceClass } from "@/services/deviceClass";
import {
  DEVICE_SERVICES_KEY, DEVICE_TTS_PROVIDERS, TTS_PROVIDER_LABELS, VOICE_CHARACTERS,
  type DeviceCharacterVoice, type DeviceServicesSettings,
} from "@/services/deviceServices";
import { AVATAR_LABELS, shortVoiceId, type EffectiveVoice } from "@/services/effectiveVoice";
import { describeCurrentEffectiveVoice } from "@/services/effectiveVoiceCurrent";
import type { OutputMode } from "@/services/streamingAvatar";
import type { TTSProviderId } from "@/services/tts/types";
import { DeviceResult, type Played } from "./DeviceResult";
import { SELECTABLE_STREAMING_AVATAR_PROVIDERS } from "../../../../supabase/functions/_shared/streamingAvatarRequest";

type Devices = ReturnType<typeof useDeviceSettings>;

const OUTPUTS = [
  { value: "settings", label: "Suivre le choix général" },
  { value: "voice", label: "Voix seule" },
  { value: "avatar", label: "Avatar vidéo" },
];
const MODES = [{ value: "tts", label: "Voix seule" }, { value: "streaming_avatar", label: "Avatar vidéo" }] as const;
const AVATARS = [{ value: null, label: "Celui de la page Avatars vidéo" }, ...SELECTABLE_STREAMING_AVATAR_PROVIDERS.map((value) => ({ value, label: AVATAR_LABELS[value] }))];
const ENGINES = DEVICE_TTS_PROVIDERS.map((value) => ({ value, label: TTS_PROVIDER_LABELS[value] }));
const OWN_VOICE = { value: null, label: "Voix du personnage" };

/** « Appareils » of the new admin: what each screen really plays first. Same logic as the current panel. */
export default function DevicesPage({ outputMode, changeOutputMode }: ReturnType<typeof useOutputMode>) {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const [saveChanged] = useState(() => charactersSaver(changedFieldsSaver<DeviceServicesSettings>(DEVICE_SERVICES_KEY, names), DEVICE_CHARACTERS));
  const devices = useDeviceSettings({ saveChanged, everyone: true });
  const { value, saved, setValue, loading, legacyFormat, catalogue, conflicts, profiles } = devices;
  const form = useCharactersForm({ value, saved, setValue, names }, DEVICE_CHARACTERS);
  const played = (device: DeviceClass, character: SettingCharacter) => describeCurrentEffectiveVoice(device, character, profiles[character] ?? null, {
    deviceServices: value[device], catalogue, configuredOutput: outputMode,
  });
  const chooseMode = async (mode: OutputMode) => {
    if (mode === outputMode) return;
    const cut = mode === "tts";
    if (await confirm({
      title: cut ? "Couper la vidéo de tous les personnages ?" : "Ouvrir la vidéo des personnages ?",
      text: `Enregistré tout de suite, pris en compte au début de chaque nouvelle partie.${cut ? "" : " Chaque appareil garde son propre choix."}`,
      action: cut ? "Voix seule" : "Avatar vidéo",
    })) await changeOutputMode(mode);
  };

  return (
    <div className="adm2-stack" data-testid="devices-page">
      {dialog}
      <ChangesInBar form={form} disabled={loading} />
      <section className="adm2-card" aria-label="Vidéo ou voix pour tous">
        <FactRow id="appareils-video-globale" group>
          {() => <Segments label="Vidéo pour tous les personnages" options={MODES} value={outputMode} onChange={(mode) => void chooseMode(mode)} />}
        </FactRow>
      </section>
      {legacyFormat ? <OldFormat devices={devices} /> : null}
      {loading ? <p className="adm2-help" role="status">Chargement…</p> : (
        <>
          <div className="adm2-thirds">
            {DEVICE_CLASSES.map((device) => <DeviceCard key={device} device={device} form={form} played={played} />)}
          </div>
          <p className="adm2-help adm2-with-tip">
            Ces choix sont lus au début de chaque appel.
            <HelpTip subject="Appareils">
              La vidéo demande aussi une place libre quand les places sont comptées (Festival & places). Emma n’a la vidéo que si sa fiche lui donne un service vidéo. Un avatar Anam ou HeyGen garde sa propre voix.
            </HelpTip>
          </p>
          <div>
            <Fold title="Voix par appareil" note={`${SETTING_CHARACTERS.length} personnages, ${DEVICE_CLASSES.length} appareils`}
              changed={form.count(...DEVICE_CLASSES.map((device) => [device, "characters"]))} open={conflicts.length > 0}>
              <div className="adm2-stack">
                <Engines devices={devices} form={form} />
                <PlayedVoices devices={devices} played={played} />
                <OldVoices devices={devices} />
              </div>
            </Fold>
            <Fold title="Service vidéo et écoute de chaque appareil" note={`${DEVICE_CLASSES.length} appareils`}
              changed={form.count(...DEVICE_CLASSES.map((device) => [device, "avatarProvider"]))}>
              <Services devices={devices} form={form} played={played} />
            </Fold>
            <Fold title="Moteur de repli" note="1 réglage expert">
              <section className="adm2-card" aria-label="Moteur de repli">
                <FactRow id="appareils-moteur-repli">
                  {(field) => <SelectInput {...field} value={devices.fallbackEngine} options={ENGINES} onChange={(engine) => void devices.changeFallbackEngine(engine as TTSProviderId)} />}
                </FactRow>
              </section>
            </Fold>
          </div>
        </>
      )}
    </div>
  );
}

function OldFormat({ devices: { save, saving, dirty } }: { devices: Devices }) {
  return (
    <div className="adm2-notice" role="status">
      <p>Ancien format lu sans perte : le moteur commun de chaque appareil s’applique à Max et à Emma, et les ID de voix saisis sont conservés. Enregistrez pour passer au nouveau format.</p>
      {dirty ? null : <button type="button" className="adm2-button" disabled={saving} onClick={() => void save()}>{saving ? "Enregistrement…" : "Passer au nouveau format"}</button>}
    </div>
  );
}

function DeviceCard({ device, form, played }: { device: DeviceClass; form: SettingForm; played: Played }) {
  return (
    <section className="adm2-card" aria-label={DEVICE_CLASS_LABELS[device]}>
      <div className="adm2-card-head"><h2>{DEVICE_CLASS_LABELS[device]}</h2></div>
      <DeviceResult device={device} played={played} />
      <SettingField form={form} id="appareils-sortie" path={[device, "output"]} options={OUTPUTS} of={DEVICE_CLASS_LABELS[device]} stacked
        more="« Avatar vidéo » n’a d’effet que si le choix général est sur Avatar vidéo." />
    </section>
  );
}

function showVoice(value: unknown): string {
  const { ttsProvider, legacyVoiceId } = (value ?? {}) as Partial<DeviceCharacterVoice>;
  const engine = ttsProvider ? TTS_PROVIDER_LABELS[ttsProvider] : OWN_VOICE.label;
  return legacyVoiceId ? `${engine}, voix saisie à la main` : engine;
}

function Engines({ devices: { setEngine }, form }: { devices: Devices; form: SettingForm }) {
  return (
    <section className="adm2-card" aria-label="Moteur de voix de chaque personnage">
      <div className="adm2-card-head">
        <h2>Moteur de voix de chaque personnage</h2>
        <HelpTip subject="Moteur de voix">Le service qui fait parler ce personnage sur cet appareil. « Voix du personnage » : celle de sa fiche.</HelpTip>
      </div>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><th scope="col">Personnage</th>{DEVICE_CLASSES.map((device) => <th key={device} scope="col">{DEVICE_CLASS_LABELS[device]}</th>)}</tr></thead>
          <tbody>
            {SETTING_CHARACTERS.map((character) => (
              <tr key={character}>
                <th scope="row"><CharacterName id={character} /></th>
                {DEVICE_CLASSES.map((device) => {
                  const path = [device, "characters", character];
                  return (
                    <td key={device} className={form.changed(path) ? "adm2-cell-changed" : undefined}>
                      <SettingField form={form} id="appareils-moteur-voix" path={path} of={`${displayNameForCharacter(character)}, ${DEVICE_CLASS_LABELS[device]}`} bare show={showVoice}>
                        {({ value, onChange: _whole, ...field }) => (
                          <SelectInput {...field} value={(value as DeviceCharacterVoice).ttsProvider} options={[OWN_VOICE, ...ENGINES]}
                            onChange={(engine) => setEngine(device, character, engine as TTSProviderId | null)} />
                        )}
                      </SettingField>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="adm2-help">« Inactif » : le jeu ne propose pas encore ce personnage. Ses voix se préparent ici sans rien changer pour les joueurs.</p>
    </section>
  );
}

function PlayedVoices({ devices: { value, catalogue }, played }: { devices: Devices; played: (device: DeviceClass, character: SettingCharacter) => EffectiveVoice }) {
  const [device, setDevice] = useState<DeviceClass>("smartphone");
  return (
    <section className="adm2-card" aria-label="Ce qui est joué">
      <div className="adm2-card-head">
        <h2>Ce qui est joué</h2>
        <span className="adm2-push"><Segments<DeviceClass> label="Appareil" options={DEVICE_CLASSES.map((id) => ({ value: id, label: DEVICE_CLASS_LABELS[id] }))} value={device} onChange={setDevice} /></span>
      </div>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><th scope="col">Personnage</th><th scope="col">D’où vient la voix</th><th scope="col">Ce que le joueur entend</th></tr></thead>
          <tbody>
            {SETTING_CHARACTERS.map((character) => {
              const engine = value[device].characters[character]?.ttsProvider ?? null;
              const voice = engine ? catalogue[character]?.[engine]?.trim() || null : null;
              const heard = played(device, character);
              return (
                <tr key={character}>
                  <th scope="row"><CharacterName id={character} /></th>
                  <td>
                    {!engine ? "Moteur et voix du personnage."
                      : voice ? <>Voix du catalogue : <span title={voice}>{shortVoiceId(voice)}</span></>
                      : <>Aucune voix {TTS_PROVIDER_LABELS[engine]} pour {displayNameForCharacter(character)} dans le catalogue : voix du personnage si elle utilise ce moteur, sinon voix par défaut du moteur. <Link className="adm2-link" to={adminTabPath("voice")}>Compléter le catalogue</Link></>}
                  </td>
                  <td data-testid={`played-${device}-${character}`} title={heard.voiceId ?? undefined}>{plannedVoice(character, [heard], heard.summary)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="adm2-actions adm2-actions-end">
        <Link className="adm2-button" to={adminTabPath("voice")}>Catalogue des voix et réglages fins</Link>
        <Link className="adm2-button" to={adminTabPath("character-runtime")}>Voix propre de chaque personnage</Link>
      </div>
    </section>
  );
}

function OldVoices({ devices: { conflicts, adoptCatalogueVoice } }: { devices: Devices }) {
  return (
    <section className="adm2-card" aria-label="Anciennes voix saisies à la main">
      <div className="adm2-card-head"><h2>Anciennes voix saisies à la main</h2></div>
      {conflicts.length === 0 ? <p className="adm2-help">Aucune : toutes les voix viennent du catalogue ou de la fiche du personnage.</p> : conflicts.map(({ device, character, engine, legacyVoiceId, catalogueVoiceId }) => (
        <FactRow key={`${device}-${character}`} id="appareils-voix-ancienne">
          {() => (
            <>
              <p className="adm2-help" data-testid={`old-voice-${device}-${character}`}>
                <strong>{displayNameForCharacter(character)}, {DEVICE_CLASS_LABELS[device]}, {TTS_PROVIDER_LABELS[engine]}</strong> : ID saisi conservé ({shortVoiceId(legacyVoiceId)}), différent du catalogue
                ({catalogueVoiceId ? shortVoiceId(catalogueVoiceId) : "vide"}). C’est lui qui est joué.
              </p>
              <button type="button" className="adm2-button" onClick={() => adoptCatalogueVoice(device, character)}>Utiliser le catalogue</button>
            </>
          )}
        </FactRow>
      ))}
    </section>
  );
}

function Services({ devices: { value, sttLabel }, form, played }: { devices: Devices; form: SettingForm; played: Played }) {
  return (
    <section className="adm2-card" aria-label="Service vidéo et écoute">
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><th scope="col">Service</th>{DEVICE_CLASSES.map((device) => <th key={device} scope="col">{DEVICE_CLASS_LABELS[device]}</th>)}</tr></thead>
          <tbody>
            <tr>
              <th scope="row"><span className="adm2-with-tip">Avatar vidéo<HelpTip subject="Service vidéo de cet appareil">Le service qui anime le visage du personnage. Sans effet si l’appareil est en voix seule, ou si le personnage a son propre service vidéo.</HelpTip></span></th>
              {DEVICE_CLASSES.map((device) => (
                <td key={device} className={form.changed([device, "avatarProvider"]) ? "adm2-cell-changed" : undefined}>
                  <SettingField form={form} id="appareils-service-video" path={[device, "avatarProvider"]} options={AVATARS} of={DEVICE_CLASS_LABELS[device]} bare disabled={value[device].output === "voice"} />
                  {VOICE_CHARACTERS.every((character) => played(device, character).output === "tts") ? <p className="adm2-help">Sans effet : cet appareil est en voix.</p> : null}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Transcription (écoute)</th>
              {DEVICE_CLASSES.map((device) => <td key={device}>{sttLabel}<p className="adm2-help"><Link className="adm2-link" to={adminTabPath("stt")}>réglé dans Voix & écoute</Link></p></td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
