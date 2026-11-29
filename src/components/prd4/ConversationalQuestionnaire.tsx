/**
 * Conversational end-of-experience questionnaire — voice path (lot 2), final
 * validation (lot 3, `ConversationalReview`) and per-device layout (lot 4).
 *
 * Plan: docs/plan_questionnaire_conversationnel.md. v2 (Notion task « Mise à
 * jour questionnaire », lot 1): a welcome screen with the privacy notice
 * (« D'accord »), then six steps with a « X/6 » marker. Each validated answer
 * is reported through `onProgress`, so an abandoned questionnaire is kept
 * (status « En cours »). Questions and follow-ups are DISPLAYED, never read
 * aloud (no TTS here). Answers are dictated through the STT facade or typed,
 * shown while speaking and editable before validation. Nothing advances on
 * its own. A score is a tapped 1–5 pastille, a confirmed spoken score, or
 * « je préfère ne pas noter » (null) — never a default value.
 *
 * Layout (from the session's device class): phone = microphone and validation
 * docked at the bottom; tablet = 44 px touch targets; desktop = question and
 * transcript side by side.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import type {
  ConversationalDimensionKey,
  ConversationalScore,
  ConversationalSessionContext,
  QuestionnaireConversationalData,
  QuestionnaireConversationalProgress,
} from "@/types";
import { buildProgressQuestionnaire, CONVERSATIONAL_DIMENSIONS } from "@/services/conversationalQuestionnaire";
import {
  applyFollowUp,
  confirmScore,
  currentDimension,
  DIMENSION_LABELS,
  progressLabel,
  SCORE_PROMPTS,
  startFlow,
  submitAnswer,
  submitFollowUpAnswer,
  validatedStepCount,
  type FlowState,
} from "@/services/conversationalQuestionnaireFlow";
import type { FollowUpRequest } from "@/services/conversationalFollowUp";
import { isTouchLayout, questionnaireLayoutFor, type QuestionnaireLayout } from "@/services/conversationalQuestionnaireLayout";
import { useDictation } from "@/hooks/useDictation";
import { cn } from "@/lib/utils";
import ConversationalReview from "./ConversationalReview";
import QuestionnaireActionBar from "./QuestionnaireActionBar";

interface Props {
  questions: Record<ConversationalDimensionKey, string>;
  sessionContext: ConversationalSessionContext;
  /** Resolves to a follow-up question or null (none, failure, timeout). */
  requestFollowUp: (request: FollowUpRequest, signal: AbortSignal) => Promise<string | null>;
  onSave: (data: QuestionnaireConversationalData) => void | Promise<void>;
  /** Called at the opening (after « D'accord ») and after each validated answer. */
  onProgress?: (progress: QuestionnaireConversationalProgress) => void;
  onSkip?: () => void;
  submitting?: boolean;
}

const fieldClass =
  "min-h-[200px] max-h-[60svh] w-full resize-y overflow-y-auto rounded-md border border-border bg-secondary px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none";
const primaryButton =
  "min-h-11 rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "min-h-11 rounded-md border border-border px-4 py-2 text-sm text-foreground hover:border-primary disabled:opacity-50";

