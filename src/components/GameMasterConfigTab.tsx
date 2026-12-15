import { useEffect, useState } from "react";
import { AudioLines, Clock3, RefreshCw, UsersRound } from "lucide-react";
import {
  BARGE_IN_MIN_WORDS_MAX,
  BARGE_IN_MIN_WORDS_MIN,
  END_OF_SPEECH_MAX_MS,
  END_OF_SPEECH_MIN_MS,
  HESITATION_EXTRA_MAX_MS,
  SOFT_INTERRUPT_MAX_MS,
  type HandsFreeVoiceSettings,
} from "@/services/handsFreeVoice";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { NewsletterSettingsPanel } from "@/components/admin/NewsletterSettingsPanel";
import { TestSettingsFold, TestSettingState } from "@/components/admin/SettingsFold";
import {
  getGameplaySettings,
  CALL_SHORTCUT_MAX_EXCHANGES,
  CALL_SHORTCUT_MIN_EXCHANGES,
  loadGameplaySettingsFromDB,
  normalizeCallShortcutExchanges,
  saveGameplaySettings,
  saveGameplaySettingsToDB,
  type GameplaySettings,
} from "@/services/settingsService";
import { normalizeCallFarewellPhrases } from "@/services/callFarewell";
import {
  listCharacterRuntimeProfiles,
  updateCharacterRuntimeActivation,
  type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";
import {
  MAX_SESSION_DURATION_SECONDS,
  MIN_SESSION_DURATION_SECONDS,
} from "@/config/experienceRuntime";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { loadCharacterPublicationGaps } from "@/services/characterReadiness";
import { SpeechPaceFields } from "@/components/SpeechPaceFields";
import { normalizeSpeechPace } from "@/services/speechPace";

const CHARACTER_ORDER = ["max", "emma"];

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function GameMasterConfigTab() {
  const [gameplay, setGameplay] = useState<GameplaySettings>(getGameplaySettings());
  const [savedGameplay, setSavedGameplay] = useState(gameplay);
  const [profiles, setProfiles] = useState<CharacterRuntimeProfile[]>([]);
  const [savedActivation, setSavedActivation] = useState<Record<string, boolean>>({});
  /** What each character lacks to be activated (`null`: checks unreadable). Switching on stays closed meanwhile. */
  const [gaps, setGaps] = useState<Record<string, string[] | null>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const confirmLeave = useConfirmLeave();

  const load = async () => {
    setLoading(true);
    try {
      const [nextGameplay, nextProfiles] = await Promise.all([
        loadGameplaySettingsFromDB(),
        listCharacterRuntimeProfiles(),
      ]);
      const supportedProfiles = nextProfiles.filter(
        (profile) => profile.character_key === "max" || profile.character_key === "emma",
      );
      const sortedProfiles = supportedProfiles.sort(
        (a, b) => CHARACTER_ORDER.indexOf(a.character_key) - CHARACTER_ORDER.indexOf(b.character_key),
      );
      setGameplay(nextGameplay);
      setSavedGameplay(nextGameplay);
      setProfiles(sortedProfiles);
      setSavedActivation(Object.fromEntries(supportedProfiles.map((profile) => [profile.id, profile.enabled])));
      void loadCharacterPublicationGaps(sortedProfiles).then(setGaps);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Chargement de l’orchestration impossible");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const saveGlobalSettings = async () => {
    setSaving(true);
    try {
      const updated = saveGameplaySettings({
        TIMEOUT_SECONDS: gameplay.TIMEOUT_SECONDS,
        SHOW_QUESTIONNAIRE: gameplay.SHOW_QUESTIONNAIRE,
        QUESTIONNAIRE_MODE: gameplay.QUESTIONNAIRE_MODE,
        VOICE_HANDS_FREE: gameplay.VOICE_HANDS_FREE,
        VOICE_INCREMENTAL_OUTPUT: gameplay.VOICE_INCREMENTAL_OUTPUT,
        VOICE_STREAMED_LLM: gameplay.VOICE_STREAMED_LLM,
        CALL_SHORTCUT_AFTER_EXCHANGES: normalizeCallShortcutExchanges(gameplay.CALL_SHORTCUT_AFTER_EXCHANGES),
        CALL_FAREWELL_PHRASES: normalizeCallFarewellPhrases(gameplay.CALL_FAREWELL_PHRASES),
        SPEECH_PACE: normalizeSpeechPace(gameplay.SPEECH_PACE),
      });
      await saveGameplaySettingsToDB(updated);
      setGameplay(updated);
      setSavedGameplay(updated);
      toast.success("Réglages globaux enregistrés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  const saveCharacters = async () => {
    const changed = profiles.filter((profile) => savedActivation[profile.id] !== profile.enabled);
    if (!changed.length) return;
    setSaving(true);
    try {
      await Promise.all(changed.map((profile) => updateCharacterRuntimeActivation(profile.id, profile.enabled)));
      setSavedActivation(Object.fromEntries(profiles.map((profile) => [profile.id, profile.enabled])));
      toast.success("Personnages actifs enregistrés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  const globalChanged = gameplay.TIMEOUT_SECONDS !== savedGameplay.TIMEOUT_SECONDS
    || gameplay.SHOW_QUESTIONNAIRE !== savedGameplay.SHOW_QUESTIONNAIRE
    || gameplay.QUESTIONNAIRE_MODE !== savedGameplay.QUESTIONNAIRE_MODE
    || gameplay.VOICE_INCREMENTAL_OUTPUT !== savedGameplay.VOICE_INCREMENTAL_OUTPUT
    || gameplay.VOICE_STREAMED_LLM !== savedGameplay.VOICE_STREAMED_LLM
    || gameplay.CALL_SHORTCUT_AFTER_EXCHANGES !== savedGameplay.CALL_SHORTCUT_AFTER_EXCHANGES
    || JSON.stringify(gameplay.CALL_FAREWELL_PHRASES) !== JSON.stringify(savedGameplay.CALL_FAREWELL_PHRASES)
    || JSON.stringify(gameplay.SPEECH_PACE) !== JSON.stringify(savedGameplay.SPEECH_PACE)
    || JSON.stringify(gameplay.VOICE_HANDS_FREE) !== JSON.stringify(savedGameplay.VOICE_HANDS_FREE);
  const voice = gameplay.VOICE_HANDS_FREE;
  const setVoice = (patch: Partial<HandsFreeVoiceSettings>) =>
    setGameplay((current) => ({ ...current, VOICE_HANDS_FREE: { ...current.VOICE_HANDS_FREE, ...patch } }));
  const activationChanged = profiles.some((profile) => savedActivation[profile.id] !== profile.enabled);

  useUnsavedChanges({
    dirty: globalChanged, label: "Orchestration : déroulement et voix", saving, save: saveGlobalSettings,
    // The save writes the local cache before the database: restore it when the draft is dropped.
    discard: () => saveGameplaySettings(savedGameplay),
  });
  useUnsavedChanges({ dirty: activationChanged, label: "Orchestration : personnages actifs", saving, save: saveCharacters });

  if (loading) return <p className="text-sm text-muted-foreground">Chargement de l’orchestration…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">🧭 Orchestration de l’expérience</h2>
          <p className="text-sm text-muted-foreground">
            Étapes, durée et personnages disponibles pour toute nouvelle session. Les sessions déjà ouvertes conservent leur état.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => confirmLeave(() => void load())}>
          <RefreshCw className="mr-1 h-3.5 w-3.5" />Actualiser
        </Button>
      </div>

      <section className="space-y-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <h3 className="font-semibold">Déroulement global</h3>
              <p className="text-xs text-muted-foreground">
                La durée borne la conversation. Le questionnaire est une étape de fin indépendante et peut être désactivé pour les démonstrations.
              </p>
            </div>
          </div>
          <SaveButton dirty={globalChanged} saving={saving} onClick={() => void saveGlobalSettings()} />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Durée maximale de session</span>
            <span className="font-mono">{formatDuration(gameplay.TIMEOUT_SECONDS)} min:sec ({gameplay.TIMEOUT_SECONDS}s)</span>
          </div>
          <Slider
            value={[gameplay.TIMEOUT_SECONDS]}
            min={MIN_SESSION_DURATION_SECONDS}
            max={MAX_SESSION_DURATION_SECONDS}
            step={30}
            onValueChange={([value]) => setGameplay((current) => ({ ...current, TIMEOUT_SECONDS: value }))}
            aria-label="Durée maximale de session"
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
          <div>
            <label htmlFor="call-shortcut-exchanges" className="text-sm font-medium">Échanges avant le raccourci d’appel</label>
            <p className="text-xs text-muted-foreground">
              Après ce nombre d’échanges complets dans l’appel en cours (une phrase du joueur et la réponse entendue jusqu’au bout),
              les personnages pas encore appelés dans la session apparaissent en haut à gauche de l’écran d’appel. De {CALL_SHORTCUT_MIN_EXCHANGES} à {CALL_SHORTCUT_MAX_EXCHANGES} ; lu au démarrage de chaque session.
            </p>
          </div>
          <input
            id="call-shortcut-exchanges"
            type="number"
            inputMode="numeric"
            min={CALL_SHORTCUT_MIN_EXCHANGES}
            max={CALL_SHORTCUT_MAX_EXCHANGES}
            step={1}
            value={gameplay.CALL_SHORTCUT_AFTER_EXCHANGES}
            onChange={(event) => setGameplay((current) => ({ ...current, CALL_SHORTCUT_AFTER_EXCHANGES: normalizeCallShortcutExchanges(event.target.value) }))}
            className="w-20 rounded-md border bg-background p-2 text-right text-sm"
          />
        </div>

        <div className="space-y-2 rounded-md bg-muted/40 p-3">
          <label htmlFor="call-farewell-phrases" className="text-sm font-medium">Formules d’au revoir</label>
          <p className="text-xs text-muted-foreground">
            Une formule par ligne. À la fin d’un appel par « Terminer l’appel » ou par le raccourci, la dernière phrase du joueur est
            comparée à cette liste (sans tenir compte des majuscules, des accents ni de la ponctuation, n’importe où dans la phrase).
            Sans formule, le départ est noté sans au revoir : au rappel du même personnage dans la session, il le relève avec ses mots.
            Le chrono épuisé, un rechargement ou une coupure réseau ne comptent jamais. Liste vide = liste par défaut ; lue au démarrage de chaque session.
          </p>
          <textarea
            id="call-farewell-phrases"
            rows={6}
            value={gameplay.CALL_FAREWELL_PHRASES.join("\n")}
            onChange={(event) => setGameplay((current) => ({ ...current, CALL_FAREWELL_PHRASES: event.target.value.split("\n") }))}
            className="w-full rounded-md border bg-background p-2 text-sm"
          />
        </div>

        <SpeechPaceFields
          value={gameplay.SPEECH_PACE}
          onChange={(SPEECH_PACE) => setGameplay((current) => ({ ...current, SPEECH_PACE }))}
        />

        <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
          <div>
            <p className="text-sm font-medium">Questionnaire en fin d’expérience</p>
            <p className="text-xs text-muted-foreground">
              Désactivé, le bouton de l’écran de fin conduit directement aux remerciements et aucune réponse n’est demandée.
            </p>
          </div>
          <Switch
            checked={gameplay.SHOW_QUESTIONNAIRE}
            onCheckedChange={(checked) => setGameplay((current) => ({ ...current, SHOW_QUESTIONNAIRE: checked }))}
            aria-label="Afficher le questionnaire final"
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
          <div>
            <p className="text-sm font-medium">Questionnaire conversationnel (à la voix)</p>
            <p className="text-xs text-muted-foreground">
              Activé, le questionnaire final devient un échange court : une dimension à la fois, réponse à la voix ou au clavier, une relance au plus, note confirmée. Désactivé, le formulaire PRD4 reste affiché.
            </p>
          </div>
          <Switch
            checked={gameplay.QUESTIONNAIRE_MODE === "conversational"}
            disabled={!gameplay.SHOW_QUESTIONNAIRE}
            onCheckedChange={(checked) => setGameplay((current) => ({ ...current, QUESTIONNAIRE_MODE: checked ? "conversational" : "prd4" }))}
            aria-label="Questionnaire conversationnel"
          />
        </div>
      </section>

      <NewsletterSettingsPanel />

      <section className="space-y-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AudioLines className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <h3 className="font-semibold">Conversation vocale mains libres</h3>
              <p className="text-xs text-muted-foreground">
                Le joueur active le micro une seule fois, puis parle librement : le personnage répond après un court silence et peut être interrompu. Désactivé, l’appel reste en « appuyer pour parler ».
              </p>
            </div>
          </div>
          <SaveButton dirty={globalChanged} saving={saving} onClick={() => void saveGlobalSettings()} />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
          <div>
            <p className="text-sm font-medium">Micro toujours à l’écoute</p>
            <p className="text-xs text-muted-foreground">Plus besoin d’appuyer pour parler ni pour finir sa phrase.</p>
          </div>
          <Switch checked={voice.enabled} onCheckedChange={(checked) => setVoice({ enabled: checked })} aria-label="Conversation mains libres" />
        </div>

        <div className={voice.enabled ? "space-y-4" : "pointer-events-none space-y-4 opacity-50"}>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Silence avant la réponse</span>
              <span className="font-mono">{voice.endOfSpeechMs} ms</span>
            </div>
            <Slider value={[voice.endOfSpeechMs]} min={END_OF_SPEECH_MIN_MS} max={END_OF_SPEECH_MAX_MS} step={50}
              onValueChange={([value]) => setVoice({ endOfSpeechMs: value })} aria-label="Silence avant la réponse" />
            <p className="text-xs text-muted-foreground">Compté après le dernier mot reconnu, ou après la fin réelle de la voix (réglage de test « Silence compté depuis »). Conseillé : 700–1000 ms. Sous 500 ms, le personnage coupe souvent les gens qui respirent entre deux phrases.</p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Attente en plus si le joueur hésite</span>
              <span className="font-mono">+{voice.hesitationExtraMs} ms</span>
            </div>
            <Slider value={[voice.hesitationExtraMs]} min={0} max={HESITATION_EXTRA_MAX_MS} step={50}
              onValueChange={([value]) => setVoice({ hesitationExtraMs: value })} aria-label="Attente en plus si hésitation" />
            <p className="text-xs text-muted-foreground">Ajoutée quand la phrase semble inachevée (« euh », « et », « parce que », virgule…). Évite que le personnage réponde pendant une hésitation.</p>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
            <div>
              <p className="text-sm font-medium">Le joueur peut couper la parole</p>
              <p className="text-xs text-muted-foreground">Quand le joueur parle pendant que le personnage répond, la voix s’arrête et le joueur reprend la main.</p>
            </div>
            <Switch checked={voice.bargeInEnabled} onCheckedChange={(checked) => setVoice({ bargeInEnabled: checked })} aria-label="Interruption du personnage" />
          </div>

          <div className={voice.bargeInEnabled ? "space-y-2" : "pointer-events-none space-y-2 opacity-50"}>
            <div className="flex justify-between text-sm">
              <span>Mots nécessaires pour interrompre</span>
              <span className="font-mono">{voice.bargeInMinWords}</span>
            </div>
            <Slider value={[voice.bargeInMinWords]} min={BARGE_IN_MIN_WORDS_MIN} max={BARGE_IN_MIN_WORDS_MAX} step={1}
              onValueChange={([value]) => setVoice({ bargeInMinWords: value })} aria-label="Mots nécessaires pour interrompre" />
            <p className="text-xs text-muted-foreground">Conseillé : 2. À 1, une toux ou un « oui » suffit à couper. Avec haut-parleurs sans casque, monter à 3 si le personnage se coupe tout seul.</p>
          </div>
        </div>

        <TestSettingsFold testId="test-settings-hands-free">
          <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
            <div>
              <p className="text-sm font-medium">Voix Gradium pendant la génération<TestSettingState state="en mesure" /></p>
              <p className="text-xs text-muted-foreground">Avec Gradium, la voix commence pendant que le texte s’écrit ; la mémoire retient ce qui a été entendu avant une interruption.</p>
            </div>
            <Switch checked={gameplay.VOICE_INCREMENTAL_OUTPUT} onCheckedChange={checked => setGameplay(current => ({ ...current, VOICE_INCREMENTAL_OUTPUT: checked }))} aria-label="Sortie vocale progressive" />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 p-3">
            <div>
              <p className="text-sm font-medium">Voix seule : parler dès la première phrase<TestSettingState state="en mesure" /></p>
              <p className="text-xs text-muted-foreground">Avec ElevenLabs et les autres voix hors Gradium, la première phrase part à la voix dès qu’elle est écrite au lieu d’attendre la réponse entière. Pris en compte au tour suivant.</p>
            </div>
            <Switch checked={gameplay.VOICE_STREAMED_LLM} onCheckedChange={checked => setGameplay(current => ({ ...current, VOICE_STREAMED_LLM: checked }))} aria-label="Voix seule : réponse parlée en cours de génération" />
          </div>

          <div className={voice.enabled ? "space-y-2" : "pointer-events-none space-y-2 opacity-50"}>
            <label htmlFor="interruption-strategy" className="text-sm">Détection d'interruption<TestSettingState state="en mesure" /></label>
            <select id="interruption-strategy" className="block rounded-md border bg-background p-2 text-sm" value={voice.interruptionStrategy ?? "text"}
              onChange={event => setVoice({ interruptionStrategy: event.target.value === "acoustic_confirmed" ? "acoustic_confirmed" : "text" })}>
              <option value="text">Paroles reconnues</option><option value="acoustic_confirmed">Voix candidate puis parole confirmée</option>
            </select>
            <p className="text-xs text-muted-foreground">« Voix candidate » coupe le personnage dès qu’une voix est entendue puis confirmée, seulement avec la voix Gradium pendant la génération et l’annulation d’écho ; sinon Ava attend des paroles reconnues.</p>
          </div>

          <div className={voice.enabled ? "space-y-2" : "pointer-events-none space-y-2 opacity-50"}>
            <label htmlFor="end-of-speech-from" className="text-sm">Silence compté depuis<TestSettingState state="en mesure" /></label>
            <select id="end-of-speech-from" className="block rounded-md border bg-background p-2 text-sm" value={voice.endOfSpeechFrom ?? "words"}
              onChange={event => setVoice({ endOfSpeechFrom: event.target.value === "voice" ? "voice" : "words" })}>
              <option value="words">Le dernier mot reconnu (actuel)</option><option value="voice">La fin réelle de la voix</option>
            </select>
            <p className="text-xs text-muted-foreground">« La fin réelle de la voix » : le « Silence avant la réponse » se compte dès que la voix du joueur s’arrête, et non plus quand ses derniers mots s’affichent, environ 0,4 s plus tard. Une courte pause au milieu d’une phrase ne lance plus le tour. Repli automatique sur le dernier mot reconnu si le micro n’entend pas la voix. Pris en compte à la phrase suivante.</p>
          </div>

          <div className={voice.enabled ? "space-y-2" : "pointer-events-none space-y-2 opacity-50"}>
            <label htmlFor="soft-interrupt-ms" className="text-sm">Interruption douce (fin de phrase, en ms)<TestSettingState state="en mesure" /></label>
            <input id="soft-interrupt-ms" type="number" min={0} max={SOFT_INTERRUPT_MAX_MS} step={100} className="block w-32 rounded-md border bg-background p-2 text-sm"
              value={voice.softInterruptMs ?? 0}
              onChange={event => setVoice({ softInterruptMs: Math.min(SOFT_INTERRUPT_MAX_MS, Math.max(0, Math.round(Number(event.target.value) || 0))) })} />
            <p className="text-xs text-muted-foreground">0 = arrêt net (actuel). Au-delà : quand le joueur coupe la parole, le personnage finit la phrase qu’il est en train de dire, au plus ce délai, puis la voix s’éteint en fondu ; les phrases suivantes sont abandonnées. Voix seule avec ElevenLabs ou un autre moteur hors Gradium incrémental ; avatars vidéo inchangés. Conseillé pour l’essai : 2000. Pris en compte à la prochaine coupure.</p>
          </div>
        </TestSettingsFold>

        <p className="text-xs text-muted-foreground" data-testid="player-transcript-note">
          À savoir : la parole du joueur s’affiche en direct puis après envoi ; le personnage répond à la voix, sans sous-titres. Ce comportement est fixe.
        </p>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <UsersRound className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <h3 className="font-semibold">Personnages actifs</h3>
              <p className="text-xs text-muted-foreground">
                Max et Emma ouvrent l’appel dès qu’ils sont activés ici. La checklist de Réglages personnages affine voix et ouverture, elle ne verrouille plus le sélecteur.
              </p>
            </div>
          </div>
          <SaveButton dirty={activationChanged} saving={saving} onClick={() => void saveCharacters()} />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {profiles.map((profile) => (
              <div key={profile.id} className="flex items-center justify-between gap-4 rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">{profile.display_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {profile.character_key === "max"
                      ? "Disponible à l’entrée et comme retour de conversation"
                      : "Disponible à l’entrée et comme destination de passage"}
                  </p>
                {(() => {
                  const missing = gaps[profile.character_key];
                  const blocked = !profile.enabled && (missing === undefined || missing === null || missing.length > 0);
                  return blocked ? (
                    <p className="text-xs text-amber-300/90" data-testid={`activation-gap-${profile.character_key}`}>
                      {missing === undefined ? "Vérification en cours…" : missing === null
                        ? "Contrôles illisibles : activation fermée."
                        : `Manque : ${missing.join(", ")}`}
                    </p>
                  ) : null;
                })()}
                </div>
                <Switch
                  disabled={!profile.enabled && !(gaps[profile.character_key]?.length === 0)}
                  checked={profile.enabled}
                  onCheckedChange={(checked) => setProfiles((current) => current.map((candidate) =>
                    candidate.id === profile.id ? { ...candidate, enabled: checked } : candidate
                  ))}
                  aria-label={`${profile.display_name} actif dans l’expérience`}
                />
              </div>
            ))}
        </div>
      </section>

      <section className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">
        Prochaines variables utiles : personnage ou écran d’entrée, reprise de session, mode de clôture, variantes d’onboarding et limite globale de cinématiques. Elles seront ajoutées ici lorsqu’elles seront câblées au runtime.
      </section>
    </div>
  );
}
