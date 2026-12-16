import { useState, useEffect, type ReactNode } from "react";
import { adminTabPath } from '@/services/adminNavigation';
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { writeEnvironmentStorage } from "@/services/environmentContext";
import { RotateCcw, CheckCircle2 } from "lucide-react";
import type { TTSProviderId } from "@/services/tts/types";
import {
  getInworldSettings,
  loadInworldSettingsFromDB,
  saveInworldSettingsToDB,
  resetInworldSettings,
  getFishSettings,
  loadFishSettingsFromDB,
  saveFishSettingsToDB,
  resetFishSettings,
  getGradiumSettings,
  loadGradiumSettingsFromDB,
  saveGradiumSettingsToDB,
  getGradiumVoiceTuning,
  patchGradiumCharacterTuning,
  GRADIUM_VOICE_TUNING_DEFAULTS,
  INWORLD_MODELS,
  GRADIUM_OUTPUT_FORMATS,
  getCartesiaSettings,
  loadCartesiaSettingsFromDB,
  saveCartesiaSettingsToDB,
  resetCartesiaSettings,
  CARTESIA_MODELS,

  type InworldSettings,
  type FishSettings,
  type GradiumSettings,
  type GradiumVoiceTuning,
  type CartesiaSettings,
} from "@/services/tts/providerSettings";
import {
  getTTSSettings,
  saveTTSSettingsToDB,
  loadTTSSettingsFromDB,
  resetTTSSettings,
  ELEVENLABS_MODELS,
  TTS_PRESETS,
  type TTSSettings,
} from "@/services/settingsService";
import { listCharacterRuntimeProfiles } from "@/services/experienceOrchestration";
import { PROVIDER_ACTING_SUPPORT } from "@/services/tts/performanceIntent";
import { elevenLabsCapabilities, normalizeElevenLabsModelId, supportsElevenLabsAudioTags } from "../../supabase/functions/_shared/elevenLabsModels";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { AdminSection } from "@/components/admin/layout/AdminSection";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { SliderRow } from "@/components/admin/layout/SliderRow";
import { SettingsFold } from "@/components/admin/SettingsFold";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { DEFAULT_LOCALE } from "@/services/locale";
const GRADIUM_CHARACTER_ORDER = ["max", "emma"];

/** The one help line of a provider: how much of an acting intent is audible. */
function ActingNote({
  providerId,
  detail,
}: {
  providerId: TTSProviderId;
  detail?: string;
}) {
  const support = PROVIDER_ACTING_SUPPORT[providerId];
  const tone =
    support.usability === "audible"
      ? "text-emerald-400/90"
      : support.usability === "weak"
        ? "text-amber-400/90"
        : "text-muted-foreground";
  return (
    <p className={`text-xs ${tone}`}>
      Intention : {support.labelFr} <InfoHint text={detail ?? support.detailFr} />
    </p>
  );
}

/** One group of settings sharing the same audible effect. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <h4 className="border-b pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>
      {children}
    </div>
  );
}

/** Restoring defaults is kept apart, at the bottom of its provider. */
function Defaults({ onClick, hint }: { onClick: () => void; hint: string }) {
  return (
    <div className="flex justify-end">
      <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={onClick} title={hint}>
        <RotateCcw className="mr-1 h-3 w-3" />Valeurs par défaut
      </Button>
    </div>
  );
}

type GradiumCharacterOption = {
  character_key: string;
  display_name: string;
  tts_voice_id: string | null;
  tts_provider: string | null;
};

const FALLBACK_GRADIUM_CHARACTERS: GradiumCharacterOption[] = [
  { character_key: "max", display_name: "Max", tts_voice_id: null, tts_provider: null },
  { character_key: "emma", display_name: "Emma", tts_voice_id: null, tts_provider: null },
];

