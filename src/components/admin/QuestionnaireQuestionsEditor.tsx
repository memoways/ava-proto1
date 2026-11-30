import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { CONVERSATIONAL_DIMENSIONS } from "@/services/conversationalQuestionnaire";
import { DIMENSION_LABELS } from "@/services/conversationalQuestionnaireFlow";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  defaultQuestionnaireQuestionsSettings,
  loadQuestionnaireQuestionsSettingsFromDB,
  MAX_COMPLEMENTARY_PER_DIMENSION,
  MAX_SHORT_ANSWER_WORDS,
  mergeQuestionnaireQuestionsSettings,
  saveQuestionnaireQuestionsSettingsToDB,
  type QuestionnaireQuestionsSettings,
} from "@/services/settingsService";
import type { ConversationalDimensionKey } from "@/types";

/** Text as typed: complementary questions one per line, normalised only on save. */
interface Draft {
  questions: Record<ConversationalDimensionKey, string>;
  complementary: Record<ConversationalDimensionKey, string>;
  words: string;
}

function toDraft(settings: QuestionnaireQuestionsSettings): Draft {
  return {
    questions: { ...settings.questions },
    complementary: Object.fromEntries(
      CONVERSATIONAL_DIMENSIONS.map((key) => [key, settings.complementary[key].join("\n")]),
    ) as Draft["complementary"],
    words: String(settings.shortAnswerMaxWords),
  };
}

function fromDraft(draft: Draft): QuestionnaireQuestionsSettings {
  const words = draft.words.trim() === "" ? undefined : Number(draft.words);
  return mergeQuestionnaireQuestionsSettings(defaultQuestionnaireQuestionsSettings(), {
    questions: draft.questions,
    complementary: Object.fromEntries(
      CONVERSATIONAL_DIMENSIONS.map((key) => [key, draft.complementary[key].split("\n")]),
    ) as QuestionnaireQuestionsSettings["complementary"],
    shortAnswerMaxWords: words,
  });
}

/** Admin › Données › Questionnaires › Questions (v2 lot 8). */
export default function QuestionnaireQuestionsEditor() {
  const { environmentId } = useAdminEnvironment();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setDraft(null);
    void loadQuestionnaireQuestionsSettingsFromDB().then((settings) => {
      if (!active) return;
      setDraft(toDraft(settings));
      setSaved(toDraft(settings));
    });
    return () => { active = false; };
  }, [environmentId]);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);

  async function save() {
    if (!draft) return false;
    setSaving(true);
    try {
      const settings = fromDraft(draft);
      await saveQuestionnaireQuestionsSettingsToDB(settings);
      setDraft(toDraft(settings));
      setSaved(toDraft(settings));
      toast.success("Questions enregistrées ✓");
      return true;
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({ dirty, label: "Questions du questionnaire", saving, save });

  if (!draft) return <p className="text-sm text-muted-foreground" role="status">Chargement des questions…</p>;

  const environment = ENVIRONMENTS.find((entry) => entry.id === environmentId)?.label ?? environmentId;

  return (
    <div className="space-y-4" data-testid="questionnaire-questions-editor">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-1 text-sm text-muted-foreground">
          <p>
            Environnement : <strong className="text-foreground">{environment}</strong>. Pris en compte à la prochaine
            ouverture du questionnaire.
          </p>
          <p>
            Une question complémentaire n'est pas une relance : elle peut partir quand la réponse est courte. Le modèle
            choisit dans votre liste (ou rien) et le texte est envoyé tel quel. Si l'information essentielle de l'étape
            manque, la relance habituelle passe avant. Au plus une question en plus par étape.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setDraft({ ...draft, questions: { ...defaultQuestionnaireQuestionsSettings().questions } })}
          >
            Questions principales par défaut
          </Button>
          <SaveButton dirty={dirty} saving={saving} onClick={() => void save()} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="questionnaire-short-words">Réponse courte : au plus</Label>
        <Input
          id="questionnaire-short-words"
          type="number"
          min={0}
          max={MAX_SHORT_ANSWER_WORDS}
          className="w-20"
          value={draft.words}
          onChange={(event) => setDraft({ ...draft, words: event.target.value })}
        />
        <span className="text-sm text-muted-foreground">mots (0 = jamais de complémentaire)</span>
      </div>

      {CONVERSATIONAL_DIMENSIONS.map((key, index) => (
        <fieldset key={key} className="space-y-3 rounded-lg border p-4">
          <legend className="px-1 font-semibold">{index + 1}. {DIMENSION_LABELS[key]}</legend>
          <div className="space-y-1">
            <Label htmlFor={`question-${key}`}>Question principale</Label>
            <Textarea
              id={`question-${key}`}
              rows={2}
              value={draft.questions[key]}
              onChange={(event) => setDraft({ ...draft, questions: { ...draft.questions, [key]: event.target.value } })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`complementary-${key}`}>
              Questions complémentaires (une par ligne, {MAX_COMPLEMENTARY_PER_DIMENSION} au plus)
            </Label>
            <Textarea
              id={`complementary-${key}`}
              rows={4}
              placeholder="Aucune : rien ne change pour cette étape."
              value={draft.complementary[key]}
              onChange={(event) => setDraft({ ...draft, complementary: { ...draft.complementary, [key]: event.target.value } })}
            />
          </div>
        </fieldset>
      ))}
    </div>
  );
}
