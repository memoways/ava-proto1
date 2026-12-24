import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TTS_PROVIDER_LIST } from "@/services/tts/registry";
import { adminTabPath } from '@/services/adminNavigation';
import { audioSummary, isVoiceCharacter } from "@/components/admin/characters/runtime/characterProfile";
import { useCharacterRuntime } from "@/components/admin/characters/runtime/useCharacterRuntime";
import { EffectiveVoiceBlock } from '@/components/admin/EffectiveVoiceSummary';
import { DEVICE_CLASSES } from '@/services/deviceClass';
import { CharacterStateEditor } from "@/components/admin/CharacterStateEditor";
import { CharacterTemperEditor } from "@/components/admin/CharacterTemperEditor";
import { CharacterReceivedPreview } from "@/components/admin/CharacterReceivedPreview";
import { CharacterVideoLinkEditor, characterVideoSummary } from "@/components/admin/CharacterVideoLinkEditor";
import { SettingsFold } from "@/components/admin/SettingsFold";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { withCharacterVideoChoice } from "@/services/streamingAvatar/settings";
import { SHEET_COMPRESSION_LABELS, SHEET_COMPRESSION_LEVELS, type SheetCompressionLevel } from "@/agents/sheetCompression";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { UnsavedSection } from "@/components/admin/unsaved/UnsavedSection";

export default function CharacterRuntimeSettingsTab() {
  const {
    profiles, loading, saving, loadError, speechError, avatarSettings, uploadingPortrait,
    load, describe, patchProfile, chooseProvider, uploadPortrait, setVideoDraft, setSheetDraft, setTemperDraft, saveProfile,
  } = useCharacterRuntime();
  const confirmLeave = useConfirmLeave();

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
          const { auto, videoChoice, checks, blockers, ready, greetings, level, speech, catalogued, dirty } = describe(profile);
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
                  summary={audioSummary(profile, catalogued ?? profile.tts_voice_id)}
                  testId={`audio-${profile.character_key}`}
                >
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={profile.tts_provider ?? ""}
                    onValueChange={(value) => chooseProvider(profile, value || null)}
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
                    {catalogued
                      ?? (profile.tts_provider ? "Aucun Voice ID pour ce fournisseur" : "Choisir un provider")}
                  </div>
                </div>
                {(() => {
                  if (profile.tts_provider && !catalogued) return <p className="text-xs text-amber-300/90">Ajoutez l’ID de {profile.display_name} pour ce fournisseur dans <a className="underline" href={adminTabPath("character-ids")}>Personnages → Identifiants</a>.{profile.tts_voice_id ? ` Le jeu garde pour l’instant ${profile.tts_voice_id}.` : ""}</p>;
                  if (catalogued && profile.tts_voice_id && catalogued !== profile.tts_voice_id) return <p className="text-xs text-amber-300/90">Le jeu utilise encore {profile.tts_voice_id} ; enregistrer le profil applique l’ID de « Identifiants ».</p>;
                  return null;
                })()}
                <p className="text-xs text-muted-foreground">
                  Voice ID repris de <a className="underline" href={adminTabPath("character-ids")}>Personnages → Identifiants</a>, commun à tous les environnements.{" "}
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

                {isVoiceCharacter(profile.character_key) && speech && (
                  <CharacterTemperEditor
                    characterKey={profile.character_key}
                    characterName={profile.display_name}
                    settings={speech}
                    disabled={saving}
                    onChange={(next) => setTemperDraft(profile.character_key, next)}
                  />
                )}
                {isVoiceCharacter(profile.character_key) && speechError && (
                  <p role="alert" className="text-xs text-destructive">Tempérament vocal non lu : {speechError}. Utiliser « Actualiser ».</p>
                )}

                <SettingsFold title="Vidéo" summary={characterVideoSummary(videoChoice)} testId={`video-${profile.character_key}`}>
                  <CharacterVideoLinkEditor
                    characterKey={profile.character_key}
                    characterName={profile.display_name}
                    settings={avatarSettings}
                    choice={videoChoice}
                    onChange={(next) => setVideoDraft(profile.character_key, next)}
                  />
                </SettingsFold>
                {isVoiceCharacter(profile.character_key) ? (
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
                      onValueChange={(value) => setSheetDraft(profile.character_key, value as SheetCompressionLevel)}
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
                  characterId={auto?.characterId}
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