export default function TTSConfigTab() {

  // ElevenLabs settings
  const [elSettings, setElSettings] = useState<TTSSettings>(getTTSSettings());
  const [elSaved, setElSaved] = useState<TTSSettings>(getTTSSettings());
  const [savingEl, setSavingEl] = useState(false);

  // Inworld settings
  const [iwSettings, setIwSettings] = useState<InworldSettings>(getInworldSettings());
  const [iwSaved, setIwSaved] = useState<InworldSettings>(getInworldSettings());
  const [savingIw, setSavingIw] = useState(false);

  // Fish Audio settings
  const [fishSettings, setFishSettings] = useState<FishSettings>(getFishSettings());
  const [fishSaved, setFishSaved] = useState<FishSettings>(getFishSettings());
  const [savingFish, setSavingFish] = useState(false);

  // Gradium settings
  const [grSettings, setGrSettings] = useState<GradiumSettings>(getGradiumSettings());
  const [grSaved, setGrSaved] = useState<GradiumSettings>(getGradiumSettings());
  const [savingGr, setSavingGr] = useState(false);
  const [grCharacters, setGrCharacters] = useState<GradiumCharacterOption[]>(FALLBACK_GRADIUM_CHARACTERS);
  const [grCharacterKey, setGrCharacterKey] = useState("max");

  // Cartesia settings
  const [caSettings, setCaSettings] = useState<CartesiaSettings>(getCartesiaSettings());
  const [caSaved, setCaSaved] = useState<CartesiaSettings>(getCartesiaSettings());
  const [savingCa, setSavingCa] = useState(false);

  useEffect(() => {
    loadTTSSettingsFromDB().then((s) => { setElSettings(s); setElSaved(s); });
    loadInworldSettingsFromDB().then((s) => { setIwSettings(s); setIwSaved(s); });
    loadFishSettingsFromDB().then((s) => { setFishSettings(s); setFishSaved(s); });
    loadGradiumSettingsFromDB().then((s) => { setGrSettings(s); setGrSaved(s); });
    loadCartesiaSettingsFromDB().then((s) => { setCaSettings(s); setCaSaved(s); });
    listCharacterRuntimeProfiles()
      .then((profiles) => {
        const options = profiles
          .filter((profile) => GRADIUM_CHARACTER_ORDER.includes(profile.character_key))
          .sort((a, b) => GRADIUM_CHARACTER_ORDER.indexOf(a.character_key) - GRADIUM_CHARACTER_ORDER.indexOf(b.character_key))
          .map((profile) => ({
            character_key: profile.character_key,
            display_name: profile.display_name,
            tts_voice_id: profile.tts_voice_id,
            tts_provider: profile.tts_provider,
          }));
        if (options.length > 0) setGrCharacters(options);
      })
      .catch(() => { /* keep Max / Emma fallback */ });
  }, []);

  const elHasChanges = JSON.stringify(elSettings) !== JSON.stringify(elSaved);
  const iwHasChanges = JSON.stringify(iwSettings) !== JSON.stringify(iwSaved);
  const fishHasChanges = JSON.stringify(fishSettings) !== JSON.stringify(fishSaved);
  const grHasChanges = JSON.stringify(grSettings) !== JSON.stringify(grSaved);
  const caHasChanges = JSON.stringify(caSettings) !== JSON.stringify(caSaved);

  // ElevenLabs helpers
  function updateEl(patch: Partial<TTSSettings>) {
    const current = { ...elSettings, ...patch };
    writeEnvironmentStorage("ava_tts_settings", JSON.stringify(current));
    setElSettings(current);
  }
  function applyElPreset(key: string) {
    const preset = TTS_PRESETS[key];
    if (!preset) return;
    const updated = { ...elSettings, ...preset.settings };
    writeEnvironmentStorage("ava_tts_settings", JSON.stringify(updated));
    setElSettings(updated);
    toast.success(`Preset "${preset.label}" appliqué — à enregistrer`);
  }
  async function saveEl() {
    setSavingEl(true);
    try {
      await saveTTSSettingsToDB(elSettings);
      setElSaved(elSettings);
      toast.success("ElevenLabs enregistré ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSavingEl(false);
    }
  }
  function resetEl() {
    const d = resetTTSSettings();
    setElSettings(d); setElSaved(d);
    toast.success("ElevenLabs réinitialisé");
  }

  // Inworld helpers
  function updateIw(patch: Partial<InworldSettings>) {
    const current = { ...iwSettings, ...patch };
    writeEnvironmentStorage("ava_tts_settings_inworld", JSON.stringify(current));
    setIwSettings(current);
  }
  async function saveIw() {
    setSavingIw(true);
    try {
      await saveInworldSettingsToDB(iwSettings);
      setIwSaved(iwSettings);
      toast.success("Inworld enregistré ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSavingIw(false);
    }
  }
  function resetIw() {
    const d = resetInworldSettings();
    setIwSettings(d); setIwSaved(d);
    toast.success("Inworld réinitialisé");
  }

  // Fish Audio helpers
  function updateFish(patch: Partial<FishSettings>) {
    const current = { ...fishSettings, ...patch };
    writeEnvironmentStorage("ava_tts_settings_fish", JSON.stringify(current));
    setFishSettings(current);
  }
  async function saveFish() {
    setSavingFish(true);
    try {
      await saveFishSettingsToDB(fishSettings);
      setFishSaved(fishSettings);
      toast.success("Fish Audio enregistré ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSavingFish(false);
    }
  }
  function resetFish() {
    const d = resetFishSettings();
    setFishSettings(d); setFishSaved(d);
    toast.success("Fish Audio réinitialisé");
  }

  // Gradium helpers
  const grCharacter = grCharacters.find((option) => option.character_key === grCharacterKey) ?? grCharacters[0];
  const grTuning = getGradiumVoiceTuning(grSettings, grCharacter?.character_key);

  function updateGr(patch: Partial<GradiumSettings>) {
    const current = { ...grSettings, ...patch };
    writeEnvironmentStorage("ava_tts_settings_gradium", JSON.stringify(current));
    setGrSettings(current);
  }
  function updateGrTuning(patch: Partial<GradiumVoiceTuning>) {
    if (!grCharacter) return;
    const current = patchGradiumCharacterTuning(grSettings, grCharacter.character_key, patch);
    writeEnvironmentStorage("ava_tts_settings_gradium", JSON.stringify(current));
    setGrSettings(current);
  }
  async function saveGr() {
    setSavingGr(true);
    try {
      await saveGradiumSettingsToDB(grSettings);
      setGrSaved(grSettings);
      toast.success("Gradium enregistré ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSavingGr(false);
    }
  }
  function resetGr() {
    if (!grCharacter) return;
    const current = patchGradiumCharacterTuning(grSettings, grCharacter.character_key, GRADIUM_VOICE_TUNING_DEFAULTS);
    writeEnvironmentStorage("ava_tts_settings_gradium", JSON.stringify(current));
    setGrSettings(current);
    toast.success(`Gradium ${grCharacter.display_name} réinitialisé`);
  }

  function updateCa(patch: Partial<CartesiaSettings>) {
    const current = { ...caSettings, ...patch };
    writeEnvironmentStorage("ava_tts_settings_cartesia", JSON.stringify(current));
    setCaSettings(current);
  }
  async function saveCa() {
    setSavingCa(true);
    try {
      await saveCartesiaSettingsToDB(caSettings);
      setCaSaved(caSettings);
      toast.success("Cartesia enregistré ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSavingCa(false);
    }
  }
  function resetCa() {
    const d = resetCartesiaSettings();
    setCaSettings(d);
    setCaSaved(d);
    toast.success("Cartesia réinitialisé");
  }

  useUnsavedChanges({
    dirty: elHasChanges, label: "Voix ElevenLabs", saving: savingEl, save: saveEl,
    discard: () => writeEnvironmentStorage("ava_tts_settings", JSON.stringify(elSaved)),
  });
  useUnsavedChanges({
    dirty: iwHasChanges, label: "Voix Inworld", saving: savingIw, save: saveIw,
    discard: () => writeEnvironmentStorage("ava_tts_settings_inworld", JSON.stringify(iwSaved)),
  });
  useUnsavedChanges({
    dirty: fishHasChanges, label: "Voix Fish Audio", saving: savingFish, save: saveFish,
    discard: () => writeEnvironmentStorage("ava_tts_settings_fish", JSON.stringify(fishSaved)),
  });
  useUnsavedChanges({
    dirty: grHasChanges, label: "Voix Gradium", saving: savingGr, save: saveGr,
    discard: () => writeEnvironmentStorage("ava_tts_settings_gradium", JSON.stringify(grSaved)),
  });
  useUnsavedChanges({
    dirty: caHasChanges, label: "Voix Cartesia", saving: savingCa, save: saveCa,
    discard: () => writeEnvironmentStorage("ava_tts_settings_cartesia", JSON.stringify(caSaved)),
  });

  return (
    <div className="space-y-4">
      <AdminPanelHeader
        title="🔊 Voix"
        description="Les voix des personnages et les réglages de chaque fournisseur."
        actions={<a className="text-sm underline" href={adminTabPath("speech-workshop")}>Ouvrir l’atelier de test texte vers voix</a>}
      />

      {/* Engine choice per device and character: Diffusion › Appareils (per-device settings plan, decision 3). */}
      <p className="text-sm text-muted-foreground" data-testid="tts-devices-link">
        Le moteur joué sur chaque appareil se règle dans <a className="underline" href={adminTabPath("devices")}>Diffusion › Appareils</a>.{" "}
        <InfoHint text="Moteur de chaque personnage par appareil, moteur de repli et ligne « Joué : … ». Ici : les réglages fins de chaque moteur." />
      </p>

      <p className="rounded-md border bg-muted/30 p-3 text-sm" data-testid="voice-ids-moved">
        Les Voice ID de chaque personnage se saisissent une seule fois, pour tous les environnements, dans{" "}
        <a className="underline" href={adminTabPath("character-ids")}>Personnages → Identifiants</a>.
      </p>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <AdminSection title="🎙️ ElevenLabs" testId="tts-elevenlabs">
          <ActingNote
            providerId="elevenlabs"
            detail={
              supportsElevenLabsAudioTags(elSettings.modelId)
                ? `Balises [angry] actives (modèle ${elSettings.modelId}) + sliders.`
                : PROVIDER_ACTING_SUPPORT.elevenlabs.detailFr
            }
          />
          <div>
              <p className="text-xs font-medium mb-2">⚡ Presets rapides</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(TTS_PRESETS).map(([key, preset]) => (
                  <button key={key} onClick={() => applyElPreset(key)}
                    className="text-left p-2 border rounded hover:bg-accent/50 text-xs">
                    <span className="font-medium">{preset.label}</span>
                    <p className="text-muted-foreground mt-0.5">{preset.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium mb-2">Modèle</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ELEVENLABS_MODELS.map((m) => (
                  <button key={m.id} onClick={() => updateEl({ modelId: m.id })}
                    className={`text-left p-2 border rounded text-xs ${
                      elSettings.modelId === m.id ? "bg-primary/10 border-primary" : "hover:bg-accent/50"
                    }`}>
                    <span className="font-medium">{m.label}</span>
                    <p className="text-muted-foreground mt-0.5">{m.description}</p>
                  </button>
                ))}
              </div>
            </div>
          <Group title="Rythme">
            <SliderRow label="Vitesse" value={elSettings.speed} min={0.7} max={1.2} step={0.02}
              onChange={(v) => updateEl({ speed: v })}
              hint="Vitesse de lecture globale. 1 = vitesse normale." minLabel="0.7 lent" maxLabel="1.2 rapide" />
          </Group>
          <Group title="Timbre et expression">
            <SliderRow label="Stabilité" value={elSettings.stability} min={0} max={1} step={0.05}
              onChange={(v) => updateEl({ stability: v })}
              hint="Contrôle la constance de la voix entre deux générations. À 0, la voix est plus expressive et variable ; à 1, elle devient très stable, presque monotone."
              minLabel="Expressif / variable" maxLabel="Stable / constant" />
            <SliderRow label="Similarity Boost" value={elSettings.similarityBoost} min={0} max={1} step={0.05}
              onChange={(v) => updateEl({ similarityBoost: v })}
              hint="Rapproche la voix générée du timbre du speaker original. À 0, la voix est plus neutre ; à 1, elle colle au maximum au clone."
              minLabel="Neutre" maxLabel="Proche du clone" />
            <SliderRow label="Style" value={elSettings.style} min={0} max={1} step={0.05}
              onChange={(v) => updateEl({ style: v })}
              hint="Accentue le style dramatique / théâtral de la lecture. À 0, le rendu est naturel et conversationnel ; à 1, il devient très stylisé."
              minLabel="Naturel" maxLabel="Théâtral" />
            <div className="flex min-h-10 items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-sm">
                Speaker Boost
                <InfoHint text="Renforce la projection et la présence globale de la voix, comme un léger boost de volume/clarté." />
              </span>
              <Switch aria-label="Speaker Boost" checked={elSettings.useSpeakerBoost} onCheckedChange={(v) => updateEl({ useSpeakerBoost: v })} />
            </div>
          </Group>
          <SettingsFold title="Réglages experts" summary="latence du streaming" testId="tts-elevenlabs-expert">
            {elevenLabsCapabilities(normalizeElevenLabsModelId(elSettings.modelId)).streamingLatency ? (
              <SliderRow label="Optimize streaming latency" value={elSettings.optimizeStreamingLatency} min={0} max={4} step={1}
                onChange={(v) => updateEl({ optimizeStreamingLatency: Math.round(v) })} format={(v) => v.toString()}
                hint="Compromis entre qualité et latence pour le streaming. 0 = qualité maximale ; 4 = latence minimale, utile pour le dialogue temps réel."
                minLabel="Qualité max" maxLabel="Latence min" />
            ) : (
              <p className="text-xs text-muted-foreground">Latence de streaming : non applicable à ce modèle (v3 / v4).</p>
            )}
          </SettingsFold>
          <Defaults onClick={resetEl} hint="Efface les réglages enregistrés de ce fournisseur dans cet environnement et revient aux valeurs par défaut, immédiatement." />
        </AdminSection>

        <AdminSection title="🎙️ Inworld TTS" testId="tts-inworld">
          <ActingNote providerId="inworld" />
          <div>
            <p className="text-xs font-medium mb-2">Modèle</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {INWORLD_MODELS.map((m) => (
                <button key={m.id} onClick={() => updateIw({ modelId: m.id as InworldSettings["modelId"] })}
                  className={`text-left p-2 border rounded text-xs ${
                    iwSettings.modelId === m.id ? "bg-primary/10 border-primary" : "hover:bg-accent/50"
                  }`}>
                  <span className="font-medium">{m.label}</span>
                  <p className="text-muted-foreground mt-0.5">{m.description}</p>
                </button>
              ))}
            </div>
          </div>
          <Group title="Rythme">
            <SliderRow label="Speaking rate" value={iwSettings.speakingRate} min={0.5} max={2} step={0.05}
              onChange={(v) => updateIw({ speakingRate: v })}
              hint="Vitesse de parole. 0.5 = deux fois plus lent ; 2 = deux fois plus rapide." minLabel="0.5 lent" maxLabel="2 rapide" />
          </Group>
          <Group title="Expression">
            <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
              <span className="flex items-center gap-1.5 text-sm">
                Delivery mode (tts-2)
                <InfoHint text="Contrôle la variabilité expressive de l'intonation : STABLE = très régulier, BALANCED = compromis, CREATIVE = plus emphatique et variable." />
              </span>
              <div className="min-w-[16rem] flex-1">
                <div className="flex gap-2">
                  {(["STABLE", "BALANCED", "CREATIVE"] as const).map((m) => {
                    const deliveryTooltip: Record<string, string> = {
                      STABLE: "Intonation très régulière et prévisible — clarté maximale.",
                      BALANCED: "Compromis entre expressivité et stabilité.",
                      CREATIVE: "Intonation plus variée, emphatique et imprévisible.",
                    };
                    return (
                      <button key={m} type="button" title={deliveryTooltip[m]} aria-pressed={iwSettings.deliveryMode === m} onClick={() => updateIw({ deliveryMode: m })}
                            className={`flex-1 px-2 py-1.5 border rounded text-xs ${
                              iwSettings.deliveryMode === m ? "bg-primary/10 border-primary" : "hover:bg-accent/50"
                            }`}>
                            {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Group>
          <SettingsFold title="Réglages experts" summary="langue, modèles tts-1" testId="tts-inworld-expert">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-muted-foreground">Variante de langue (BCP-47)</span>
              <input value={iwSettings.language}
                onChange={(e) => updateIw({ language: e.target.value.trim() || "AUTO" })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm" placeholder="AUTO, fr-FR, en-US..." />
              <span className="block text-xs text-muted-foreground/60">La langue est celle choisie par le joueur au départ : AUTO ou une autre langue ne la changent pas. tts-2 uniquement.</span>
            </label>
            <SliderRow label="Temperature (legacy tts-1 uniquement)" value={iwSettings.temperature} min={0} max={2} step={0.05}
              onChange={(v) => updateIw({ temperature: v })}
              hint="Variabilité de l'intonation (uniquement pour les modèles tts-1 legacy). À 0, le rendu est très déterministe ; à 2, très expressif et imprévisible."
              minLabel="Déterministe" maxLabel="Très expressif" />
          </SettingsFold>
          <Defaults onClick={resetIw} hint="Efface les réglages enregistrés de ce fournisseur dans cet environnement et revient aux valeurs par défaut, immédiatement." />
        </AdminSection>

        <AdminSection title="🎙️ Fish Audio" testId="tts-fish">
          <ActingNote providerId="fish" />
          <Group title="Rythme">
            <SliderRow label="Vitesse de base" value={fishSettings.speed} min={0.5} max={2} step={0.05}
              onChange={(v) => updateFish({ speed: v })}
              hint="Multipliée à chaque tour par l'intention de jeu (état de parole)." minLabel="0.5 lent" maxLabel="2 rapide" />
          </Group>
          <Group title="Timbre et expression">
            <SliderRow label="Température" value={fishSettings.temperature} min={0} max={1} step={0.05}
              onChange={(v) => updateFish({ temperature: v })}
              hint="Expressivité et variabilité. Bas = stable ; haut = plus vivant, moins prévisible." minLabel="Stable" maxLabel="Expressif" />
            <SliderRow label="Top-p" value={fishSettings.topP} min={0} max={1} step={0.05}
              onChange={(v) => updateFish({ topP: v })}
              hint="Diversité du rendu. Bas = plus conservateur." minLabel="Conservateur" maxLabel="Varié" />
            <SliderRow label="Volume (dB)" value={fishSettings.volume} min={-10} max={10} step={1}
              onChange={(v) => updateFish({ volume: v })}
              hint="Décalage de volume en décibels." minLabel="-10" maxLabel="+10" />
          </Group>
          <Group title="Émotion">
            <div className="space-y-3 pt-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={fishSettings.emotionTags}
                  onChange={(e) => updateFish({ emotionTags: e.target.checked })} />
                <span className="text-muted-foreground">Émotions automatiques depuis l'état du tour (ex. (sad), (whispering))</span>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Émotion par défaut (tour neutre)</span>
                <input value={fishSettings.defaultEmotion}
                  onChange={(e) => updateFish({ defaultEmotion: e.target.value })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm" placeholder="ex: (calm) — vide = aucune" />
                <span className="block text-xs text-muted-foreground/60">Ajoutée par l'app, jamais par le modèle de langage.</span>
              </label>
            </div>
          </Group>
          <SettingsFold title="Réglages experts" summary="voix de repli, modèle, format audio, segments" testId="tts-fish-expert">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">ID de voix (reference_id)</span>
                <input value={fishSettings.referenceId}
                  onChange={(e) => updateFish({ referenceId: e.target.value.trim() })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm" placeholder="ex: 7f92f8afb8ec43bf81429cc1c9199cb1" />
                <span className="block text-xs text-muted-foreground/60">Modèle de voix Fish Audio. La voix du personnage, si définie, est prioritaire.</span>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Modèle</span>
                <select value={fishSettings.model}
                  onChange={(e) => updateFish({ model: e.target.value as FishSettings["model"] })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                  <option value="s1">S1 (émotions)</option>
                  <option value="speech-1.6">speech-1.6</option>
                  <option value="speech-1.5">speech-1.5</option>
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Latence</span>
                <select value={fishSettings.latency}
                  onChange={(e) => updateFish({ latency: e.target.value as FishSettings["latency"] })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                  <option value="balanced">Équilibrée (plus rapide)</option>
                  <option value="normal">Normale (meilleure qualité)</option>
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Format audio</span>
                <select value={fishSettings.format}
                  onChange={(e) => updateFish({ format: e.target.value as FishSettings["format"] })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                  <option value="mp3">MP3</option>
                  <option value="wav">WAV</option>
                  <option value="opus">Opus</option>
                  <option value="pcm">PCM</option>
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Débit MP3</span>
                <select value={fishSettings.mp3Bitrate} disabled={fishSettings.format !== "mp3"}
                  onChange={(e) => updateFish({ mp3Bitrate: Number(e.target.value) as FishSettings["mp3Bitrate"] })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                  <option value={64}>64 kbps</option>
                  <option value={128}>128 kbps</option>
                  <option value={192}>192 kbps</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={fishSettings.normalize}
                  onChange={(e) => updateFish({ normalize: e.target.checked })} />
                <span className="text-muted-foreground">Normaliser le texte (nombres, dates)</span>
              </label>
            </div>
            <SliderRow label="Longueur de segment" value={fishSettings.chunkLength} min={100} max={300} step={10}
              onChange={(v) => updateFish({ chunkLength: v })}
              hint="Taille des morceaux de texte traités par Fish. Plus court = démarrage plus rapide." minLabel="100" maxLabel="300" />
          </SettingsFold>
          <Defaults onClick={resetFish} hint="Efface les réglages enregistrés de ce fournisseur dans cet environnement et revient aux valeurs par défaut, immédiatement." />
        </AdminSection>

        <AdminSection title="🎙️ Gradium TTS" testId="tts-gradium">
          <ActingNote providerId="gradium" />
          <div>
            <p className="text-xs font-medium mb-2">Personnage</p>
            <div className="grid grid-cols-2 gap-2">
              {grCharacters.map((character) => {
                const selected = character.character_key === grCharacter?.character_key;
                return (
                  <button
                    key={character.character_key}
                    type="button"
                    aria-label={`Réglages Gradium ${character.display_name}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setGrCharacterKey(character.character_key);
                    }}
                    className={`text-left p-3 border rounded-lg transition-colors ${
                      selected ? "bg-primary/10 border-primary" : "hover:bg-accent/50"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-sm">{character.display_name}</span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-primary" />}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {character.tts_provider ? `${character.tts_provider}` : "Provider non renseigné"}
                      {character.tts_voice_id ? ` · ${character.tts_voice_id}` : " · Voice ID manquant"}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-sm font-medium">Réglages fins — {grCharacter?.display_name ?? "personnage"}</p>
          <Group title="Rythme et pauses">
            <SliderRow label="Rythme global (padding_bonus)" value={grTuning.paddingBonus} min={-4} max={4} step={0.1}
              onChange={(v) => updateGrTuning({ paddingBonus: v })}
              hint="Ajuste la vitesse de lecture en ajoutant ou retirant du silence. Négatif = plus rapide, positif = plus lent. Les breaks explicites WS se comparent dans l’atelier de test texte vers voix ; REST ne les atteste pas."
              minLabel="-4 rapide" maxLabel="+4 lent" />
          </Group>
          <Group title="Timbre et expression">
            <SliderRow label="Temperature (temp)" value={grTuning.temp} min={0} max={1.4} step={0.05}
              onChange={(v) => updateGrTuning({ temp: v })}
              hint="Variabilité créative de la génération. 0 = déterministe (même texte → même audio) ; 1.4 = très expressif et variable. Émotion et instruction d’acting ne sont pas transmises à Gradium."
              minLabel="Déterministe" maxLabel="Très créatif" />
            <SliderRow label="Voice similarity (cfg_coef)" value={grTuning.cfgCoef} min={1} max={4} step={0.05}
              onChange={(v) => updateGrTuning({ cfgCoef: v })}
              hint="Rapprochement avec la voix cible. 1 = voix générique, moins ressemblante ; 4 = reproduction très fidèle du timbre cible."
              minLabel="Générique" maxLabel="Très fidèle" />
          </Group>
          <SettingsFold title="Réglages experts" summary="prononciation, format audio, streaming" testId="tts-gradium-expert">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Rewrite rules</span>
                <input value={grTuning.rewriteRules}
                  onChange={(e) => updateGrTuning({ rewriteRules: e.target.value })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm" placeholder={DEFAULT_LOCALE} />
                <span className="block text-xs text-muted-foreground/60">Code langue (fr, en, de, es, pt) ou règles custom. Vide = désactivé.</span>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Pronunciation ID</span>
                <input value={grTuning.pronunciationId}
                  onChange={(e) => updateGrTuning({ pronunciationId: e.target.value })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm" placeholder="(optionnel)" />
                <span className="block text-xs text-muted-foreground/60">Dictionnaire de prononciations Gradium, appliqué par requête.</span>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Format audio (commun)</span>
                <select value={grSettings.outputFormat}
                  onChange={(e) => updateGr({ outputFormat: e.target.value as GradiumSettings["outputFormat"] })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm">
                  {GRADIUM_OUTPUT_FORMATS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
                <span className="block text-xs text-muted-foreground/60">Format du chemin REST (fallback). Opus recommandé (~6x plus léger que WAV) ; bascule auto sur WAV si le navigateur ne lit pas l'Ogg/Opus (Safari &lt; 18.4). MP3 non supporté par Gradium.</span>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Format streaming</span>
                <select value={grSettings.streamingFormat}
                  onChange={(e) => updateGr({ streamingFormat: e.target.value as GradiumSettings["streamingFormat"] })}
                  disabled={!grSettings.streamingEnabled}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50">
                  <option value="pcm_24000">pcm_24000 (léger, recommandé)</option>
                  <option value="pcm_48000">pcm_48000 (natif Gradium)</option>
                </select>
                <span className="block text-xs text-muted-foreground/60">PCM brut envoyé sur le WebSocket. 24 kHz = moitié moins de données ; 48 kHz = qualité native.</span>
              </label>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              <div>
                <span className="font-medium">Streaming WebSocket</span>
                <span className="block text-xs text-muted-foreground/60">Lecture progressive : la voix démarre dès les premiers chunks audio. Fallback REST automatique en cas d'échec. Commun à tous les personnages.</span>
              </div>
              <Switch checked={grSettings.streamingEnabled}
                onCheckedChange={(v) => updateGr({ streamingEnabled: v })} />
            </label>
          </SettingsFold>
          <Defaults onClick={resetGr} hint="Remet les curseurs et les règles du personnage choisi aux valeurs par défaut ; rien n’est enregistré avant « Enregistrer »." />
        </AdminSection>

        <AdminSection title="🎙️ Cartesia Sonic" testId="tts-cartesia">
          <ActingNote
            providerId="cartesia"
            detail={
              caSettings.language.trim().toLowerCase() === "en"
              || caSettings.language.trim().toLowerCase().startsWith("en-")
                ? "Langue = en : speed, volume et émotion nommée sont envoyés."
                : PROVIDER_ACTING_SUPPORT.cartesia.detailFr
            }
          />
          <div>
              <p className="text-xs font-medium mb-2">Modèle</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CARTESIA_MODELS.map((m) => (
                  <button key={m.id} onClick={() => updateCa({ modelId: m.id })}
                    className={`text-left p-2 border rounded text-xs ${
                      caSettings.modelId === m.id ? "bg-primary/10 border-primary" : "hover:bg-accent/50"
                    }`}>
                    <span className="font-medium">{m.label}</span>
                    <p className="text-muted-foreground mt-0.5">{m.description}</p>
                  </button>
                ))}
              </div>
            </div>
          <SettingsFold title="Réglages experts" summary="voix de repli, langue" testId="tts-cartesia-expert">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Voice ID (défaut admin)</span>
                <input value={caSettings.voiceId}
                  onChange={(e) => updateCa({ voiceId: e.target.value.trim() })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
                <span className="block text-xs text-muted-foreground/60">Surchargé par le Voice ID Orchestration du personnage en jeu.</span>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-muted-foreground">Langue</span>
                <input value={caSettings.language}
                  onChange={(e) => updateCa({ language: e.target.value.trim().toLowerCase() || DEFAULT_LOCALE })}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm" placeholder={DEFAULT_LOCALE} />
                <span className="block text-xs text-muted-foreground/60">Langue d'une session française. Une session dans une autre langue envoie sa propre langue (Diffusion › Langues). Les tags émotion ne partent qu'en anglais. Secret Lovable : CARTESIA_API_KEY.</span>
              </label>
            </div>
          </SettingsFold>
          <Defaults onClick={resetCa} hint="Efface les réglages enregistrés de ce fournisseur dans cet environnement et revient aux valeurs par défaut, immédiatement." />
        </AdminSection>
      </div>
    </div>
  );
}
