/**
 * Conversational questionnaire — final validation (lot 3).
 *
 * Summary per dimension, every text editable; a score changes only after the
 * participant opens « Modifier la note » and taps a pastille. Radar of the
 * scores on the five radar axes (not-rated ones listed apart, never at 0).
 * Consent to keep the transcript (never the audio) was given on the welcome
 * screen; email and opt-ins are optional. Answers are already saved step by
 * step (status « En cours »); « Valider et envoyer » marks them « Complété »
 * with the corrected texts.
 *
 * Phone (lot 4): compact radar, dimension cards folded to a summary line (one
 * tap opens the editor), « Valider et envoyer » docked at the bottom.
 */
import { useMemo, useState } from "react";
import { useUiText } from "@/services/locale";
import type {
  ConversationalDimensionKey,
  ConversationalQuickChoices,
  ConversationalScore,
  ConversationalSessionContext,
  DimensionAnswer,
  QuestionnaireConversationalData,
} from "@/types";
import {
  CONVERSATIONAL_DIMENSIONS,
  RADAR_DIMENSIONS,
} from "@/services/conversationalQuestionnaire";
import { playerDimensionLabel } from "@/services/conversationalQuestionnaireFlow";
import {
  buildFinalQuestionnaire,
  changeScore,
  editDimensionText,
  isValidEmail,
  reviewBlockers,
  startReview,
  type EditableField,
  type ReviewState,
} from "@/services/conversationalQuestionnaireReview";
import ConversationalRadar from "@/components/questionnaire/ConversationalRadar";
import type { QuestionnaireLayout } from "@/services/conversationalQuestionnaireLayout";
import { cn } from "@/lib/utils";
import QuestionnaireActionBar from "./QuestionnaireActionBar";

interface Props {
  dimensions: Record<ConversationalDimensionKey, DimensionAnswer>;
  sessionContext: ConversationalSessionContext;
  onSave: (data: QuestionnaireConversationalData) => void | Promise<void>;
  submitting?: boolean;
  layout?: QuestionnaireLayout;
  /** When the questionnaire opened (ISO), kept in the final payload. */
  startedAt?: string;
  /** Quick choices of steps 0, 6 and 7, sent as given. */
  choices?: ConversationalQuickChoices;
}

const textareaClass =
  "min-h-[72px] w-full rounded-md border border-border bg-secondary px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none";
const linkButton = "min-h-11 text-sm text-primary underline-offset-4 hover:underline";

function ScoreEditor({
  dimensionKey,
  score,
  onChange,
}: {
  dimensionKey: ConversationalDimensionKey;
  score: ConversationalScore;
  onChange: (score: ConversationalScore) => void;
}) {
  const uiText = useUiText();
  const [open, setOpen] = useState(false);
  const label = playerDimensionLabel(dimensionKey, uiText);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3">
        <p className="text-sm text-foreground" data-testid={`review-score-${dimensionKey}`}>
          {uiText("voiceReview.scoreLine")} <span className="font-medium">{score === null ? uiText("voiceReview.notRated") : `${score}/5`}</span>
        </p>
        <button type="button" className={linkButton} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? uiText("voiceReview.keepScore") : uiText("voiceReview.editScore")}
        </button>
      </div>
      {open && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={uiText("voiceReview.scoreGroup", { label })}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={uiText("voiceReview.scoreOption", { label, score: String(value) })}
              aria-pressed={score === value}
              onClick={() => onChange(value as ConversationalScore)}
              className={`h-11 w-11 rounded-full border text-sm font-medium ${
                score === value ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary"
              }`}
            >
              {value}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={score === null}
            onClick={() => onChange(null)}
            className={`min-h-11 rounded-full border px-3 text-sm ${score === null ? "border-primary text-primary" : "border-border text-foreground"}`}
          >
            {uiText("voiceReview.noScore")}
          </button>
        </div>
      )}
    </div>
  );
}

