import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import TavusFaceTrainer from "@/components/TavusFaceTrainer";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SettingsFold } from "@/components/admin/SettingsFold";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { characterIdentifierGaps, characterIdentifierStatus } from "@/services/characterIdentifiers";
import { getActiveEnvironment } from "@/services/environmentContext";
import {
  listCharacterRuntimeProfiles,
  updateCharacterRuntimeVoice,
  type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";
import { adminTabPath } from "@/services/adminNavigation";
import {
  getStreamingAvatarSettings,
  loadStreamingAvatarSettingsFromDB,
  saveCharacterIdsToDB,
  withCharacterServiceId,
} from "@/services/streamingAvatar/settings";
import {
  VIDEO_ID_FIELDS,
  VIDEO_ID_FIELD_LABELS,
  VIDEO_ID_SERVICES,
  VIDEO_SERVICE_LABELS,
  idsOf,
  videoIdError,
  withCharacterId,
} from "@/services/streamingAvatar/characterIds";
import {
  VOICE_CHARACTERS,
  VOICE_PROVIDERS,
  characterVoice,
  loadCharacterVoicesFromDB,
  profilesToSync,
  saveCharacterVoices,
  voiceIdError,
  type CharacterVoiceCatalogue,
} from "@/services/tts/characterVoices";
import { PROVIDER_LABELS } from "@/services/tts/speechIntentWorkshop";
import { NUANCE_PERSONAS } from "../../../supabase/functions/_shared/streamingAvatarRequest";

const NO_PERSONA = "__none__";

/**
 * « Personnages › Identifiants »: every character's IDs at every video service and every voice
 * provider, typed once and shared by every environment (production included). An environment only
 * chooses WHICH service a character uses (Réglages personnages); the IDs are read from here.
 */
export function CharacterIdentifiersPanel() {
  const environment = getActiveEnvironment();
  const [settings, setSettings] = useState(getStreamingAvatarSettings);
  const [savedSettings, setSavedSettings] = useState(settings);
  const [voices, setVoices] = useState<CharacterVoiceCatalogue>({});
  const [savedVoices, setSavedVoices] = useState<CharacterVoiceCatalogue>({});
  const [profiles, setProfiles] = useState<CharacterRuntimeProfile[]>([]);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    const [avatar, catalogue, list] = await Promise.all([
      loadStreamingAvatarSettingsFromDB(),
      loadCharacterVoicesFromDB(),
      listCharacterRuntimeProfiles().catch(() => [] as CharacterRuntimeProfile[]),
    ]);
    setSettings(avatar);
    setSavedSettings(avatar);
    setVoices(catalogue);
    setSavedVoices(catalogue);
    setProfiles(list);
    setReady(true);
  };

  useEffect(() => {
    let current = true;
    load().catch((e) => { if (current) setError(e instanceof Error ? e.message : String(e)); });
    return () => { current = false; };
  }, [environment]);

  const problems = useMemo(() => [
    ...VOICE_CHARACTERS.flatMap(({ key }) => VOICE_PROVIDERS.map((p) => voiceIdError(voices[key]?.[p] ?? "")).filter(Boolean)),
    ...VOICE_CHARACTERS.flatMap(({ key }) => VIDEO_ID_SERVICES.flatMap((service) =>
      VIDEO_ID_FIELDS[service].map((field) => videoIdError(field, idsOf(settings.characterIds, key, service)[field] ?? "")).filter(Boolean))),
  ], [settings.characterIds, voices]);
  const dirty = JSON.stringify(settings.characterIds) !== JSON.stringify(savedSettings.characterIds)
    || JSON.stringify(voices) !== JSON.stringify(savedVoices);

  const setId = (character: string, service: (typeof VIDEO_ID_SERVICES)[number], field: string, value: string) =>
    setSettings((current) => ({
      ...current,
      // Typing keeps what was typed (spaces included) until saving; links and Faces are refilled on save.
      characterIds: withCharacterId(current.characterIds, character, service, field, value),
    }));
  const setVoice = (character: string, provider: (typeof VOICE_PROVIDERS)[number], value: string) =>
    setVoices((current) => ({ ...current, [character]: { ...current[character], [provider]: value } }));

  async function save() {
    setSaving(true);
    setError("");
    try {
      if (JSON.stringify(voices) !== JSON.stringify(savedVoices)) {
        const confirmed = await saveCharacterVoices(voices);
        const updates = profilesToSync(confirmed, profiles);
        for (const update of updates) await updateCharacterRuntimeVoice(update.id, update.voice);
      }
      if (JSON.stringify(settings.characterIds) !== JSON.stringify(savedSettings.characterIds)) {
        await saveCharacterIdsToDB(settings.characterIds);
      }
      await load();
      toast.success("Identifiants enregistrés et relus pour tous les environnements.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setSaving(false);
    }
  }
  useUnsavedChanges({ dirty: ready && dirty, label: "Identifiants des personnages", saving, save, blocked: problems.length ? "Un identifiant est invalide." : null });

  if (!ready && !error) return <p className="text-sm text-muted-foreground">Chargement des identifiants…</p>;

  return (
    <div className="space-y-4" data-testid="character-identifiers">
      <AdminPanelHeader
        title="🪪 Identifiants des personnages"
        description="L’identifiant de chaque personnage pour chaque service vidéo et chaque voix, saisi une seule fois."
        status={<InfoHint text="Enregistrer écrit pour tous les environnements, production comprise : aucune copie par sandbox. Chaque environnement choisit seulement quel service un personnage utilise (Réglages personnages › Vidéo) ; ce service lit ces identifiants." />}
      />
      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
        <strong>Valable partout, production comprise.</strong> Un identifiant saisi ici est lu par toutes les sandbox et par la production ; il n’est modifiable nulle part ailleurs.
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="space-y-3">
        {VOICE_CHARACTERS.map(({ key, label }) => {
          const profile = profiles.find((candidate) => candidate.character_key === key);
          const provider = settings.characterLinks[key]?.provider;
          const status = characterIdentifierStatus({
            character: key,
            videoProvider: provider,
            characterIds: settings.characterIds,
            ttsProvider: profile?.tts_provider,
            voices,
          });
          const gaps = characterIdentifierGaps(status);
          const serviceLabel = provider === "none" ? "Pas de vidéo" : provider ? VIDEO_SERVICE_LABELS[provider] : "service non choisi";
          return (
            <div key={key} data-testid={`identifiers-${key}`} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold">{label}</h3>
                <Badge variant={gaps.length === 0 ? "default" : "outline"} data-testid={`identifiers-state-${key}`}>
                  {gaps.length === 0 ? "✓ complet" : `⚠ manque : ${gaps.join(" · ")}`}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Cet environnement : vidéo {serviceLabel} · voix {profile?.tts_provider ? (PROVIDER_LABELS[profile.tts_provider as keyof typeof PROVIDER_LABELS] ?? profile.tts_provider) : "non choisie"}
              </p>
              <div className="mt-2">
                <SettingsFold title="Identifiants" summary={gaps.length === 0 ? "complets" : "à compléter"} testId={`identifiers-fold-${key}`}>
                  <p className="text-xs font-medium">Vidéo, par service</p>
                  <div className="grid gap-2 md:grid-cols-2">
                    {VIDEO_ID_SERVICES.flatMap((service) => VIDEO_ID_FIELDS[service].map((field) => {
                      const value = idsOf(settings.characterIds, key, service)[field] ?? "";
                      const problem = videoIdError(field, value);
                      const fieldLabel = `${VIDEO_SERVICE_LABELS[service]} · ${VIDEO_ID_FIELD_LABELS[field] ?? field}`;
                      return (
                        <div key={`${service}-${field}`} className="space-y-1">
                          <label className="text-xs">{fieldLabel}</label>
                          {service === "nuance" ? (
                            <Select value={value || NO_PERSONA} onValueChange={(next) => setId(key, service, field, next === NO_PERSONA ? "" : next)}>
                              <SelectTrigger aria-label={`${fieldLabel} ${label}`}><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value={NO_PERSONA}>—</SelectItem>
                                {NUANCE_PERSONAS.map((persona) => <SelectItem key={persona} value={persona}>{persona}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input aria-label={`${fieldLabel} ${label}`} aria-invalid={Boolean(problem)} className="h-8 text-xs" value={value} placeholder="—" onChange={(event) => setId(key, service, field, event.target.value)} />
                          )}
                          {problem && <p className="text-xs text-destructive">{problem}</p>}
                        </div>
                      );
                    }))}
                  </div>
                  <p className="pt-1 text-xs font-medium">Voix, par fournisseur</p>
                  <div className="grid gap-2 md:grid-cols-3">
                    {VOICE_PROVIDERS.map((voiceProvider) => {
                      const value = voices[key]?.[voiceProvider] ?? "";
                      const problem = voiceIdError(value);
                      return (
                        <div key={voiceProvider} className="space-y-1">
                          <label className="text-xs">{PROVIDER_LABELS[voiceProvider]}</label>
                          <Input aria-label={`Voice ID ${label} ${PROVIDER_LABELS[voiceProvider]}`} aria-invalid={Boolean(problem)} className="h-8 text-xs" maxLength={220} value={value} placeholder="—" onChange={(event) => setVoice(key, voiceProvider, event.target.value)} />
                          {problem && <p className="text-xs text-destructive">{problem}</p>}
                        </div>
                      );
                    })}
                  </div>
                </SettingsFold>
              </div>
            </div>
          );
        })}
      </div>

      <TavusFaceTrainer
        characters={settings.tavus.characters}
        characterLabels={Object.fromEntries(VOICE_CHARACTERS.map(({ key, label }) => [key, label]))}
        onAssign={(character, faceId) => setSettings((current) => withCharacterServiceId(current, character, "tavus", "faceId", faceId))}
      />

      <div className="flex items-center gap-3">
        <SaveButton size="default" dirty={ready && dirty} saving={saving} disabled={problems.length > 0} label="Enregistrer les identifiants" onClick={() => void save()} />
        <a className="text-xs underline" href={adminTabPath("character-runtime")}>Choisir le service de chaque personnage : Réglages personnages</a>
      </div>
    </div>
  );
}