function VoiceAnswerField({
  id,
  label,
  value,
  onChange,
  placeholder,
  minRows = true,
  onListeningChange,
  docked = false,
  actions,
  stackMic = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minRows?: boolean;
  onListeningChange?: (listening: boolean) => void;
  /** Phone: microphone and `actions` docked at the bottom of the screen. */
  docked?: boolean;
  actions?: ReactNode;
  stackMic?: boolean;
}) {
  const [partial, setPartial] = useState("");
  const valueRef = useRef(value);
  valueRef.current = value;
  const dictation = useDictation({
    onPartial: setPartial,
    onFinal: (text) => {
      const current = valueRef.current.trim();
      onChange(current ? `${current} ${text}` : text);
    },
  });
  const listening = dictation.status === "listening" || dictation.status === "finalizing";
  const shown = partial ? `${value.trim() ? `${value.trim()} ` : ""}${partial}` : value;

  // The field grows with the dictated text (up to 60% of the screen, then it
  // scrolls inside itself), so reading it never fights with the page scroll.
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    el.style.height = "auto";
    if (el.scrollHeight) el.style.height = `${el.scrollHeight + 2}px`;
  }, [shown]);

  const busy = dictation.status !== "idle";
  useEffect(() => { onListeningChange?.(busy); }, [busy, onListeningChange]);

  const micButton = listening ? (
    <button
      type="button"
      onClick={() => void dictation.stop()}
      disabled={dictation.status === "finalizing"}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground"
    >
      <Square className="h-4 w-4" aria-hidden />
      {dictation.status === "finalizing" ? "Je termine…" : "J'ai fini de parler"}
    </button>
  ) : (
    <button
      type="button"
      onClick={() => void dictation.start()}
      disabled={dictation.status === "starting"}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-primary px-4 py-2 text-sm font-medium text-primary"
    >
      {dictation.status === "starting" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
      {dictation.status === "starting" ? "Micro en cours d'ouverture…" : "Répondre à la voix"}
    </button>
  );

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="sr-only">{label}</label>
      <textarea
        ref={fieldRef}
        id={id}
        value={shown}
        readOnly={listening}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "Répondez à voix haute ou écrivez ici…"}
        className={minRows ? fieldClass : `${fieldClass} !min-h-[96px]`}
        aria-live={listening ? "polite" : undefined}
      />
      {listening && <p className="text-xs text-muted-foreground">Je vous écoute — le texte s'affiche au fil de votre parole.</p>}
      {dictation.error && <p role="alert" className="text-xs text-destructive">{dictation.error}</p>}
      {docked ? (
        <QuestionnaireActionBar docked>
          {/* With two actions the microphone takes its own row, so no label wraps. */}
          {stackMic ? <div className="!basis-full [&>button]:w-full">{micButton}</div> : micButton}
          {actions}
        </QuestionnaireActionBar>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {micButton}
          {actions && <div className="ml-auto flex flex-wrap justify-end gap-3">{actions}</div>}
        </div>
      )}
    </div>
  );
}

