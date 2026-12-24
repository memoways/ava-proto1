import { useState } from "react";
import { useScoreSettings } from "@/components/admin/questionnaires/useQuestionnaireSettings";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { SCORE_CONFIDENCE_THRESHOLD } from "@/services/conversationalQuestionnaireFlow";
import {
  DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL, DEFAULT_QUESTIONNAIRE_SCORE_MODEL, DEFAULT_QUESTIONNAIRE_SCORE_PROMPT, type QuestionnaireScoreSettings,
} from "@/services/settingsService";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { SettingsTop } from "./SettingsTop";

const EMPTY: QuestionnaireScoreSettings = { prompt: "", timeoutMs: 0, model: "", fallbackModel: "" };

/** How a note is proposed after an answer. */
export function ScoreView() {
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<QuestionnaireScoreSettings>("ava_questionnaire_score_settings", names));
  const { environmentId, draft, saved, setDraft, reading, error, reload } = useScoreSettings({ saveChanged, check: checkSettingsReadable });
  useHoldPage(reading);
  const { confirm, dialog } = useConfirm();
  const value = draft ?? EMPTY;
  const form = useSettingForm({ value, saved: saved ?? value, setValue: (update) => setDraft((current) => (current ? update(current) : current)), names });

  const restore = async () => {
    const agreed = !value.prompt.trim() || await confirm({ title: "Remplacer la consigne par celle d’origine ?", text: "Le texte affiché est effacé. Rien n’est enregistré avant « Enregistrer ».", action: "Remplacer" });
    if (agreed) setDraft((current) => (current ? { ...current, prompt: DEFAULT_QUESTIONNAIRE_SCORE_PROMPT } : current));
  };

  return (
    <div className="adm2-stack" data-testid="score-view">
      {dialog}
      <ChangesInBar form={form} disabled={!draft} />
      <SettingsTop what="Note proposée" environmentId={environmentId} error={error} shown={draft !== null} reload={reload} help={
        <>Si le modèle principal échoue (retiré d’OpenRouter, délai dépassé, sortie invalide), un seul essai est fait sur le modèle de secours ; si les deux échouent, aucune note n’est proposée et l’échec est visible dans Alertes.</>
      } />
      <p className="adm2-notice adm2-notice-plain">
        Le modèle lit la réponse et propose une note, que la personne valide toujours. Une note n’est proposée qu’à partir d’une confiance de {String(SCORE_CONFIDENCE_THRESHOLD).replace(".", ",")} (fixée dans le code).
      </p>
      {draft ? (
        <Fold title="Modèles, délai et consigne de la note proposée" count={4} changed={form.count(["model"], ["fallbackModel"], ["timeoutMs"], ["prompt"])}>
          <div className="adm2-cards">
            <SettingCard title="Modèles et délai">
              <SettingField form={form} id="questionnaires-note-modele" path={["model"]} placeholder={DEFAULT_QUESTIONNAIRE_SCORE_MODEL} stacked />
              <p className="adm2-help">Vide = {DEFAULT_QUESTIONNAIRE_SCORE_MODEL}</p>
              <SettingField form={form} id="questionnaires-note-modele-secours" path={["fallbackModel"]} placeholder={DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL} stacked />
              <p className="adm2-help">Vide = {DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL} (autre fournisseur)</p>
              <SettingField form={form} id="questionnaires-note-delai" path={["timeoutMs"]} />
              <p className="adm2-help">Au pire, la personne attend {String((value.timeoutMs * 2) / 1000).replace(".", ",")} s (deux essais).</p>
            </SettingCard>
            <SettingCard title="Consigne">
              <SettingField form={form} id="questionnaires-note-consigne" path={["prompt"]} rows={14} />
              {value.prompt.trim() ? null : <p role="status" className="adm2-help">Vide : la consigne d’origine sera remise à l’enregistrement.</p>}
              <div className="adm2-actions adm2-actions-end">
                <button type="button" className="adm2-button" disabled={value.prompt === DEFAULT_QUESTIONNAIRE_SCORE_PROMPT} onClick={() => void restore()}>Consigne par défaut</button>
              </div>
            </SettingCard>
          </div>
        </Fold>
      ) : null}
    </div>
  );
}