function DimensionCard({
  dimensionKey,
  dimension,
  onEdit,
  onScore,
  folded = false,
}: {
  dimensionKey: ConversationalDimensionKey;
  dimension: DimensionAnswer;
  onEdit: (field: EditableField, text: string) => void;
  onScore: (score: ConversationalScore) => void;
  /** Phone: start as a summary line; one tap opens the editor. */
  folded?: boolean;
}) {
  const uiText = useUiText();
  const [open, setOpen] = useState(!folded);
  const label = playerDimensionLabel(dimensionKey, uiText);
  if (!open) {
    return (
      <article className="rounded-md border border-border bg-background/40" data-testid={`review-${dimensionKey}`}>
        <button
          type="button"
          className="flex min-h-11 w-full flex-col items-start gap-1 p-4 text-left"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          <span className="flex w-full items-center justify-between gap-3">
            <span className="text-base font-medium text-foreground">{label}</span>
            <span className="text-sm text-foreground" data-testid={`review-score-${dimensionKey}`}>
              {dimension.score === null ? uiText("voiceReview.notRated") : `${dimension.score}/5`}
            </span>
          </span>
          <span className="line-clamp-2 text-sm text-muted-foreground">{dimension.answer || "—"}</span>
          <span className="text-sm text-primary">{uiText("voiceReview.reopen", { label })}</span>
        </button>
      </article>
    );
  }
  return (
    <article className="space-y-3 rounded-md border border-border bg-background/40 p-4" data-testid={`review-${dimensionKey}`}>
      <h3 className="text-base font-medium text-foreground">{label}</h3>
      <p className="text-xs text-muted-foreground">{dimension.question}</p>
      <label className="block space-y-1">
        <span className="sr-only">{uiText("voiceReview.answerLabel", { label })}</span>
        <textarea
          className={textareaClass}
          value={dimension.answer}
          onChange={(e) => onEdit("answer", e.target.value)}
          aria-label={uiText("voiceReview.answerLabel", { label })}
        />
      </label>
      {dimension.follow_up && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{dimension.follow_up.question}</p>
          <textarea
            className={textareaClass}
            value={dimension.follow_up.answer}
            onChange={(e) => onEdit("follow_up", e.target.value)}
            placeholder={uiText("voiceReview.detailPlaceholder")}
            aria-label={uiText("voiceReview.detailLabel", { label })}
          />
        </div>
      )}
      {dimension.video_questions?.map((item, index) => (
        <div key={item.video_id} className="space-y-1">
          <p className="text-xs text-muted-foreground">{item.question}</p>
          <textarea
            className={textareaClass}
            value={item.answer}
            onChange={(e) => onEdit(index, e.target.value)}
            placeholder={uiText("voiceReview.detailPlaceholder")}
            aria-label={`${uiText("voiceReview.detailLabel", { label })} ${index + 1}`}
          />
        </div>
      ))}
      <ScoreEditor dimensionKey={dimensionKey} score={dimension.score} onChange={onScore} />
    </article>
  );
}

const RADAR_SHORT_KEYS = {
  start_role: "voiceReview.radarShort.start_role",
  interface: "voiceReview.radarShort.interface",
  characters: "voiceReview.radarShort.characters",
  immersion: "voiceReview.radarShort.immersion",
  technical: "voiceReview.radarShort.technical",
} as const;