function ScoreStep({
  state,
  layout,
  onConfirm,
}: {
  state: FlowState;
  layout: QuestionnaireLayout;
  onConfirm: (score: ConversationalScore, source: "touch" | "voice_confirmed", comment: string | null) => void;
}) {
  const [choice, setChoice] = useState<{ score: ConversationalScore; source: "touch" | "voice_confirmed" } | null>(null);
  const [comment, setComment] = useState("");
  const [dictating, setDictating] = useState(false);
  const proposed = state.proposedScore;
  const key = currentDimension(state);

  return (
    <div className="space-y-5">
      <p className="text-base text-foreground">{SCORE_PROMPTS[key]}</p>
      {proposed !== null && (
        <div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3">
          <p className="text-sm text-foreground">Vous avez parlé de {proposed}/5. Confirmez-vous cette note ?</p>
          <button
            type="button"
            className={secondaryButton}
            aria-pressed={choice?.source === "voice_confirmed"}
            onClick={() => setChoice({ score: proposed, source: "voice_confirmed" })}
          >
            Confirmer {proposed}/5
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-3" role="group" aria-label="Note de 1 à 5">
        {[1, 2, 3, 4, 5].map((value) => {
          const selected = choice?.score === value;
          return (
            <button
              key={value}
              type="button"
              aria-label={`Note ${value} sur 5`}
              aria-pressed={selected}
              onClick={() => setChoice({ score: value as ConversationalScore, source: "touch" })}
              className={`h-12 w-12 rounded-full border text-base font-medium transition-colors ${
                selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary"
              }`}
            >
              {value}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-pressed={choice !== null && choice.score === null}
        onClick={() => setChoice({ score: null, source: "touch" })}
        className={`${secondaryButton} ${choice !== null && choice.score === null ? "border-primary text-primary" : ""}`}
      >
        Je préfère ne pas noter
      </button>
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">Un mot sur cette note ? (facultatif)</p>
        <VoiceAnswerField id={`score-comment-${key}`} label="Commentaire sur la note" value={comment} onChange={setComment} minRows={false} placeholder="Facultatif" onListeningChange={setDictating} />
      </div>
      <QuestionnaireActionBar docked={layout === "phone"}>
        <button
          type="button"
          className={primaryButton}
          disabled={choice === null || dictating}
          onClick={() => choice && onConfirm(choice.score, choice.source, comment)}
        >
          {state.index >= CONVERSATIONAL_DIMENSIONS.length - 1 ? "Terminer" : "Question suivante"}
        </button>
      </QuestionnaireActionBar>
    </div>
  );
}

const ConversationalQuestionnaire = ({ questions, sessionContext, requestFollowUp, onSave, onProgress, onSkip, submitting }: Props) => {
  const [state, setState] = useState<FlowState>(() => startFlow(questions));
  /** Set by « D'accord » on the welcome screen: the row is created from then on. */
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;
  const [draft, setDraft] = useState("");
  const [dictating, setDictating] = useState(false);
  const requestRef = useRef(requestFollowUp);
  requestRef.current = requestFollowUp;
  const key = currentDimension(state);
  const dimension = state.dimensions[key];
  const layout = questionnaireLayoutFor(sessionContext.device_class);
  const phone = layout === "phone";
  const touch = isTouchLayout(layout);
  const sideBySide = layout === "desktop" && state.step !== "review";

  useEffect(() => {
    if (state.step !== "follow_up_pending") return;
    const controller = new AbortController();
    let active = true;
    requestRef
      .current({ dimension: key, question: dimension.question, answer: dimension.answer, context: sessionContext }, controller.signal)
      .catch(() => null)
      .then((question) => { if (active) setState((current) => applyFollowUp(current, question)); });
    return () => { active = false; controller.abort(); };
    // Runs once per pending request; the dimension texts are frozen at that point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.step, state.index]);

  // Progressive save: the opening and every validated answer (never while a
  // follow-up is being requested, never twice for the same state).
  useEffect(() => {
    if (!startedAt || state.step === "follow_up_pending") return;
    progressRef.current?.(buildProgressQuestionnaire(state.dimensions, sessionContext, startedAt, validatedStepCount(state)));
    // The context is frozen when the questionnaire opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, state]);

  // A new screen starts at its top (phones scroll long answers).
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [state.index, state.step]);

  const validateAnswer = (
    <button
      type="button"
      className={primaryButton}
      disabled={!draft.trim() || dictating}
      onClick={() => { setState((current) => submitAnswer(current, draft)); setDraft(""); }}
    >
      Valider ma réponse
    </button>
  );
  const followUpActions = (
    <>
      <button
        type="button"
        className={secondaryButton}
        onClick={() => { setState((current) => submitFollowUpAnswer(current, "")); setDraft(""); }}
      >
        Passer
      </button>
      <button
        type="button"
        className={primaryButton}
        disabled={!draft.trim() || dictating}
        onClick={() => { setState((current) => submitFollowUpAnswer(current, draft)); setDraft(""); }}
      >
        Valider ma précision
      </button>
    </>
  );

  // Follow-up first and prominent; the original question and what was already
  // said stay one tap away underneath, never above the new question.
  const hasFollowUp = (state.step === "follow_up" || state.step === "score") && !!dimension.follow_up;
  const previous = (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{dimension.question}</p>
      {dimension.answer && (
        <blockquote className="max-h-40 overflow-y-auto border-l-2 border-primary/50 pl-3 text-sm text-muted-foreground">{dimension.answer}</blockquote>
      )}
      {state.step === "score" && dimension.follow_up?.answer && (
        <blockquote className="max-h-40 overflow-y-auto border-l-2 border-primary/50 pl-3 text-sm text-muted-foreground">{dimension.follow_up.answer}</blockquote>
      )}
    </div>
  );
  const context = hasFollowUp ? (
    <div className="space-y-4">
      <div className="space-y-1 rounded-md border border-primary bg-primary/10 p-4" data-testid="questionnaire-follow-up">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-primary">Une précision ?</p>
        <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">{dimension.follow_up!.question}</h2>
      </div>
      <details className="rounded-md border border-border p-3">
        <summary className="min-h-6 cursor-pointer text-sm text-muted-foreground">Revoir ma question et ma réponse</summary>
        <div className="mt-3">{previous}</div>
      </details>
    </div>
  ) : (
    <div className="space-y-4">
      <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">{dimension.question}</h2>
    </div>
  );

  const input = (
    <>
      {state.step === "answer" && (
        <VoiceAnswerField key={`answer-${key}`} id={`answer-${key}`} label="Votre réponse" value={draft} onChange={setDraft} onListeningChange={setDictating} docked={phone} actions={validateAnswer} />
      )}
      {state.step === "follow_up_pending" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Un instant…
        </p>
      )}
      {state.step === "follow_up" && dimension.follow_up && (
        <VoiceAnswerField key={`follow-up-${key}`} id={`follow-up-${key}`} label="Votre précision" value={draft} onChange={setDraft} onListeningChange={setDictating} docked={phone} actions={followUpActions} stackMic />
      )}
      {state.step === "score" && (
        <ScoreStep
          key={key}
          state={state}
          layout={layout}
          onConfirm={(score, source, comment) => setState((current) => confirmScore(current, score, source, comment))}
        />
      )}
    </>
  );

  return (
    <div
      data-questionnaire-layout={layout}
      className={cn(
        "bg-background px-4 py-8 tablet:px-10",
        touch ? "min-h-[100svh]" : "min-h-screen",
        // Room for the docked action bar.
        phone && "pb-44",
      )}
    >
      <div className={cn("mx-auto space-y-6", sideBySide ? "max-w-5xl" : "max-w-xl tablet:max-w-2xl")}>
        <header className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-mono uppercase tracking-[0.3em] text-primary">Votre retour</p>
            {startedAt && state.step !== "review" && (
              <p className="font-mono text-sm text-muted-foreground" aria-label={`Question ${progressLabel(state)}`}>{progressLabel(state)}</p>
            )}
          </div>
          {startedAt && state.step !== "review" && <p className="text-sm text-muted-foreground">{DIMENSION_LABELS[key]}</p>}
          {startedAt && state.index === 0 && state.step === "answer" && (
            <p className="rounded-md border border-border bg-secondary/30 p-3 text-sm text-foreground" data-testid="questionnaire-intro">
              Répondez à voix haute, librement, comme si vous racontiez à quelqu'un. Vous pouvez aussi écrire.
            </p>
          )}
        </header>

        {!startedAt && (
          <section className="space-y-5 rounded-lg border border-border bg-secondary/30 p-5" data-testid="questionnaire-welcome">
            <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">Vos retours vont nous aider à améliorer l'expérience.</h2>
            <p className="text-sm text-foreground">
              Six questions, environ 4 à 5 minutes. Vos réponses sont enregistrées au fur et à mesure, sous forme de texte, pour améliorer
              l'expérience ; vous pourrez les relire et les corriger à la fin. L'audio n'est jamais enregistré.
            </p>
            <QuestionnaireActionBar docked={phone}>
              <button type="button" className={primaryButton} onClick={() => setStartedAt(new Date().toISOString())}>
                D'accord
              </button>
            </QuestionnaireActionBar>
          </section>
        )}

        {startedAt && state.step !== "review" && (
          <section
            data-testid="questionnaire-step"
            className={cn(
              "rounded-lg border border-border bg-secondary/30 p-5",
              sideBySide ? "grid grid-cols-2 items-start gap-8" : "space-y-5",
            )}
          >
            <div data-testid="questionnaire-question">{context}</div>
            <div data-testid="questionnaire-input" className="space-y-5">{input}</div>
          </section>
        )}

        {state.step === "review" && (
          <ConversationalReview
            dimensions={state.dimensions}
            sessionContext={sessionContext}
            onSave={onSave}
            submitting={submitting}
            layout={layout}
            startedAt={startedAt ?? undefined}
          />
        )}

        {onSkip && (
          <div className="text-center">
            <button
              type="button"
              onClick={onSkip}
              className={cn("text-xs text-muted-foreground underline-offset-4 hover:underline", touch && "min-h-11 px-3")}
            >
              Passer le questionnaire
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConversationalQuestionnaire;
