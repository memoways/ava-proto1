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
import { ENVIRONMENTS } from "@/services/environmentContext";
import { SCORE_CONFIDENCE_THRESHOLD } from "@/services/conversationalQuestionnaireFlow";
import {
  DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL,
  DEFAULT_QUESTIONNAIRE_SCORE_MODEL,
  DEFAULT_QUESTIONNAIRE_SCORE_PROMPT,
  loadQuestionnaireScoreSettingsFromDB,
  saveQuestionnaireScoreSettingsToDB,
  type QuestionnaireScoreSettings,
} from "@/services/settingsService";

/** Admin › Données › Questionnaires › Note proposée: prompt, delay, main and fallback model. */
export default function QuestionnaireScoreEditor() {
  const { environmentId } = useAdminEnvironment();
  const [draft, setDraft] = useState<QuestionnaireScoreSettings | null>(null);
  const [saved, setSaved] = useState<QuestionnaireScoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setDraft(null);
    void loadQuestionnaireScoreSettingsFromDB().then((settings) => {
      if (!active) return;
      setDraft(settings);
      setSaved(settings);
    });
    return () => { active = false; };
  }, [environmentId]);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);

  async function save() {
    if (!draft) return false;
    setSaving(true);
    try {
      await saveQuestionnaireScoreSettingsToDB(draft);
      const reloaded = await loadQuestionnaireScoreSettingsFromDB();
      setDraft(reloaded);
      setSaved(reloaded);
      toast.success("Note proposée enregistrée ✓");
      return true;
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({ dirty, label: "Note proposée du questionnaire", saving, save });

  if (!draft) return <p className="text-sm text-muted-foreground" role="status">Chargement des réglages…</p>;

  const environment = ENVIRONMENTS.find((entry) => entry.id === environmentId)?.label ?? environmentId;

  return (
    <div className="space-y-4" data-testid="questionnaire-score-editor">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-1 text-sm text-muted-foreground">
          <p>
            Environnement : <strong className="text-foreground">{environment}</strong>. Pris en compte à la prochaine
            ouverture du questionnaire.
          </p>
          <p>
            Le modèle lit la réponse et propose une note, que la personne valide toujours. Si le modèle principal échoue
            (retiré d'OpenRouter, délai dépassé, sortie invalide), un seul essai est fait sur le modèle de secours ; si
            les deux échouent, aucune note n'est proposée et l'échec est visible dans Alertes. Une note n'est proposée
            qu'à partir d'une confiance de {SCORE_CONFIDENCE_THRESHOLD} (fixée dans le code).
          </p>
        </div>
        <SaveButton dirty={dirty} saving={saving} onClick={() => void save()} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="score-model">Modèle principal</Label>
          <Input
            id="score-model"
            value={draft.model}
            placeholder={DEFAULT_QUESTIONNAIRE_SCORE_MODEL}
            onChange={(event) => setDraft({ ...draft, model: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">Vide = {DEFAULT_QUESTIONNAIRE_SCORE_MODEL}</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="score-fallback-model">Modèle de secours</Label>
          <Input
            id="score-fallback-model"
            value={draft.fallbackModel}
            placeholder={DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL}
            onChange={(event) => setDraft({ ...draft, fallbackModel: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">Vide = {DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL} (autre fournisseur)</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="score-timeout">Délai par essai (ms)</Label>
          <Input
            id="score-timeout"
            type="number"
            min={1000}
            max={20000}
            step={500}
            value={draft.timeoutMs}
            onChange={(event) => setDraft({ ...draft, timeoutMs: Number(event.target.value) })}
          />
          <p className="text-xs text-muted-foreground">De 1000 à 20000. Au pire, la personne attend deux délais.</p>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <Label htmlFor="score-prompt">Consigne du modèle</Label>
          <Button type="button" size="sm" variant="ghost" onClick={() => setDraft({ ...draft, prompt: DEFAULT_QUESTIONNAIRE_SCORE_PROMPT })}>
            Consigne par défaut
          </Button>
        </div>
        <Textarea
          id="score-prompt"
          rows={14}
          value={draft.prompt}
          onChange={(event) => setDraft({ ...draft, prompt: event.target.value })}
        />
      </div>
    </div>
  );
}