export default function ConversationalReview({ dimensions, sessionContext, onSave, submitting, layout = "desktop", startedAt, choices }: Props) {
  const uiText = useUiText();
  const phone = layout === "phone";
  const touchLabel = layout !== "desktop" ? "min-h-11" : "";
  const [review, setReview] = useState<ReviewState>(() => startReview(dimensions, true));
  const blockers = reviewBlockers(review);
  const emailInvalid = blockers.includes("email");
  const hasEmail = review.email.trim().length > 0 && isValidEmail(review.email);
  const radarValues = useMemo(() => {
    const values: Partial<Record<ConversationalDimensionKey, number | null>> = {};
    for (const key of RADAR_DIMENSIONS) values[key] = review.dimensions[key].score;
    return values;
  }, [review.dimensions]);

  const send = () => {
    const data = buildFinalQuestionnaire(review, sessionContext, new Date(), startedAt, choices);
    if (data) void onSave(data);
  };

  return (
    <section className="space-y-6 rounded-lg border border-border bg-secondary/30 p-5" aria-label={uiText("voiceReview.aria")}>
      <header className="space-y-1">
        <h2 className="font-serif text-xl text-foreground">{uiText("voiceReview.title")}</h2>
        <p className="text-sm text-muted-foreground">
          {uiText("voiceReview.intro")}
        </p>
      </header>

      <div className="space-y-3 rounded-md border border-primary/50 bg-primary/5 p-4" data-testid="review-send-panel">
        <p className="text-sm font-medium text-foreground">{uiText("voiceReview.sendHint")}</p>

        <div className="space-y-2">
          <label htmlFor="conversational-email" className="text-sm text-foreground">{uiText("voiceReview.emailLabel")}</label>
          <p className="text-xs text-muted-foreground">
            {uiText("voiceReview.emailHelp")}
          </p>
          <input
            id="conversational-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className="min-h-11 w-full rounded-md border border-border bg-secondary px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            placeholder={uiText("voiceReview.emailPlaceholder")}
            value={review.email}
            aria-invalid={emailInvalid}
            onChange={(e) => setReview((current) => ({ ...current, email: e.target.value }))}
          />
          {emailInvalid && <p role="alert" className="text-xs text-destructive">{uiText("voiceReview.emailInvalid")}</p>}
          <label className={cn("flex items-start gap-3 text-sm", hasEmail ? "text-foreground" : "text-muted-foreground", touchLabel)}>
            <input
              type="checkbox"
              disabled={!hasEmail}
              checked={hasEmail && review.optInUpdates}
              onChange={(e) => setReview((current) => ({ ...current, optInUpdates: e.target.checked }))}
              className="mt-1 h-5 w-5 accent-primary"
            />
            {uiText("voiceReview.newsConsent")}
          </label>
          <label className={cn("flex items-start gap-3 text-sm", hasEmail ? "text-foreground" : "text-muted-foreground", touchLabel)}>
            <input
              type="checkbox"
              disabled={!hasEmail}
              checked={hasEmail && review.optInFeedback}
              onChange={(e) => setReview((current) => ({ ...current, optInFeedback: e.target.checked }))}
              className="mt-1 h-5 w-5 accent-primary"
            />
            {uiText("voiceReview.feedbackConsent")}
          </label>
        </div>
      </div>

      <QuestionnaireActionBar docked={phone}>
        <button
          type="button"
          className="min-h-11 w-full rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          disabled={blockers.length > 0 || submitting}
          onClick={send}
        >
          {submitting ? uiText("voiceReview.sending") : uiText("voiceReview.send")}
        </button>
      </QuestionnaireActionBar>

      <ConversationalRadar
        values={radarValues}
        title={uiText("voiceReview.radarTitle")}
        notRatedLabel={uiText("voiceReview.radarNotRated")}
        dimensionLabels={Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, playerDimensionLabel(key, uiText)]))}
        shortLabels={Object.fromEntries(RADAR_DIMENSIONS.map((key) => [key, uiText(RADAR_SHORT_KEYS[key as keyof typeof RADAR_SHORT_KEYS])]))}
        compact={phone}
      />

      <div className="space-y-4">
        {CONVERSATIONAL_DIMENSIONS.map((key) => (
          <DimensionCard
            key={key}
            dimensionKey={key}
            dimension={review.dimensions[key]}
            onEdit={(field, text) => setReview((current) => editDimensionText(current, key, field, text))}
            onScore={(score) => setReview((current) => changeScore(current, key, score))}
            folded={phone}
          />
        ))}
      </div>

    </section>
  );
}
