import { useState } from "react";
import { Link } from "react-router-dom";
import { videoQuestionsEffect } from "@/components/admin/questionnaires/questionnaireText";
import { useQuestionsSettings } from "@/components/admin/questionnaires/useQuestionnaireSettings";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import type { SettingId } from "@/components/adminV2/facts";
import { Fold } from "@/components/adminV2/Levels";
import { ListInput, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { CONVERSATIONAL_DIMENSIONS } from "@/services/conversationalQuestionnaire";
import { DIMENSION_LABELS } from "@/services/conversationalQuestionnaireFlow";
import { VIDEO_QUESTIONS_DIMENSION } from "@/services/questionnaireVideoQuestions";
import { defaultQuestionnaireQuestionsSettings, MAX_VIDEO_QUESTIONS, type QuestionnaireQuestionsSettings } from "@/services/settingsService";
import type { ConversationalDimensionKey } from "@/types";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { SettingsTop } from "./SettingsTop";
import { plural } from "./words";

const DEFAULTS = defaultQuestionnaireQuestionsSettings();
const slug = (key: ConversationalDimensionKey) => key.replace("_", "-");

/** The questions asked to the players of this environment. */
export function QuestionsView() {
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<QuestionnaireQuestionsSettings>("ava_questionnaire_questions", names));
  const { environmentId, draft, saved, setDraft, reading, error, reload } = useQuestionsSettings({ saveChanged, check: checkSettingsReadable });
  useHoldPage(reading);
  const { confirm, dialog } = useConfirm();
  const value = draft ?? DEFAULTS;
  const form = useSettingForm({ value, saved: saved ?? value, setValue: (update) => setDraft((current) => (current ? update(current) : current)), names });
  const rewritten = CONVERSATIONAL_DIMENSIONS.filter((key) => value.questions[key] !== DEFAULTS.questions[key]);

  const restore = async () => {
    const agreed = await confirm({
      title: `Remplacer ${plural(rewritten.length, "question principale", "questions principales")} par le texte d’origine ?`,
      text: `${rewritten.map((key) => DIMENSION_LABELS[key]).join(", ")}. Les questions complémentaires ne changent pas. Rien n’est enregistré avant « Enregistrer ».`,
      action: "Remplacer",
    });
    if (agreed) setDraft((current) => (current ? { ...current, questions: { ...DEFAULTS.questions } } : current));
  };

  return (
    <div className="adm2-stack" data-testid="questions-view">
      {dialog}
      <ChangesInBar form={form} disabled={!draft} />
      <SettingsTop what="Questions" environmentId={environmentId} error={error} shown={draft !== null} reload={reload} help={
        <>Une question complémentaire n’est pas une relance : elle peut partir quand la réponse est courte. Le modèle choisit dans votre liste (ou rien) et le texte est envoyé tel quel.
          Si l’information essentielle de l’étape manque, la relance habituelle passe avant. Au plus une question en plus par étape, sauf pour les vidéos vues.</>
      }>
        <button type="button" className="adm2-button" disabled={!draft || rewritten.length === 0} onClick={() => void restore()}>Questions principales par défaut</button>
      </SettingsTop>
      {draft ? (
        <>
          <p className="adm2-notice adm2-notice-plain">
            Ces questions sont posées telles quelles aux vrais joueurs. Une question réécrite en français perd ses traductions : les autres langues la montrent en français jusqu’à sa nouvelle traduction.{" "}
            <Link className="adm2-link" to={adminV2TabPath("locales")}>Traduire les questions</Link>
          </p>
          <div className="adm2-cards">
            <SettingCard title="Réponses courtes">
              <SettingField form={form} id="questionnaires-reponse-courte" path={["shortAnswerMaxWords"]} />
              <p className="adm2-help">{value.shortAnswerMaxWords === 0 ? "0 : jamais de question complémentaire." : `Une réponse de ${plural(value.shortAnswerMaxWords, "mot")} ou moins peut recevoir une question complémentaire. 0 = jamais.`}</p>
            </SettingCard>
            <SettingCard title="Vidéos vues" help={
              <>Posées à l’étape « {DIMENSION_LABELS[VIDEO_QUESTIONS_DIMENSION]} », seulement sur des vidéos vraiment vues ; chacune peut être passée. Une vidéo est douteuse si elle a reçu une mauvaise note en mode test,
                si elle a été coupée avant la fin ou si l’app hésitait en la choisissant. Sans vidéo vue, vos questions qui parlent de vidéos ne sont pas posées non plus.</>
            }>
              <SettingField form={form} id="questionnaires-questions-videos" path={["videoQuestions"]} />
              <p role="status" className="adm2-help">{videoQuestionsEffect(value.videoQuestions)}</p>
              <Fold title="Voir l’effet de chaque position">
                <ol className="adm2-lines">{Array.from({ length: MAX_VIDEO_QUESTIONS + 1 }, (_, count) => <li key={count}><strong>{count}</strong> · {videoQuestionsEffect(count)}</li>)}</ol>
              </Fold>
            </SettingCard>
            {CONVERSATIONAL_DIMENSIONS.map((key, index) => (
              <SettingCard key={key} title={`${index + 1}. ${DIMENSION_LABELS[key]}`}>
                <SettingField form={form} id={`questionnaires-question-${slug(key)}` as SettingId} path={["questions", key]} within={DIMENSION_LABELS[key]} rows={3} />
                {form.changed(["questions", key]) ? <p role="status" className="adm2-help">{value.questions[key].trim() ? "Question modifiée : à retraduire dans Langues après l’enregistrement." : "Vide : la question d’origine sera remise à l’enregistrement."}</p> : null}
                <SettingField form={form} id={`questionnaires-complementaires-${slug(key)}` as SettingId} path={["complementary", key]} within={DIMENSION_LABELS[key]}>
                  {({ value: list, ...field }) => <ListInput {...field} value={(list as string[] | undefined) ?? []} />}
                </SettingField>
                {value.complementary[key].length === 0 ? <p className="adm2-help">Aucune : rien ne change pour cette étape.</p> : null}
              </SettingCard>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
