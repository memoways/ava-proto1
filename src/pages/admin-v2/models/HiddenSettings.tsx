import { useCallback, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { readAsGame, readStoredRows, storedObject, type StoredRow } from "@/components/admin/models/gameReading";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { FactRow } from "@/components/adminV2/SettingField";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { showValue, valueAt } from "@/components/adminV2/settingForm";
import { useRead } from "@/components/adminV2/useRead";
import { adminTabPath } from "@/services/adminNavigation";
import { getActiveEnvironment } from "@/services/environmentContext";
import {
  getGameplaySettings, getMaxPromptControlSettings, getQuestionnaireFollowUpSettings, getTTSSettings, getVideoTriggerSettings, normalizeNewsletterSettings,
} from "@/services/settingsService";
import { getGradiumSettings, getInworldSettings } from "@/services/tts/providerSettings";
import { getSpeechPerformanceSettings, SPEECH_PERFORMANCE_KEY } from "@/services/tts/speechPerformanceSettings";

type Stored = Record<string, unknown>;
const asGame = (key: string, read: () => unknown) => (stored: Stored) => readAsGame(key, stored, read);

/** Each object, read by the function the game itself uses. */
const OBJECTS: Record<string, { read: (stored: Stored) => unknown; fields: Partial<Record<SettingId, string>> }> = {
  ava_questionnaire_followup_settings: {
    read: asGame("ava_questionnaire_followup_settings", getQuestionnaireFollowUpSettings),
    fields: { "modeles-relance-consigne": "prompt", "modeles-relance-delai": "timeoutMs", "modeles-relance-modele": "model" },
  },
  ava_max_prompt_control_settings: {
    read: asGame("ava_max_prompt_control_settings", getMaxPromptControlSettings),
    fields: {
      "modeles-max-persona": "persona", "modeles-max-objectives": "objectives", "modeles-max-role-context": "roleContext", "modeles-max-long-term-memory": "longTermMemory",
      "modeles-max-response-style": "responseStyle", "modeles-max-allowed-knowledge-policy": "allowedKnowledgePolicy", "modeles-max-forbidden-assertions": "forbiddenAssertions",
      "modeles-max-forbidden-topics": "forbiddenTopics", "modeles-max-uncertainty-policy": "uncertaintyPolicy",
    },
  },
  ava_gameplay_settings: {
    read: asGame("ava_gameplay_settings", getGameplaySettings),
    fields: {
      "modeles-resume-frequence": "RAG_SUMMARY_EVERY_N_TURNS", "modeles-reecriture-question": "RAG_QUERY_REWRITE_ENABLED",
      "modeles-fournisseur-index": "RAG_EMBEDDING_PROVIDER", "modeles-video-attente": "VIDEO_PLACEHOLDER_DURATION",
    },
  },
  ava_video_trigger_settings: { read: asGame("ava_video_trigger_settings", getVideoTriggerSettings), fields: { "modeles-lien-ambiance": "AMBIANCE_LINK" } },
  ava_tts_settings: {
    read: asGame("ava_tts_settings", getTTSSettings),
    fields: { "modeles-eleven-format": "outputFormat", "modeles-eleven-langue": "languageCode", "modeles-eleven-nombres": "applyTextNormalization", "modeles-eleven-graine": "seed" },
  },
  ava_tts_settings_inworld: { read: asGame("ava_tts_settings_inworld", getInworldSettings), fields: { "modeles-inworld-voix-depart": "voiceId" } },
  ava_tts_settings_gradium: {
    read: asGame("ava_tts_settings_gradium", getGradiumSettings),
    fields: {
      "modeles-gradium-voix-depart": "voiceId", "modeles-gradium-depart-variabilite": "temp", "modeles-gradium-depart-fidelite": "cfgCoef", "modeles-gradium-depart-rythme": "paddingBonus",
      "modeles-gradium-depart-lecture": "rewriteRules", "modeles-gradium-depart-prononciation": "pronunciationId",
    },
  },
  [SPEECH_PERFORMANCE_KEY]: {
    read: asGame(SPEECH_PERFORMANCE_KEY, getSpeechPerformanceSettings),
    fields: { "modeles-gradium-balises": "gradiumTagsEnabled", "modeles-gradium-pauses": "gradiumPausesEnabled" },
  },
  ava_newsletter_settings: { read: normalizeNewsletterSettings, fields: { "modeles-newsletter-adresse": "SUBSCRIBE_URL" } },
};

interface Shown { id: SettingId; value: unknown; origin: string }
const IDS = Object.values(OBJECTS).flatMap(({ fields }) => Object.keys(fields) as SettingId[]);
export const HIDDEN_COUNT = IDS.length;
const isUsed = (id: SettingId) => settingFact(id).help.startsWith("Utilisé");

function originOf(rows: readonly StoredRow[], key: string, field: string): string {
  const holds = (environment: string) => rows.some((row) => row.key === key && row.environment_id === environment && valueAt(row.value, [field]) !== undefined);
  const active = getActiveEnvironment();
  return holds(active) ? "Enregistré dans cet environnement" : holds("prod") ? "Enregistré en production" : "Valeur du code, jamais enregistrée";
}

async function readHidden(): Promise<Shown[]> {
  const rows = await readStoredRows(Object.keys(OBJECTS));
  return Object.entries(OBJECTS).flatMap(([key, { read, fields }]) => {
    const value = read(storedObject(rows, key));
    return Object.entries(fields).map(([id, field]) => ({ id: id as SettingId, value: valueAt(value, [field]), origin: originOf(rows, key, field) }));
  });
}

const WORDS: Partial<Record<SettingId, (value: unknown) => string | null>> = {
  "modeles-relance-modele": (value) => (value ? null : "Le modèle des personnages"),
  "modeles-resume-frequence": (value) => (value === 0 ? "Jamais" : null),
  "modeles-lien-ambiance": (value) => (value === true ? "Oui" : "Non"),
  "modeles-gradium-pauses": (value) => (value === true ? "Oui" : "Non"),
};

function Value({ id, value }: { id: SettingId; value: unknown }): ReactNode {
  const text = WORDS[id]?.(value) ?? `${showValue(value)}${settingFact(id).unit ? ` ${settingFact(id).unit}` : ""}`;
  if (text.length <= 80) return <span className="adm2-text-source">{text}</span>;
  return (
    <details className="adm2-opened">
      <summary>Lire le texte ({text.length.toLocaleString("fr-CH")} caractères)</summary>
      <p className="adm2-pre adm2-text-source" tabIndex={0}>{text}</p>
    </details>
  );
}

/** Settings of the game that no screen of the current admin shows: read here, changed nowhere. */
export function HiddenSettings() {
  const { value, error, reload } = useRead(useCallback(readHidden, []));
  const card = (title: string, text: string, ids: SettingId[]) => (
    <SettingCard title={title}>
      <p className="adm2-help">{ids.length} réglages. {text}</p>
      {ids.map((id) => {
        const shown = value?.find((one) => one.id === id);
        return (
          <FactRow key={id} id={id} group stacked={typeof shown?.value === "string" && shown.value.length > 80}>
            {() => (error ? <span>Non lu</span> : !shown ? <span>…</span> : (
              <div>
                <Value id={id} value={shown.value} />
                <p className="adm2-help">{shown.origin}{id === "modeles-lien-ambiance" ? <> · <Link className="adm2-link" to={adminTabPath("video-triggers")}>voir Cinématiques</Link></> : null}</p>
              </div>
            ))}
          </FactRow>
        );
      })}
    </SettingCard>
  );
  return (
    <div className="adm2-stack" data-testid="hidden-settings">
      <p className="adm2-notice adm2-notice-plain">Ces réglages existent dans le jeu, sans écran pour les changer. Ici, on les voit seulement.</p>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">Réglages non lus ({error}). <button type="button" className="adm2-button" onClick={reload}>Réessayer</button></p> : null}
      <div className="adm2-cards">
        {card("Utilisés par le jeu", "Ils changent ce que vit le joueur.", IDS.filter(isUsed))}
        {card("Sans effet aujourd’hui", "Le jeu ne les lit plus, ou n’en tient pas compte.", IDS.filter((id) => !isUsed(id)))}
      </div>
    </div>
  );
}
