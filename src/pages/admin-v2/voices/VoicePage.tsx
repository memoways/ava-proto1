import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { useVoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import type { ServiceDraft } from "@/components/admin/voices/useServiceDraft";
import {
  CARTESIA_VOICE, ELEVENLABS_VOICE, EVERY_CHARACTER, FISH_VOICE, GRADIUM_VOICE, INWORLD_VOICE, useGradiumCharacters, type GradiumCharacterOption,
} from "@/components/admin/voices/voiceServices";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { CharacterName, plannedVoice } from "@/components/adminV2/CharacterName";
import { settingFact } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { SettingField } from "@/components/adminV2/SettingField";
import { showValue, type SettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { SETTING_CHARACTERS, type SettingCharacter } from "@/services/characterSettings";
import { DEVICE_CLASS_LABELS, DEVICE_CLASSES } from "@/services/deviceClass";
import { AVATAR_LABELS, ENGINE_LABELS, type EffectiveVoice } from "@/services/effectiveVoice";
import { describeCurrentEffectiveVoice } from "@/services/effectiveVoiceCurrent";
import { DEFAULT_LOCALE } from "@/services/locale";
import { ELEVENLABS_MODELS, TTS_PRESETS, type TTSSettings } from "@/services/settingsService";
import { PROVIDER_ACTING_SUPPORT } from "@/services/tts/performanceIntent";
import {
  CARTESIA_MODELS, GRADIUM_OUTPUT_FORMATS, GRADIUM_VOICE_TUNING_DEFAULTS, INWORLD_MODELS,
  type CartesiaSettings, type FishSettings, type GradiumSettings, type InworldSettings,
} from "@/services/tts/providerSettings";
import type { TTSProviderId } from "@/services/tts/types";
import { elevenLabsCapabilities, supportsElevenLabsAudioTags } from "../../../../supabase/functions/_shared/elevenLabsModels";
import { DefaultsButton } from "../cinematics/RuleParts";
import { joinServiceForms, useGradiumForm, useNames, useServiceForm } from "./serviceForm";
import { Picks, TypedField, Unread } from "./parts";

const SERVICES: readonly TTSProviderId[] = ["elevenlabs", "gradium", "fish", "inworld", "cartesia"];
const MODEL_TEXTS: Readonly<Record<string, string>> = {
  eleven_v4: "Le plus émotif, mais lent : le son arrive après environ 1,1 seconde.",
  eleven_v4_turbo: "Expressif et rapide : le son arrive après environ 0,4 seconde. Choix expressif du jeu et de l’atelier.",
  eleven_v3: "Jeu dramatique, avec des indications d’émotion dans le texte.",
  eleven_v3_conversational: "Dialogue en direct, très court à démarrer, avec des indications d’émotion.",
  eleven_multilingual_v2: "Meilleure diction, phrases bien enchaînées.",
  eleven_flash_v2_5: "Très rapide : l’attente la plus courte.",
  "inworld-tts-2": "Dernier modèle : liberté de jeu et langue réglables.",
  "inworld-tts-1": "Ancien modèle : se règle avec la variabilité.",
  "inworld-tts-1-max": "Ancien modèle, meilleure qualité.",
  "sonic-3.5": "Dernier modèle : vitesse et volume, émotion en anglais seulement.",
  "sonic-3": "Génération précédente.",
  "sonic-latest": "Suit toujours la version stable la plus récente.",
};
const DELIVERY = [
  { value: "STABLE", label: "Régulier", text: "Intonation très régulière et prévisible : clarté maximale. (STABLE)" },
  { value: "BALANCED", label: "Équilibré", text: "Compromis entre expressivité et stabilité. (BALANCED)" },
  { value: "CREATIVE", label: "Libre", text: "Intonation plus variée, appuyée et imprévisible. (CREATIVE)" },
];
const models = (list: ReadonlyArray<{ id: string; label: string; description: string }>) =>
  list.map(({ id, label, description }) => ({ value: id, label, text: MODEL_TEXTS[id] ?? description }));
/** Kept with the settings of ElevenLabs, without a field in either admin. */
const ELEVENLABS_KEPT = { outputFormat: "Format du son", languageCode: "Langue envoyée", applyTextNormalization: "Lecture des nombres", seed: "Graine" } as const;
const INWORLD_KEPT = { voiceId: "Voix de secours" } as const;

/** « Voix » of the new admin. Same logic as the current panel; the five drafts stay when another service is shown. */
export default function VoicePage() {
  const { confirm, dialog } = useConfirm();
  const confirmLeave = useConfirmLeave();
  const elevenlabs = useServiceForm(ELEVENLABS_VOICE);
  const inworld = useServiceForm(INWORLD_VOICE);
  const fish = useServiceForm(FISH_VOICE);
  const gradium = useGradiumForm(GRADIUM_VOICE, EVERY_CHARACTER);
  const cartesia = useServiceForm(CARTESIA_VOICE);
  const characters = useGradiumCharacters({ keys: EVERY_CHARACTER });
  const { heard, reread } = useVoicesHeard();
  const [service, setService] = useState<TTSProviderId>("elevenlabs");

  const services = { elevenlabs, gradium, fish, inworld, cartesia };
  const drafts = SERVICES.map((id) => services[id].draft);
  const [loadElevenlabs, loadGradium, loadFish, loadInworld, loadCartesia] = drafts.map((draft) => draft.reload);
  const { reload: loadCharacters } = characters;
  const readAll = useCallback(
    () => Promise.all([loadElevenlabs, loadGradium, loadFish, loadInworld, loadCartesia].map((load) => load())),
    [loadElevenlabs, loadGradium, loadFish, loadInworld, loadCartesia],
  );
  useEffect(() => { void readAll(); }, [readAll]);
  useHoldPage(drafts.some((draft) => draft.reading));
  useNames(elevenlabs.form, "ElevenLabs", ELEVENLABS_KEPT);
  useNames(inworld.form, "Inworld", INWORLD_KEPT);

  const forms = Object.fromEntries(SERVICES.map((id) => [id, services[id].form]));
  const { draft } = services[service];
  return (
    <div className="adm2-stack" data-testid="voice-page">
      {dialog}
      <ChangesInBar form={joinServiceForms(forms)} />
      <div className="adm2-line">
        <p className="adm2-help">Ici : le rendu de chaque service de voix.</p>
        <button type="button" className="adm2-button" onClick={() => confirmLeave(() => { void readAll(); void loadCharacters(); reread(); })}>Actualiser</button>
      </div>
      <VoicesHeard heard={heard} />
      <div className="adm2-line">
        <Segments<TTSProviderId> label="Service de voix" value={service} onChange={setService}
          options={SERVICES.map((id) => ({ value: id, label: services[id].draft.dirty ? `${ENGINE_LABELS[id]} (modifié)` : ENGINE_LABELS[id] }))} />
      </div>
      <Unread name={ENGINE_LABELS[service]} draft={draft} />
      {draft.ready ? (
        <>
          <ServiceState service={service} heard={heard} elevenlabs={elevenlabs.draft.settings} cartesia={cartesia.draft.settings} />
          {service === "elevenlabs" ? <ElevenLabs {...elevenlabs} confirm={confirm} /> : null}
          {service === "gradium" ? <Gradium {...gradium} characters={characters} /> : null}
          {service === "fish" ? <Fish {...fish} confirm={confirm} /> : null}
          {service === "inworld" ? <Inworld {...inworld} confirm={confirm} /> : null}
          {service === "cartesia" ? <Cartesia {...cartesia} confirm={confirm} /> : null}
        </>
      ) : null}
      <Fold title="Comparer ce que chaque service sait jouer" note={`${SERVICES.length} services`}>
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Service</th><th scope="col">Émotion entendue</th><th scope="col">Comment</th></tr></thead>
            <tbody>
              {SERVICES.map((id) => (
                <tr key={id}><th scope="row">{ENGINE_LABELS[id]}</th><td>{PROVIDER_ACTING_SUPPORT[id].labelFr}</td><td>{PROVIDER_ACTING_SUPPORT[id].detailFr}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Fold>
    </div>
  );
}

interface Heard { character: SettingCharacter; voices: EffectiveVoice[] | null }

/** Voices of each character on each device; `null` for a character that could not be read, nothing at all until all answered. */
function useVoicesHeard(): { heard: Heard[] | null; reread: () => void } {
  const { profiles, ready, reread } = useVoiceProfiles({ fresh: true, everyone: true });
  if (!ready) return { heard: null, reread };
  const heard = SETTING_CHARACTERS.map((character) => {
    const profile = profiles[character];
    return { character, voices: profile ? DEVICE_CLASSES.map((device) => describeCurrentEffectiveVoice(device, character, profile)) : null };
  });
  return { heard, reread };
}

function VoicesHeard({ heard }: { heard: Heard[] | null }) {
  const said = (voice: EffectiveVoice) => (voice.speaker === "ava"
    ? [ENGINE_LABELS[voice.engine as TTSProviderId] ?? voice.engine, voice.model].filter(Boolean).join(" · ") : `voix propre à l’avatar vidéo${voice.avatarProvider ? ` ${AVATAR_LABELS[voice.avatarProvider]}` : ""}`);
  return (
    <SettingCard title="Voix entendue en ce moment" help="Selon les réglages enregistrés de l’appareil et du personnage, sans choix particulier d’une langue.">
      <ul className="adm2-lines">
        {(heard ?? SETTING_CHARACTERS.map((character): Heard => ({ character, voices: null }))).map(({ character, voices }) => {
          const groups = new Map<string, string[]>();
          for (const voice of voices ?? []) groups.set(said(voice), [...(groups.get(said(voice)) ?? []), DEVICE_CLASS_LABELS[voice.device]]);
          return (
            <li key={character}>
              <b><CharacterName id={character} /></b>{" : "}{heard === null ? "…" : voices === null ? "voix non lue, le service joué n’est pas connu."
                : plannedVoice(character, voices, [...groups].map(([text, devices]) => (groups.size > 1 ? `${text} (${devices.join(", ")})` : `${text}, sur tous les appareils`)).join(" ; "))}
            </li>
          );
        })}
      </ul>
      <div className="adm2-actions">
        <Link className="adm2-button adm2-button-main" to={adminV2TabPath("speech-workshop")}>Écouter et comparer les voix</Link>
        <Link className="adm2-button" to={adminV2TabPath("devices")}>Service joué par appareil</Link>
        <Link className="adm2-button" to={adminV2TabPath("character-ids")}>Voix de chaque personnage</Link>
        <Link className="adm2-button" to={adminV2TabPath("locales")}>Service par langue</Link>
      </div>
    </SettingCard>
  );
}

function ServiceState({ service, heard, elevenlabs, cartesia }: { service: TTSProviderId; heard: Heard[] | null; elevenlabs: TTSSettings; cartesia: CartesiaSettings }) {
  const playing = (heard ?? []).filter(({ character }) => !closedInGame(character));
  const users = playing.filter(({ voices }) => voices?.some((voice) => voice.speaker === "ava" && voice.engine === service)).map(({ character }) => displayNameForCharacter(character));
  const unknown = playing.some(({ voices }) => voices === null);
  const acting = PROVIDER_ACTING_SUPPORT[service];
  const detail = service === "elevenlabs" && supportsElevenLabsAudioTags(elevenlabs.modelId) ? `Balises [angry] actives (modèle ${elevenlabs.modelId}) + sliders.`
    : service === "cartesia" && cartesia.language.toLowerCase().startsWith("en") ? "Langue = en : speed, volume et émotion nommée sont envoyés." : acting.detailFr;
  return (
    <p className="adm2-with-tip">
      <span className={`adm2-tag${users.length > 0 ? " adm2-tag-ok" : ""}`}>
        {heard === null ? "…" : users.length > 0 ? `Voix de ${users.join(" et ")}` : unknown ? "Utilisation non lue" : "Pas utilisé en ce moment"}
      </span>
      <span>Joue l’émotion du personnage :</span>
      <span className={`adm2-tag ${acting.usability === "audible" ? "adm2-tag-ok" : "adm2-tag-watch"}`}>{acting.labelFr}</span>
      <HelpTip subject="Émotion du personnage">{detail}</HelpTip>
    </p>
  );
}

interface ServiceProps<T extends object> { draft: ServiceDraft<T>; form: SettingForm }

function Footer<T extends object>({ draft, form, confirm }: ServiceProps<T> & { confirm: Confirm }) {
  return (
    <div className="adm2-actions">
      <DefaultsButton<T> rules={draft} form={form} confirm={confirm} disabled={draft.reading} />
      <span className="adm2-tag adm2-tag-watch">Effet immédiat</span>
    </div>
  );
}

function Rendering({ title, children }: { title: string; children: ReactNode }) {
  return <section className="adm2-card" aria-label={title}><div className="adm2-card-head"><h3>{title}</h3></div>{children}</section>;
}

function ElevenLabs({ draft, form, confirm }: ServiceProps<TTSSettings> & { confirm: Confirm }) {
  const { settings } = draft;
  const at = { form, within: "ElevenLabs" };
  function apply(key: string) {
    draft.update(TTS_PRESETS[key].settings);
    toast.success(`« ${TTS_PRESETS[key].label} » appliqué, à enregistrer`);
  }
  return (
    <>
      <div className="adm2-cards">
        <section className="adm2-card" aria-label="Modèle de voix">
          <Picks {...at} id="voix-voice-elevenlabs-modele" path={["modelId"]} options={models(ELEVENLABS_MODELS)} />
        </section>
        <SettingCard title="Réglages tout prêts" help="Chacun change plusieurs réglages d’un coup, parfois le modèle. Rien n’est enregistré avant « Enregistrer ».">
          <div className="adm2-steps">
            {Object.entries(TTS_PRESETS).map(([key, preset]) => (
              <button key={key} type="button" className="adm2-block adm2-pick adm2-voice-pick" onClick={() => apply(key)}
                aria-pressed={Object.entries(preset.settings).every(([name, value]) => settings[name as keyof TTSSettings] === value)}>
                <b>{preset.label}</b><small>{preset.description}</small>
              </button>
            ))}
          </div>
        </SettingCard>
      </div>
      <Fold title="Réglages fins" count={5} changed={form.count(["speed"], ["stability"], ["similarityBoost"], ["style"], ["useSpeakerBoost"])}>
        <div className="adm2-cards">
          <Rendering title="Rythme"><SettingField {...at} id="voix-voice-elevenlabs-vitesse" path={["speed"]} /></Rendering>
          <Rendering title="Timbre et expression">
            <SettingField {...at} id="voix-voice-elevenlabs-stabilite" path={["stability"]} />
            <SettingField {...at} id="voix-voice-elevenlabs-similarite" path={["similarityBoost"]} />
            <SettingField {...at} id="voix-voice-elevenlabs-style" path={["style"]} />
            <SettingField {...at} id="voix-voice-elevenlabs-presence" path={["useSpeakerBoost"]} />
          </Rendering>
        </div>
      </Fold>
      <Fold title="Réglages experts" count={1} changed={form.count(["optimizeStreamingLatency"], ...Object.keys(ELEVENLABS_KEPT).map((name) => [name]))}>
        <div className="adm2-cards">
          <Rendering title="Attente">
            <SettingField {...at} id="voix-voice-elevenlabs-latence" path={["optimizeStreamingLatency"]}
              blocked={elevenLabsCapabilities(settings.modelId).streamingLatency ? undefined : "Latence de streaming : non applicable à ce modèle (v3 / v4)."} />
          </Rendering>
          <Rendering title="Enregistré, sans commande ici">
            <ul className="adm2-lines">
              {Object.entries(ELEVENLABS_KEPT).map(([name, label]) => <li key={name}>{label} : <span className="adm2-mono">{name === "seed" ? String(settings.seed ?? "vide") : showValue(settings[name as keyof TTSSettings])}</span></li>)}
            </ul>
            <p className="adm2-help">Seuls les réglages tout prêts et les valeurs par défaut les changent.</p>
          </Rendering>
        </div>
      </Fold>
      <Footer draft={draft} form={form} confirm={confirm} />
    </>
  );
}

function Inworld({ draft, form, confirm }: ServiceProps<InworldSettings> & { confirm: Confirm }) {
  const at = { form, within: "Inworld" };
  const latest = draft.settings.modelId === "inworld-tts-2";
  const ignored = (read: boolean) => (read ? undefined : <strong>Le modèle choisi ne le lit pas.</strong>);
  return (
    <>
      <section className="adm2-card" aria-label="Modèle de voix">
        <Picks {...at} id="voix-voice-inworld-modele" path={["modelId"]} options={models(INWORLD_MODELS)} />
      </section>
      <Fold title="Réglages fins" count={2} changed={form.count(["speakingRate"], ["deliveryMode"])}>
        <div className="adm2-cards">
          <Rendering title="Rythme"><SettingField {...at} id="voix-voice-inworld-vitesse" path={["speakingRate"]} /></Rendering>
          <Rendering title="Expression">
            <Picks {...at} id="voix-voice-inworld-mode-jeu" path={["deliveryMode"]} options={DELIVERY} />
            <p className="adm2-help">Lu par le modèle TTS 2 seulement.{latest ? "" : " Le modèle choisi ne le lit pas."}</p>
          </Rendering>
        </div>
      </Fold>
      <Fold title="Réglages experts" count={2} changed={form.count(["language"], ["temperature"])}>
        <section className="adm2-card" aria-label="Réglages experts d’Inworld">
          <TypedField {...at} id="voix-voice-inworld-langue" path={["language"]} placeholder="AUTO, fr-FR, en-US" clean={(text) => text.trim() || "AUTO"} />
          <SettingField {...at} id="voix-voice-inworld-variabilite" path={["temperature"]} more={ignored(!latest)} />
        </section>
      </Fold>
      <Footer draft={draft} form={form} confirm={confirm} />
    </>
  );
}

function Fish({ draft, form, confirm }: ServiceProps<FishSettings> & { confirm: Confirm }) {
  const at = { form, within: "Fish Audio" };
  return (
    <>
      <Fold title="Réglages fins" count={6} open changed={form.count(["speed"], ["temperature"], ["topP"], ["volume"], ["emotionTags"], ["defaultEmotion"])}>
        <div className="adm2-cards">
          <Rendering title="Rythme"><SettingField {...at} id="voix-voice-fish-vitesse" path={["speed"]} /></Rendering>
          <Rendering title="Timbre et expression">
            <SettingField {...at} id="voix-voice-fish-variabilite" path={["temperature"]} />
            <SettingField {...at} id="voix-voice-fish-diversite" path={["topP"]} />
            <SettingField {...at} id="voix-voice-fish-volume" path={["volume"]} />
          </Rendering>
          <Rendering title="Émotion">
            <SettingField {...at} id="voix-voice-fish-emotions-auto" path={["emotionTags"]} />
            <SettingField {...at} id="voix-voice-fish-emotion-defaut" path={["defaultEmotion"]} placeholder="(calm). Vide : aucune" />
          </Rendering>
        </div>
      </Fold>
      <Fold title="Réglages experts" count={7} changed={form.count(["referenceId"], ["model"], ["latency"], ["format"], ["mp3Bitrate"], ["normalize"], ["chunkLength"])}>
        <section className="adm2-card" aria-label="Réglages experts de Fish Audio">
          <TypedField {...at} id="voix-voice-fish-voix" path={["referenceId"]} placeholder="Vide : voix de base de Fish" clean={(text) => text.trim()} />
          <SettingField {...at} id="voix-voice-fish-modele" path={["model"]}
            options={[{ value: "s1", label: "S1 (émotions)" }, { value: "speech-1.6", label: "speech-1.6" }, { value: "speech-1.5", label: "speech-1.5" }]} />
          <SettingField {...at} id="voix-voice-fish-latence" path={["latency"]}
            options={[{ value: "balanced", label: "Équilibrée (plus rapide)" }, { value: "normal", label: "Normale (meilleure qualité)" }]} />
          <SettingField {...at} id="voix-voice-fish-format" path={["format"]}
            options={[{ value: "mp3", label: "MP3" }, { value: "wav", label: "WAV" }, { value: "opus", label: "Opus" }, { value: "pcm", label: "PCM" }]} />
          <SettingField {...at} id="voix-voice-fish-debit-mp3" path={["mp3Bitrate"]} blocked={draft.settings.format === "mp3" ? undefined : "Seulement avec le format MP3."}
            options={[64, 128, 192].map((rate) => ({ value: rate, label: `${rate} kbps` }))} />
          <SettingField {...at} id="voix-voice-fish-normaliser" path={["normalize"]} />
          <SettingField {...at} id="voix-voice-fish-longueur-segment" path={["chunkLength"]} />
        </section>
      </Fold>
      <Footer draft={draft} form={form} confirm={confirm} />
    </>
  );
}

const TUNINGS = [
  { id: "voix-voice-gradium-rythme", name: "paddingBonus" },
  { id: "voix-voice-gradium-variabilite", name: "temp" },
  { id: "voix-voice-gradium-fidelite", name: "cfgCoef" },
] as const;
const TEXT_RULES = [
  { id: "voix-voice-gradium-regles-lecture", name: "rewriteRules", placeholder: DEFAULT_LOCALE },
  { id: "voix-voice-gradium-prononciations", name: "pronunciationId", placeholder: "(facultatif)" },
] as const;

function Gradium({ draft, form, characters: { characters, error } }: ServiceProps<GradiumSettings> & { characters: ReturnType<typeof useGradiumCharacters> }) {
  const path = (character: GradiumCharacterOption, name: string) => ["byCharacter", character.character_key, name];
  const count = (...names: string[]) => form.count(...characters.flatMap((character) => names.map((name) => path(character, name))));
  const at = { form, within: "Gradium" };
  function reset({ character_key: key, display_name: name }: GradiumCharacterOption) {
    form.set(["byCharacter", key], { ...GRADIUM_VOICE_TUNING_DEFAULTS });
    toast.success(`Gradium ${name} : valeurs par défaut remises, à enregistrer`);
  }
  return (
    <>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">Service et voix de chaque personnage non lus ({error}). Les réglages ci-dessous restent justes.</p> : null}
      <Fold title="Réglages fins de chaque personnage" count={3} open changed={count("paddingBonus", "temp", "cfgCoef")}>
        <div className="adm2-cards">
          {characters.map((character) => (
            <section key={character.character_key} className="adm2-card" aria-label={`Gradium, ${character.display_name}`}>
              <div className="adm2-card-head">
                <h3>{character.display_name}</h3>
                <button type="button" className="adm2-button adm2-button-quiet adm2-push" aria-label={`Valeurs par défaut, ${character.display_name}`}
                  title="Remet les réglages de ce personnage aux valeurs par défaut. Rien n’est enregistré avant « Enregistrer »." onClick={() => reset(character)}>
                  Valeurs par défaut
                </button>
              </div>
              {error ? null : (
                <p className="adm2-help">
                  {character.tts_provider ? ENGINE_LABELS[character.tts_provider as TTSProviderId] ?? character.tts_provider : "Service non renseigné"} · {character.tts_voice_id ? <span className="adm2-mono">{character.tts_voice_id}</span> : "identifiant de voix manquant"}
                </p>
              )}
              {TUNINGS.map(({ id, name }) => <SettingField key={name} {...at} id={id} path={path(character, name)} of={character.display_name} />)}
            </section>
          ))}
        </div>
      </Fold>
      <Fold title="Réglages experts" count={5} changed={count("rewriteRules", "pronunciationId") + form.count(["outputFormat"], ["streamingFormat"], ["streamingEnabled"])}>
        <div className="adm2-cards">
          <Rendering title="Texte lu, par personnage">
            <div className="adm2-table-scroll">
              <table className="adm2-table adm2-voice-texts">
                <thead>
                  <tr>
                    <th scope="col">Personnage</th>
                    {TEXT_RULES.map(({ id }) => (
                      <th key={id} scope="col"><span className="adm2-with-tip">{settingFact(id).label}<HelpTip subject={settingFact(id).label}>{settingFact(id).help}</HelpTip></span></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {characters.map((character) => (
                    <tr key={character.character_key}>
                      <th scope="row">{character.display_name}</th>
                      {TEXT_RULES.map(({ id, name, placeholder }) => (
                        <td key={id}><SettingField bare {...at} id={id} path={path(character, name)} of={character.display_name} placeholder={placeholder} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Rendering>
          <Rendering title="Son, pour tous les personnages">
            <SettingField {...at} id="voix-voice-gradium-format" path={["outputFormat"]} options={GRADIUM_OUTPUT_FORMATS.map((format) => ({ value: format, label: format }))} />
            <SettingField {...at} id="voix-voice-gradium-direct" path={["streamingEnabled"]} />
            <SettingField {...at} id="voix-voice-gradium-format-direct" path={["streamingFormat"]} blocked={draft.settings.streamingEnabled ? undefined : "Seulement avec « Voix envoyée en direct »."}
              options={[{ value: "pcm_24000", label: "pcm_24000 (léger, recommandé)" }, { value: "pcm_48000", label: "pcm_48000 (natif Gradium)" }]} />
          </Rendering>
        </div>
      </Fold>
    </>
  );
}

function Cartesia({ draft, form, confirm }: ServiceProps<CartesiaSettings> & { confirm: Confirm }) {
  const at = { form, within: "Cartesia" };
  return (
    <>
      <section className="adm2-card" aria-label="Modèle de voix">
        <Picks {...at} id="voix-voice-cartesia-modele" path={["modelId"]} options={models(CARTESIA_MODELS)} />
      </section>
      <Fold title="Réglages experts" count={2} changed={form.count(["voiceId"], ["language"])}>
        <section className="adm2-card" aria-label="Réglages experts de Cartesia">
          <TypedField {...at} id="voix-voice-cartesia-voix" path={["voiceId"]} clean={(text) => text.trim()} />
          <TypedField {...at} id="voix-voice-cartesia-langue" path={["language"]} placeholder={DEFAULT_LOCALE} clean={(text) => text.trim().toLowerCase() || DEFAULT_LOCALE} />
        </section>
      </Fold>
      <Footer draft={draft} form={form} confirm={confirm} />
    </>
  );
}
