import type { ReactNode } from "react";
import { CALL_MODE_LABELS } from "@/components/admin/questionnaires/questionnaireText";
import { useFrenchReading } from "@/components/admin/questionnaires/useFrenchReading";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { CONVERSATIONAL_DIMENSIONS, GLOBAL_OPINION_LABEL, globalOpinionText } from "@/services/conversationalQuestionnaire";
import { meaningfulText } from "@/services/conversationalQuestionnaireAggregate";
import { DIMENSION_LABELS } from "@/services/conversationalQuestionnaireFlow";
import { DEFAULT_LOCALE } from "@/services/locale/locales";
import { formatUsd } from "@/services/locale/translationDrafts";
import type { ConversationalDimensionKey, QuestionnaireConversationalData } from "@/types";
import { AnswersRadar } from "./AnswersRadar";
import { deviceName, localeName, plural, scoreText } from "./words";

/** What the person said, theme by theme, with its reading in French when it was given in another language. */
export function AnswerText({ data, locale, sessionId, confirm }: { data: QuestionnaireConversationalData; locale?: string | null; sessionId: string; confirm: Confirm }) {
  const { french, busy, foreign, missing, estimate, askAndTranslate } = useFrenchReading({ data, locale, sessionId });
  const context = data.session_context;
  const values: Partial<Record<ConversationalDimensionKey, number | null>> = {};
  for (const key of CONVERSATIONAL_DIMENSIONS) values[key] = data.dimensions[key]?.score ?? null;
  const read = (id: string): ReactNode => {
    const text = french.get(id);
    return text ? <p className="adm2-help" lang={DEFAULT_LOCALE}>FR : {text}</p> : null;
  };
  const summary = data.summary?.text?.trim();
  const opinion = meaningfulText(globalOpinionText(data.choices));
  return (
    <div className="adm2-stack">
      <p className="adm2-help">
        Conversationnel · {context?.device_class ? deviceName(context.device_class) : "appareil inconnu"}
        {context?.call_mode ? ` · ${CALL_MODE_LABELS[context.call_mode]}${context.avatar_fallback ? " (repli voix)" : ""}` : ""}
        {" · "}synthèse {data.summary?.edited_by_user ? "corrigée par la personne" : "non modifiée"}
        {foreign && locale ? ` · langue de la personne : ${localeName(locale)}` : ""}
      </p>
      {foreign ? (
        <div className="adm2-notice adm2-notice-plain adm2-line">
          <span>Les réponses restent dans la langue de la personne ; la traduction est une aide de lecture.</span>
          {missing.length === 0 ? <span className="adm2-tag adm2-tag-ok">Lu en français</span> : (
            <button type="button" className="adm2-button" disabled={busy || !estimate.allowed} onClick={() => void askAndTranslate(confirm)}>
              {busy ? "Traduction en cours…" : `Lire en français (${plural(missing.length, "texte")}, coût estimé ${formatUsd(estimate.costUsd)})`}
            </button>
          )}
          {!estimate.allowed && missing.length > 0 ? <span role="alert">{estimate.reason}</span> : null}
        </div>
      ) : null}
      <div className="adm2-quest-top">
        <section className="adm2-card" aria-label="Notes par dimension"><h3>Notes par dimension</h3><AnswersRadar title="Notes par dimension" values={values} notRated="Non évalué" /></section>
        <section className="adm2-card" aria-label="Synthèse">
          <h3>Synthèse {summary ? `${data.summary?.edited_by_user ? "corrigée" : "validée"} par la personne` : ""}</h3>
          {summary ? <p className="adm2-quest-said">{summary}</p> : <p className="adm2-help">Pas de synthèse enregistrée.</p>}
        </section>
      </div>
      <section className="adm2-card" aria-label="Réponses par thème">
        {CONVERSATIONAL_DIMENSIONS.map((key) => {
          const dimension = data.dimensions[key];
          if (!dimension) return null;
          const answer = meaningfulText(dimension.answer);
          const more = meaningfulText(dimension.follow_up?.answer);
          const comment = meaningfulText(dimension.score_comment);
          if (!answer && !more && !comment && dimension.score === null) return null;
          return (
            <article key={key} className="adm2-quest-answer">
              <div className="adm2-line"><h3>{DIMENSION_LABELS[key]}</h3><span className="adm2-tag">{scoreText(dimension.score)}</span></div>
              {answer ? <><p className="adm2-help">{dimension.question}</p>{read(`dimensions.${key}.question`)}<p className="adm2-quest-said">« {answer} »</p>{read(`dimensions.${key}.answer`)}</> : null}
              {dimension.follow_up && more ? (
                <div className="adm2-quest-more">
                  <p className="adm2-help">{dimension.follow_up.question}</p>{read(`dimensions.${key}.follow_up.question`)}
                  <p className="adm2-quest-said">« {more} »</p>{read(`dimensions.${key}.follow_up.answer`)}
                </div>
              ) : null}
              {comment ? <p className="adm2-help">Sur la note : {comment}</p> : null}
              {read(`dimensions.${key}.score_comment`)}
            </article>
          );
        })}
        {opinion ? <article className="adm2-quest-answer"><h3>{GLOBAL_OPINION_LABEL}</h3><p className="adm2-quest-said">« {opinion} »</p>{read("choices.opinion")}</article> : null}
        {data.consent?.contact_email ? (
          <p className="adm2-help adm2-quest-answer">
            Contact : {data.consent.contact_email}{data.consent.opt_in_updates ? " · actualités" : ""}{data.consent.opt_in_feedback ? " · feedback détaillé" : ""}
          </p>
        ) : null}
      </section>
    </div>
  );
}
