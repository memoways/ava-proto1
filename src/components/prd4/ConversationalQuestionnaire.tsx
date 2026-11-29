/**
 * Conversational end-of-experience questionnaire — voice path (lot 2), final
 * validation (lot 3, `ConversationalReview`) and per-device layout (lot 4).
 *
 * Plan: docs/plan_questionnaire_conversationnel.md. v2 (Notion task « Mise à
 * jour questionnaire »): a welcome screen with the privacy notice
 * (« D'accord »), step 0 (profile, quick choices), six open steps, step 7
 * (usage, quick choices), « X/7 » marker. Each validated step is reported
 * through `onProgress`, so an abandoned questionnaire is kept (status « En
 * cours »). Questions and follow-ups are DISPLAYED, never read aloud (no TTS
 * here). Answers are dictated through the STT facade (large microphone
 * button) or typed, shown while speaking and editable before validation.
 * Nothing advances on its own. A score is the model's proposal confirmed (✓)
 * or adjusted (− / +), a confirmed spoken score, a tapped 1–5 pastille when
 * nothing is proposed, or « je préfère ne pas noter » (null) — never 0.
 *
 * Layout (from the session's device class): phone = microphone and validation
 * docked at the bottom; tablet = 44 px touch targets; desktop = question and
 * transcript side by side.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Loader2, Mic, Minus, Plus, Square } from "lucide-react";
import type {
  ConversationalDimensionKey,
  ConversationalQuickChoices,
  ConversationalScore,
  ConversationalSessionContext,
  QuestionnaireConversationalData,
  QuestionnaireConversationalProgress,
} from "@/types";
import {
  AGE_OPTIONS,
  buildProgressQuestionnaire,
  DURATION_OPTIONS,
  FAMILIARITY_OPTIONS,
  PRICE_OPTIONS,
  USAGE_CONTEXT_OPTIONS,
  WILLING_TO_PAY_OPTIONS,
} from "@/services/conversationalQuestionnaire";
import {
  adjustScore,
  applyFollowUp,
  applyInferredScore,
  confirmScore,
  currentDimension,
  isPending,
  progressLabel,
  SCORE_PROMPTS,
  scoreInferenceText,
  startFlow,
  stepTitle,
  submitAnswer,
  submitFollowUpAnswer,
  submitProfile,
  submitUsage,
  submitWrapUpChoices,
  validatedStepCount,
  type FlowState,
  type ScoreInference,
  type ScoreSource,
} from "@/services/conversationalQuestionnaireFlow";
import type { FollowUpRequest } from "@/services/conversationalFollowUp";
import type { ScoreInferenceRequest } from "@/services/conversationalScoreInference";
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
  /** Resolves to the inferred score `{score, confidence}` or null (failure, timeout): the score is then asked directly. */
  requestScore?: (request: ScoreInferenceRequest, signal: AbortSignal) => Promise<ScoreInference | null>;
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
  large = true,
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
  /** Large, filled microphone button (main answers); small for optional fields. */
  large?: boolean;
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
      data-testid="questionnaire-mic"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium",
        // The voice is the highlighted option (large button); the keyboard stays available.
        large
          ? "min-h-14 bg-primary px-6 py-3 text-base text-primary-foreground shadow-sm"
          : "min-h-11 border border-primary px-4 py-2 text-sm text-primary",
      )}
    >
      {dictation.status === "starting" ? <Loader2 className={large ? "h-5 w-5 animate-spin" : "h-4 w-4 animate-spin"} aria-hidden /> : <Mic className={large ? "h-5 w-5" : "h-4 w-4"} aria-hidden />}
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
  onConfirm: (score: ConversationalScore, source: ScoreSource, comment: string | null) => void;
}) {
  const [choice, setChoice] = useState<{ score: ConversationalScore; source: ScoreSource } | null>(null);
  const [comment, setComment] = useState("");
  const [dictating, setDictating] = useState(false);
  const proposed = state.proposedScore;
  const fromModel = proposed !== null && state.proposedSource === "ai";
  const fromVoice = proposed !== null && state.proposedSource === "voice";
  const key = currentDimension(state);
  // Model proposal: ✓ confirms, − / + adjust from the shown value.
  const shown = fromModel ? (choice && choice.score !== null ? choice.score : proposed) : null;
  const adjust = (delta: -1 | 1) => {
    const next = adjustScore(shown, delta);
    if (next !== null) setChoice({ score: next, source: next === proposed ? "ai_confirmed" : "ai_adjusted" });
  };

  return (
    <div className="space-y-5">
      {fromModel ? (
        <div className="space-y-3 rounded-md border border-primary/40 bg-primary/5 p-4" data-testid="questionnaire-score-proposal">
          <p className="text-base text-foreground">
            {choice === null || choice.score === proposed
              ? `Je dirais ${proposed}/5 — est-ce correct ?`
              : `Votre note : ${shown}/5`}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label={`Diminuer la note (${shown}/5)`}
              disabled={shown === 1}
              onClick={() => adjust(-1)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-border text-foreground hover:border-primary disabled:opacity-40"
            >
              <Minus className="h-5 w-5" aria-hidden />
            </button>
            <span className="min-w-12 text-center font-mono text-2xl text-foreground" data-testid="questionnaire-score-value">{shown}/5</span>
            <button
              type="button"
              aria-label={`Augmenter la note (${shown}/5)`}
              disabled={shown === 5}
              onClick={() => adjust(1)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-border text-foreground hover:border-primary disabled:opacity-40"
            >
              <Plus className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              aria-pressed={choice?.source === "ai_confirmed" && choice.score === proposed}
              onClick={() => setChoice({ score: proposed, source: "ai_confirmed" })}
              className={cn(
                "inline-flex min-h-12 items-center gap-2 rounded-full border px-4 text-sm font-medium",
                choice?.source === "ai_confirmed" && choice.score === proposed
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-primary text-primary",
              )}
            >
              <Check className="h-5 w-5" aria-hidden /> C'est correct
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-base text-foreground">{SCORE_PROMPTS[key]}</p>
          {fromVoice && (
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
          <ScorePastilles
            label="Note de 1 à 5"
            value={choice?.score ?? null}
            onChange={(value) => setChoice({ score: value, source: "touch" })}
          />
        </>
      )}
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
        <VoiceAnswerField id={`score-comment-${key}`} label="Commentaire sur la note" value={comment} onChange={setComment} minRows={false} placeholder="Facultatif" onListeningChange={setDictating} large={false} />
      </div>
      <QuestionnaireActionBar docked={layout === "phone"}>
        <button
          type="button"
          className={primaryButton}
          disabled={choice === null || dictating}
          onClick={() => choice && onConfirm(choice.score, choice.source, comment)}
        >
          Question suivante
        </button>
      </QuestionnaireActionBar>
    </div>
  );
}

function ScorePastilles({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ConversationalScore;
  onChange: (value: ConversationalScore) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            aria-label={`Note ${option} sur 5`}
            aria-pressed={selected}
            onClick={() => onChange(option as ConversationalScore)}
            className={`h-12 w-12 rounded-full border text-base font-medium transition-colors ${
              selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

/** Quick choices as chips: one choice (`multiple` false, tap again to clear) or several. */
function ChoiceChips<T extends string>({
  label,
  options,
  selected,
  onToggle,
  multiple = false,
}: {
  label: string;
  options: readonly T[];
  selected: readonly T[];
  onToggle: (option: T) => void;
  multiple?: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-base text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => {
          const isSelected = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              role={multiple ? "checkbox" : "radio"}
              aria-checked={isSelected}
              onClick={() => onToggle(option)}
              className={cn(
                "min-h-11 rounded-full border px-4 py-2 text-sm",
                isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary",
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const single = <T extends string>(current: T | null, option: T): T | null => (current === option ? null : option);

function ProfileStep({ layout, onSubmit }: { layout: QuestionnaireLayout; onSubmit: (profile: Pick<ConversationalQuickChoices, "age" | "familiarity">) => void }) {
  const [age, setAge] = useState<ConversationalQuickChoices["age"]>(null);
  const [familiarity, setFamiliarity] = useState<ConversationalQuickChoices["familiarity"]>(null);
  return (
    <div className="space-y-6" data-testid="questionnaire-profile">
      <ChoiceChips label="Votre âge" options={AGE_OPTIONS} selected={age ? [age] : []} onToggle={(o) => setAge((c) => single(c, o))} />
      <ChoiceChips
        label="Êtes-vous familier des expériences interactives ?"
        options={FAMILIARITY_OPTIONS}
        selected={familiarity ? [familiarity] : []}
        onToggle={(o) => setFamiliarity((c) => single(c, o))}
      />
      <QuestionnaireActionBar docked={layout === "phone"}>
        <button type="button" className={primaryButton} onClick={() => onSubmit({ age, familiarity })}>
          Continuer
        </button>
      </QuestionnaireActionBar>
    </div>
  );
}

function WrapUpChoicesStep({ layout, onSubmit }: { layout: QuestionnaireLayout; onSubmit: (choices: Pick<ConversationalQuickChoices, "duration" | "recommendation">) => void }) {
  const [duration, setDuration] = useState<ConversationalQuickChoices["duration"]>(null);
  const [recommendation, setRecommendation] = useState<ConversationalScore>(null);
  return (
    <div className="space-y-6" data-testid="questionnaire-wrap-up-choices">
      <ChoiceChips label="La durée de l'expérience était…" options={DURATION_OPTIONS} selected={duration ? [duration] : []} onToggle={(o) => setDuration((c) => single(c, o))} />
      <div className="space-y-2">
        <p className="text-base text-foreground">Recommanderiez-vous l'expérience à un proche ? (1 = pas du tout, 5 = certainement)</p>
        <ScorePastilles label="Recommandation de 1 à 5" value={recommendation} onChange={(v) => setRecommendation((c) => (c === v ? null : v))} />
      </div>
      <QuestionnaireActionBar docked={layout === "phone"}>
        <button type="button" className={primaryButton} onClick={() => onSubmit({ duration, recommendation })}>
          Question suivante
        </button>
      </QuestionnaireActionBar>
    </div>
  );
}

function UsageStep({
  layout,
  onSubmit,
}: {
  layout: QuestionnaireLayout;
  onSubmit: (usage: Pick<ConversationalQuickChoices, "usage_contexts" | "willing_to_pay" | "amount" | "last_word">) => void;
}) {
  const [contexts, setContexts] = useState<ConversationalQuickChoices["usage_contexts"]>([]);
  const [willing, setWilling] = useState<ConversationalQuickChoices["willing_to_pay"]>(null);
  const [amount, setAmount] = useState<ConversationalQuickChoices["amount"]>(null);
  const [lastWord, setLastWord] = useState("");
  const [dictating, setDictating] = useState(false);
  const asksAmount = willing === "Peut-être" || willing === "Oui";
  const submit = (word: string) => onSubmit({ usage_contexts: contexts, willing_to_pay: willing, amount: asksAmount ? amount : null, last_word: word.trim() || null });
  return (
    <div className="space-y-6" data-testid="questionnaire-usage">
      <ChoiceChips
        label="Dans quel contexte aimeriez-vous la vivre ? (plusieurs choix possibles)"
        options={USAGE_CONTEXT_OPTIONS}
        selected={contexts}
        multiple
        onToggle={(o) => setContexts((c) => (c.includes(o) ? c.filter((x) => x !== o) : [...c, o]))}
      />
      <ChoiceChips label="Seriez-vous prêt à payer pour la vivre ?" options={WILLING_TO_PAY_OPTIONS} selected={willing ? [willing] : []} onToggle={(o) => setWilling((c) => single(c, o))} />
      {asksAmount && (
        <ChoiceChips label="Combien, environ ?" options={PRICE_OPTIONS} selected={amount ? [amount] : []} onToggle={(o) => setAmount((c) => single(c, o))} />
      )}
      <div className="space-y-2">
        <p className="text-base text-foreground">Un dernier mot ? (facultatif)</p>
        <VoiceAnswerField id="last-word" label="Un dernier mot" value={lastWord} onChange={setLastWord} minRows={false} placeholder="Facultatif" onListeningChange={setDictating} large={false} />
      </div>
      <QuestionnaireActionBar docked={layout === "phone"}>
        <button type="button" className={secondaryButton} disabled={dictating} onClick={() => submit("")}>
          Passer
        </button>
        <button type="button" className={primaryButton} disabled={dictating} onClick={() => submit(lastWord)}>
          Terminer
        </button>
      </QuestionnaireActionBar>
    </div>
  );
}

const noScore = async () => null;

const ConversationalQuestionnaire = ({ questions, sessionContext, requestFollowUp, requestScore = noScore, onSave, onProgress, onSkip, submitting }: Props) => {
  const [state, setState] = useState<FlowState>(() => startFlow(questions));
  /** Set by « D'accord » on the welcome screen: the row is created from then on. */
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;
  const [draft, setDraft] = useState("");
  const [dictating, setDictating] = useState(false);
  const requestRef = useRef(requestFollowUp);
  requestRef.current = requestFollowUp;
  const scoreRef = useRef(requestScore);
  scoreRef.current = requestScore;
  const key = currentDimension(state);
  const dimension = state.dimensions[key];
  const layout = questionnaireLayoutFor(sessionContext.device_class);
  const phone = layout === "phone";
  const touch = isTouchLayout(layout);
  const quickStep = state.step === "profile" || state.step === "wrap_up_choices" || state.step === "usage";
  const sideBySide = layout === "desktop" && state.step !== "review" && !quickStep;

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

  useEffect(() => {
    if (state.step !== "score_pending") return;
    const controller = new AbortController();
    let active = true;
    scoreRef
      .current({ dimension: key, question: dimension.question, text: scoreInferenceText(dimension) }, controller.signal)
      .catch(() => null)
      .then((result) => { if (active) setState((current) => applyInferredScore(current, result)); });
    return () => { active = false; controller.abort(); };
    // Runs once per pending inference; the dimension texts are frozen at that point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.step, state.index]);

  // Progressive save: the opening and every validated step (never while a
  // model call is pending, never twice for the same state).
  useEffect(() => {
    if (!startedAt || isPending(state)) return;
    progressRef.current?.(buildProgressQuestionnaire(state.dimensions, sessionContext, startedAt, validatedStepCount(state), state.choices));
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
  const QUICK_TITLES: Partial<Record<FlowState["step"], string>> = {
    profile: "Pour commencer, deux choix rapides.",
    wrap_up_choices: "Deux choix rapides pour terminer le bilan.",
    usage: "Et pour la suite ?",
  };
  const context = quickStep ? (
    <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">{QUICK_TITLES[state.step]}</h2>
  ) : hasFollowUp ? (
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
      {isPending(state) && (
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
      {state.step === "profile" && <ProfileStep layout={layout} onSubmit={(profile) => setState((current) => submitProfile(current, profile))} />}
      {state.step === "wrap_up_choices" && (
        <WrapUpChoicesStep layout={layout} onSubmit={(choices) => setState((current) => submitWrapUpChoices(current, choices))} />
      )}
      {state.step === "usage" && <UsageStep layout={layout} onSubmit={(usage) => setState((current) => submitUsage(current, usage))} />}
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
            {startedAt && state.step !== "review" && progressLabel(state) && (
              <p className="font-mono text-sm text-muted-foreground" aria-label={`Étape ${progressLabel(state)}`}>{progressLabel(state)}</p>
            )}
          </div>
          {startedAt && state.step !== "review" && <p className="text-sm text-muted-foreground">{stepTitle(state)}</p>}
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
              Quelques choix rapides et six questions ouvertes, environ 4 à 5 minutes. Vos réponses sont enregistrées au fur et à mesure, sous forme de texte, pour améliorer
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
            choices={state.choices}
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
