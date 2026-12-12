import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TTS_PROVIDER_LIST } from "@/services/tts/registry";
import { initialGreetingLines } from '@/services/characterConversationContinuity';
import { getActiveEnvironment } from '@/services/environmentContext';
import { adminTabPath } from '@/services/adminNavigation';
import { characterVoice, loadCharacterVoicesFromDB, seedFromProfiles, type CharacterVoiceCatalogue } from '@/services/tts/characterVoices';
import type { TTSProviderId } from '@/services/tts/types';
import { EffectiveVoiceBlock, useVoiceProfiles } from '@/components/admin/EffectiveVoiceSummary';
import { DEVICE_CLASSES } from '@/services/deviceClass';
import { CharacterStateEditor } from "@/components/admin/CharacterStateEditor";
import { CharacterTemperEditor } from "@/components/admin/CharacterTemperEditor";
import { readSavedSpeechPerformance, resolveCharacterPacing, saveSpeechPerformanceSettings, type CharacterPacing, type SpeechPerformanceSettings } from '@/services/tts/speechPerformanceSettings';
import { CharacterReceivedPreview } from "@/components/admin/CharacterReceivedPreview";
import { CharacterVideoLinkEditor, characterVideoSummary } from "@/components/admin/CharacterVideoLinkEditor";
import { SettingsFold } from "@/components/admin/SettingsFold";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import {
  characterVideoChoice,
  getStreamingAvatarSettings,
  loadStreamingAvatarSettingsFromDB,
  saveCharacterVideoChoiceToDB,
  withCharacterVideoChoice,
  type CharacterVideoChoice,
} from "@/services/streamingAvatar/settings";
import { serializeStateProfile, normalizeStateProfile } from "@/services/characterState";
import { SHEET_COMPRESSION_LABELS, SHEET_COMPRESSION_LEVELS, type SheetCompressionLevel } from "@/agents/sheetCompression";
import {
  getSheetCompressionSettings,
  loadSheetCompressionSettings,
  saveSheetCompressionLevel,
  sheetCompressionFor,
  type SheetCompressionSettings,
} from "@/services/characterSheetCompression";
import {
  fetchCharacterAutoReadiness,
  listCharacterRuntimeProfiles,
  updateCharacterRuntimeProfile,
  uploadCharacterPortrait,
  type CharacterAutoReadiness,
  type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { UnsavedSection } from "@/components/admin/unsaved/UnsavedSection";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";

const KEY_ORDER = ["max", "emma", "ava", "leo"];

function readiness(
  profile: CharacterRuntimeProfile,
  auto: CharacterAutoReadiness | undefined,
): Array<{ label: string; ok: boolean; hint: string }> {
  const chunks = auto?.ragChunks ?? 0;
  return [
    {
      label: "Fiche Notion",
      ok: Boolean(auto?.characterId),
      hint: auto?.characterId
        ? `Fiche « ${auto.characterName} » synchronisée`
        : "Aucune fiche « En cours » trouvée dans Contenu Notion → Sync Notion",
    },
    {
      label: "Prompt compilé",
      ok: Boolean(auto?.hasPrompt),
      hint: auto?.hasPrompt
        ? "Prompt présent dans Personnages"
        : "Lancer une synchronisation Notion pour générer le prompt du personnage",
    },
    {
      label: "Corpus RAG isolé",
      ok: chunks > 0,
      hint: chunks > 0 ? `${chunks} chunk(s) indexé(s)` : "Aucun chunk indexé pour ce personnage (onglet Embeddings)",
    },
    {
      label: "Portrait",
      ok: Boolean(profile.portrait_url),
      hint: profile.portrait_url ? "Portrait défini" : "Téléverser un portrait ci-dessous",
    },
    {
      label: "Phrase d’ouverture",
      ok: Boolean(profile.opening_line),
      hint: profile.opening_line ? "Phrase définie" : "Saisir la première réplique du personnage",
    },
    {
      label: "Provider et voix TTS",
      ok: Boolean(profile.tts_provider && profile.tts_voice_id),
      hint: profile.tts_provider && profile.tts_voice_id
        ? `${profile.tts_provider} · ${profile.tts_voice_id}`
        : "Choisir le provider ; le Voice ID vient de Technique → Configuration TTS",
    },
    {
      label: "Tests qualitatifs",
      ok: profile.qualitative_tests_validated,
      hint: profile.qualitative_tests_validated
        ? "Conversation de validation effectuée"
        : "Tester le ton, l'ouverture et les réponses avant activation",
    },
    {
      label: "Isolation des connaissances",
      ok: profile.knowledge_isolation_validated,
      hint: profile.knowledge_isolation_validated
        ? "Absence de fuite entre personnages validée"
        : "Vérifier que le personnage ne récupère pas les faits privés d'un autre corpus",
    },
  ];
}

/** One line for the folded « Audio » block: provider and voice in use. */
function audioSummary(profile: CharacterRuntimeProfile, voiceId: string | null | undefined): string {
  const provider = TTS_PROVIDER_LIST.find((entry) => entry.id === profile.tts_provider)?.label ?? profile.tts_provider;
  if (!provider) return "Aucun fournisseur TTS";
  const voice = voiceId ? `voix ${voiceId.length > 12 ? `${voiceId.slice(0, 8)}…` : voiceId}` : "sans Voice ID";
  const roughness = profile.rugosite ? ` · rugosité ${profile.rugosite}` : "";
  return `${provider} · ${voice}${roughness}`;
}

export default function CharacterRuntimeSettingsTab() {
  // Loads the experience settings (read-only) so the "Joué" summaries read the database values.
  useVoiceProfiles();
  const [profiles, setProfiles] = useState<CharacterRuntimeProfile[]>([]);
  /** Last values read from the database, to tell which character holds a draft. */
  const [savedProfiles, setSavedProfiles] = useState<CharacterRuntimeProfile[]>([]);
  const confirmLeave = useConfirmLeave();
  const [autoReadiness, setAutoReadiness] = useState<Record<string, CharacterAutoReadiness>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploadingPortrait, setUploadingPortrait] = useState<string | null>(null);
  const [voices, setVoices] = useState<CharacterVoiceCatalogue>({});
  const [avatarSettings, setAvatarSettings] = useState(getStreamingAvatarSettings);
  /** Unsaved video choices; a character without one is not rewritten on save. */
  const [videoDrafts, setVideoDrafts] = useState<Record<string, CharacterVideoChoice>>({});
  /** Compression de la fiche lot 1: saved levels and unsaved choices, per character. */
  const [compression, setCompression] = useState<SheetCompressionSettings>(getSheetCompressionSettings);
  const [compressionDrafts, setCompressionDrafts] = useState<Record<string, SheetCompressionLevel>>({});

  /** Voice temper in game: saved speech settings (sandboxes only) and unsaved choices, per character. */
  const [speech, setSpeech] = useState<SpeechPerformanceSettings | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [temperDrafts, setTemperDrafts] = useState<Record<string, CharacterPacing>>({});

  const loadSpeech = async () => {
    const environment = getActiveEnvironment();
    setSpeech(null);
    setSpeechError(null);
    if (environment === 'prod') return;
    try {
      setSpeech(await readSavedSpeechPerformance(environment));
    } catch (error) {
      setSpeechError(error instanceof Error ? error.message : String(error));
    }
  };

  const readProfiles = async () => (await listCharacterRuntimeProfiles()).slice().sort(
    (a, b) => KEY_ORDER.indexOf(a.character_key) - KEY_ORDER.indexOf(b.character_key),
  );

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    // Read alongside the profiles, never before them: the local copy shows until it lands.
    void loadSheetCompressionSettings().then(setCompression, () => undefined);
    void loadSpeech();
    try {
      const nextProfiles = await readProfiles();
      setProfiles(nextProfiles);
      setSavedProfiles(nextProfiles);
      // Same prefill as TTS Config: a voice the game already uses counts until the catalogue has one.
      setVoices(seedFromProfiles(await loadCharacterVoicesFromDB(), nextProfiles));
      setAvatarSettings(await loadStreamingAvatarSettingsFromDB());
      setVideoDrafts({});
      setCompressionDrafts({});
      setTemperDrafts({});
      try {
        setAutoReadiness(await fetchCharacterAutoReadiness(nextProfiles.map((profile) => profile.display_name)));
      } catch {
        setAutoReadiness({});
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const patchProfile = (id: string, patch: Partial<CharacterRuntimeProfile>) => {
    setProfiles((current) => current.map((profile) => profile.id === id ? { ...profile, ...patch } : profile));
  };

  const uploadPortrait = async (profile: CharacterRuntimeProfile, file: File) => {
    setUploadingPortrait(profile.id);
    try {
      const url = await uploadCharacterPortrait(profile.character_key, file);
      patchProfile(profile.id, { portrait_url: url });
      toast.success("Portrait téléversé, à enregistrer avec le profil");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Téléversement du portrait impossible");
    } finally {
      setUploadingPortrait(null);
    }
  };

  /** Rereads the saved character only: the drafts of the other characters stay on screen. */
  const refreshSaved = async (saved: CharacterRuntimeProfile) => {
    let fresh = saved;
    try {
      fresh = (await readProfiles()).find((candidate) => candidate.id === saved.id) ?? saved;
      setAvatarSettings(await loadStreamingAvatarSettingsFromDB());
      void loadSheetCompressionSettings().then(setCompression, () => undefined);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
    const replace = (current: CharacterRuntimeProfile[]) => current.map((candidate) => candidate.id === fresh.id ? fresh : candidate);
    setProfiles(replace);
    setSavedProfiles(replace);
    setVideoDrafts((current) => {
      const next = { ...current };
      delete next[saved.character_key];
      return next;
    });
    setCompressionDrafts((current) => {
      const next = { ...current };
      delete next[saved.character_key];
      return next;
    });
    setTemperDrafts((current) => {
      const next = { ...current };
      delete next[saved.character_key];
      return next;
    });
  };

  const saveProfile = async (profile: CharacterRuntimeProfile) => {
    setSaving(true);
    try {
      const auto = autoReadiness[profile.display_name];
      await updateCharacterRuntimeProfile(profile.id, {
        notion_character_id: auto?.characterId ?? profile.notion_character_id,
        opening_line: profile.opening_line,
        portrait_url: profile.portrait_url,
        tts_provider: profile.tts_provider,
        tts_voice_id: characterVoice(voices, profile.character_key, profile.tts_provider as TTSProviderId | null) ?? profile.tts_voice_id,
        prompt_validated: Boolean(auto?.hasPrompt),
        rag_validated: (auto?.ragChunks ?? 0) > 0,
        qualitative_tests_validated: profile.qualitative_tests_validated,
        knowledge_isolation_validated: profile.knowledge_isolation_validated,
        rugosite: profile.rugosite ?? 0,
        // Lot D: written only when the column exists (after the Lovable migration).
        ...("state_profile" in profile ? { state_profile: normalizeStateProfile(profile.state_profile) ? serializeStateProfile(normalizeStateProfile(profile.state_profile)!) : null } : {}),
      });
      const videoDraft = videoDrafts[profile.character_key];
      if (videoDraft) await saveCharacterVideoChoiceToDB(profile.character_key, videoDraft);
      const compressionDraft = compressionDrafts[profile.character_key];
      if (compressionDraft && compressionDraft !== sheetCompressionFor(compression, profile.character_key)) {
        await saveSheetCompressionLevel(profile.character_key, compressionDraft);
      }
      const temperDraft = temperDrafts[profile.character_key];
      if (temperDraft && speech && JSON.stringify(temperDraft) !== JSON.stringify(resolveCharacterPacing(speech, profile.character_key))) {
        setSpeech(await saveSpeechPerformanceSettings(
          { ...speech, pacing: { ...speech.pacing, [profile.character_key]: temperDraft } }, speech, getActiveEnvironment(),
        ));
      }
      toast.success(`Profil de ${profile.display_name} enregistré`);
      await refreshSaved(profile);
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Chargement des personnages…</p>;

  return (
    <div className="space-y-6">
      <AdminPanelHeader
        title="🧑‍🤝‍🧑 Réglages personnages"
        description="Contenu, portrait, voix, tempérament vocal, vidéo et état de chaque personnage."
        status={<InfoHint text="L'activation d'un personnage pour une expérience se règle dans « Orchestration »." />}
        actions={<Button variant="outline" size="sm" onClick={() => confirmLeave(() => void load())}><RefreshCw className="mr-1 h-3.5 w-3.5" />Actualiser</Button>}
      />

      {loadError && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/20 p-4 text-sm text-amber-100">
          Profils runtime non disponibles : {loadError}.
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {profiles.map((profile) => {
          const auto = autoReadiness[profile.display_name];
          const checks = readiness(profile, auto);
          const blockers = checks.filter((check) => !check.ok);
          const ready = blockers.length === 0;
          const videoChoice = videoDrafts[profile.character_key] ?? characterVideoChoice(avatarSettings, profile.character_key);
          const greetings = profile.character_key === 'max' || profile.character_key === 'emma'
            ? initialGreetingLines(profile.character_key, profile.opening_line, getActiveEnvironment()) : [];
          const saved = savedProfiles.find((candidate) => candidate.id === profile.id);
          const videoChanged = Boolean(videoDrafts[profile.character_key])
            && JSON.stringify(videoDrafts[profile.character_key]) !== JSON.stringify(characterVideoChoice(avatarSettings, profile.character_key));
          const savedLevel = sheetCompressionFor(compression, profile.character_key);
          const level = compressionDrafts[profile.character_key] ?? savedLevel;
          const temperDraft = temperDrafts[profile.character_key];
          const temperChanged = Boolean(temperDraft && speech)
            && JSON.stringify(temperDraft) !== JSON.stringify(resolveCharacterPacing(speech!, profile.character_key));
          const dirty = videoChanged || temperChanged || level !== savedLevel || JSON.stringify(profile) !== JSON.stringify(saved);
          return (
            <div key={profile.id} data-testid={`character-card-${profile.character_key}`} className={`min-w-0 rounded-lg border p-4 ${dirty ? "border-amber-500" : ""}`}>
              <UnsavedSection dirty={dirty} label={`Profil de ${profile.display_name}`} saving={saving} save={() => saveProfile(profile)} />
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold">{profile.display_name}</h3>
                <div className="flex gap-1">
                  <Badge variant={profile.enabled ? "secondary" : "outline"}>{profile.enabled ? "actif" : "inactif"}</Badge>
                  <Badge variant={ready ? "default" : "outline"}>{ready ? "configuré" : "incomplet"}</Badge>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 text-xs 2xl:grid-cols-4">
                {checks.map((check) => (
                  <span key={check.label} title={check.hint} className={check.ok ? "text-emerald-500" : "text-muted-foreground"}>
                    {check.ok ? "✓" : "○"} {check.label}
                  </span>
                ))}
              </div>
              {blockers.length > 0 && (
                <ul className="mt-2 space-y-1 rounded bg-muted/50 p-2 text-xs text-muted-foreground">
                  {blockers.map((blocker) => (
                    <li key={blocker.label}><span className="font-medium text-foreground">{blocker.label} :</span> {blocker.hint}</li>
                  ))}
                </ul>
              )}
              <div className="mt-4 space-y-2 border-t pt-3">
                <Textarea aria-label={`Accueil de ${profile.display_name}`} value={profile.opening_line ?? ""} onChange={(event) => patchProfile(profile.id, { opening_line: event.target.value || null })} placeholder="Phrase d’ouverture" className="min-h-20" />
                {greetings.length > 1 && <div className="text-xs text-muted-foreground">
                  <p>Accueils validés pour cette sandbox <InfoHint text="Un seul choix par appel, sans répétition immédiate. Modifier la phrase de référence remplace ce répertoire par votre texte." /></p>
                  <ul className="mt-1 list-disc pl-4">{greetings.map(line => <li key={line}>{line}</li>)}</ul>
                </div>}
                <div className="flex items-center gap-2">
                  {profile.portrait_url && (
                    <img src={profile.portrait_url} alt={`Portrait de ${profile.display_name}`} className="h-12 w-12 rounded object-cover" />
                  )}
                  <label className="inline-flex cursor-pointer items-center rounded border border-border bg-muted px-3 py-1.5 text-xs font-medium hover:bg-muted/80">
                    {uploadingPortrait === profile.id ? "Téléversement…" : "Sélectionner portrait"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPortrait === profile.id}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) void uploadPortrait(profile, file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <SettingsFold
                  title="Audio"
                  summary={audioSummary(profile, characterVoice(voices, profile.character_key, profile.tts_provider as TTSProviderId | null) ?? profile.tts_voice_id)}
                  testId={`audio-${profile.character_key}`}
                >
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={profile.tts_provider ?? ""}
                    onValueChange={(value) => patchProfile(profile.id, { tts_provider: value || null, tts_voice_id: characterVoice(voices, profile.character_key, (value || null) as TTSProviderId | null) ?? null })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Provider TTS" />
                    </SelectTrigger>
                    <SelectContent>
                      {TTS_PROVIDER_LIST.map((provider) => (
                        <SelectItem key={provider.id} value={provider.id}>{provider.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div aria-label={`Voice ID ${profile.display_name}`} className="flex min-h-9 items-center rounded border px-2 text-xs break-all">
                    {characterVoice(voices, profile.character_key, profile.tts_provider as TTSProviderId | null)
                      ?? (profile.tts_provider ? "Aucun Voice ID pour ce fournisseur" : "Choisir un provider")}
                  </div>
                </div>
                {(() => {
                  const catalogued = characterVoice(voices, profile.character_key, profile.tts_provider as TTSProviderId | null);
                  if (profile.tts_provider && !catalogued) return <p className="text-xs text-amber-300/90">Ajoutez l’ID de {profile.display_name} pour ce fournisseur dans <a className="underline" href={adminTabPath("voice")}>Technique → Configuration TTS</a>.{profile.tts_voice_id ? ` Le jeu garde pour l’instant ${profile.tts_voice_id}.` : ""}</p>;
                  if (catalogued && profile.tts_voice_id && catalogued !== profile.tts_voice_id) return <p className="text-xs text-amber-300/90">Le jeu utilise encore {profile.tts_voice_id} ; enregistrer le profil applique l’ID de la configuration TTS.</p>;
                  return null;
                })()}
                <p className="text-xs text-muted-foreground">
                  Voice ID repris de <a className="underline" href={adminTabPath("voice")}>Technique → Configuration TTS</a>.{" "}
                  <InfoHint text="Selon le fournisseur choisi : aucune copie à la main. Les réglages fins Gradium se règlent aussi dans TTS Config." />
                </p>

                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-xs font-medium">
                    Rugosité de parole
                    <InfoHint text="Module la fréquence des états bloqués, des ruptures et la tolérance au silence — jamais les faits. Épinglée à la session au premier tour." />
                  </label>
                  <Select
                    value={String(profile.rugosite ?? 0)}
                    onValueChange={(value) => patchProfile(profile.id, { rugosite: Number(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">0 — Neutre (comportement actuel)</SelectItem>
                      <SelectItem value="1">1 — Légère (quelques hésitations)</SelectItem>
                      <SelectItem value="2">2 — Marquée (parole souvent troublée)</SelectItem>
                      <SelectItem value="3">3 — Rugueuse (blocages, silences longs)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                </SettingsFold>

                {(profile.character_key === "max" || profile.character_key === "emma") && speech && (
                  <CharacterTemperEditor
                    characterKey={profile.character_key}
                    characterName={profile.display_name}
                    settings={temperDraft ? { ...speech, pacing: { ...speech.pacing, [profile.character_key]: temperDraft } } : speech}
                    disabled={saving}
                    onChange={(next) => setTemperDrafts((current) => ({ ...current, [profile.character_key]: next }))}
                  />
                )}
                {(profile.character_key === "max" || profile.character_key === "emma") && speechError && (
                  <p role="alert" className="text-xs text-destructive">Tempérament vocal non lu : {speechError}. Utiliser « Actualiser ».</p>
                )}

                <SettingsFold title="Vidéo" summary={characterVideoSummary(videoChoice)} testId={`video-${profile.character_key}`}>
                  <CharacterVideoLinkEditor
                    characterKey={profile.character_key}
                    characterName={profile.display_name}
                    settings={avatarSettings}
                    choice={videoChoice}
                    onChange={(next) => setVideoDrafts((current) => ({ ...current, [profile.character_key]: next }))}
                  />
                </SettingsFold>
                {profile.character_key === "max" || profile.character_key === "emma" ? (
                  <EffectiveVoiceBlock
                    devices={DEVICE_CLASSES}
                    characters={[profile.character_key]}
                    overrides={() => ({ avatar: withCharacterVideoChoice(avatarSettings, profile.character_key, videoChoice) })}
                    profiles={{ max: null, emma: null, [profile.character_key]: { ttsProvider: profile.tts_provider, ttsVoiceId: profile.tts_voice_id } }}
                  />
                ) : null}

                <CharacterStateEditor
                  characterName={profile.display_name}
                  value={profile.state_profile}
                  onChange={(next) => patchProfile(profile.id, { state_profile: next })}
                />

                <SettingsFold title="Fiche envoyée" summary={SHEET_COMPRESSION_LABELS[level].label} testId={`sheet-compression-${profile.character_key}`}>
                  <div className="space-y-2">
                    <Select
                      value={level}
                      onValueChange={(value) => setCompressionDrafts((current) => ({ ...current, [profile.character_key]: value as SheetCompressionLevel }))}
                    >
                      <SelectTrigger className="h-8 text-xs" aria-label={`Fiche envoyée à ${profile.display_name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SHEET_COMPRESSION_LEVELS.map((option) => (
                          <SelectItem key={option} value={option} className="text-xs">{SHEET_COMPRESSION_LABELS[option].label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      {SHEET_COMPRESSION_LABELS[level].description}{" "}
                      <InfoHint text="Enregistré pour cet environnement seulement, sans nouvelle version d'orchestration ni du Game Master. Effet au prochain appel ; « Voir ce que reçoit le personnage » montre ce niveau." />
                    </p>
                  </div>
                </SettingsFold>

                <CharacterReceivedPreview
                  characterId={autoReadiness[profile.display_name]?.characterId}
                  characterName={profile.display_name}
                  stateProfile={profile.state_profile}
                  sheetCompression={level}
                />

                <div className="space-y-2 rounded bg-muted/40 p-3">
                  <label className="flex items-start gap-2 text-xs">
                    <Checkbox
                      checked={profile.qualitative_tests_validated}
                      onCheckedChange={(checked) => patchProfile(profile.id, { qualitative_tests_validated: checked === true })}
                    />
                    <span><strong>Tests qualitatifs validés.</strong> Confirme que la phrase d’ouverture, la voix, le ton et plusieurs réponses ont été vérifiés.</span>
                  </label>
                  <label className="flex items-start gap-2 text-xs">
                    <Checkbox
                      checked={profile.knowledge_isolation_validated}
                      onCheckedChange={(checked) => patchProfile(profile.id, { knowledge_isolation_validated: checked === true })}
                    />
                    <span><strong>Isolation des connaissances validée.</strong> Confirme qu’aucun fait privé d’un autre personnage n’apparaît pendant les tests.</span>
                  </label>
                </div>

                {/* Always clickable: saving also applies the voice catalogue and the readiness flags. */}
                <SaveButton
                  dirty
                  variant={dirty ? "default" : "outline"}
                  saving={saving}
                  disabled={uploadingPortrait === profile.id}
                  label={uploadingPortrait === profile.id ? "Téléversement…" : "Enregistrer le profil"}
                  onClick={() => void saveProfile(profile)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
