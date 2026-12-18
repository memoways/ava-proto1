/**
 * Conversational end-of-experience questionnaire — voice path (lot 2), final
 * validation (lot 3, `ConversationalReview`) and per-device layout (lot 4).
 *
 * Plan: docs/plan_questionnaire_conversationnel.md. v2 (Notion task « Mise à
 * jour questionnaire »): a welcome screen with the privacy notice
 * (the « answer aloud » choice), step 0 (profile, quick choices), six open steps, step 7
 * « X/6 » marker. Each validated step is reported
 * through `onProgress`, so an abandoned questionnaire is kept (status « En
 * cours »). Questions and follow-ups are DISPLAYED, never read aloud (no TTS
 * here). The microphone is allowed once (« D'accord ») and stays open for the
 * whole questionnaire (v2 lot 7 ter): it listens on each question, « Question
 * suivante » keeps the last words and validates, it pauses elsewhere and is
 * released at the review, the exit cross or in the background. Typing stays
 * possible; touching the text pauses listening.
 * Nothing advances on its own. A score is the model's or the spoken proposal
 * accepted by « Question suivante » or adjusted (− / +, pastille), a tapped
 * 1–5 pastille when nothing is proposed, or « je préfère ne pas noter »
 * (null) — never 0. Lot 4: one main action at a time, a discreet exit cross,
 * the step name as the title with a progress bar.
 *
 * Layout (from the session's device class): phone = microphone state and validation
 * docked at the bottom; tablet = 44 px touch targets; desktop = question and
 * transcript side by side.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, Mic as MicIcon, MicOff, Minus, Plus, X } from "lucide-react";
import type {
  ConversationalDimensionKey,
  ConversationalDurationFeeling,
  ConversationalFamiliarity,
  ConversationalQuickChoices,
  ConversationalScore,
  ConversationalSessionContext,
  QuestionnaireConversationalData,
  QuestionnaireConversationalProgress,
} from "@/types";
import {
  AGE_OPTIONS,
  buildProgressQuestionnaire,
  TOTAL_STEPS,
  DURATION_OPTIONS,
  FAMILIARITY_OPTIONS,
} from "@/services/conversationalQuestionnaire";
import {
  adjustScore,
  applyFollowUp,
  applyInferredScore,
  confirmScore,
  currentDimension,
  currentVideoQuestion,
  isPending,
  currentStepNumber,
  progressValueText,
  playerScorePrompt,
  scoreInferenceText,
  startFlow,
  stepTitle,
  submitAnswer,
  submitFollowUpAnswer,
  submitProfile,
  submitVideoAnswer,
  submitWrapUpChoices,
  validatedStepCount,
  type FlowState,
  type ScoreInference,
  type ScoreSource,
} from "@/services/conversationalQuestionnaireFlow";
import { complementaryCandidates, type FollowUpRequest } from "@/services/conversationalFollowUp";
import type { VideoQuestion } from "@/services/questionnaireVideoQuestions";
import type { QuestionnaireQuestionsSettings } from "@/services/settingsService";
import type { ScoreInferenceRequest } from "@/services/conversationalScoreInference";
import { isTouchLayout, questionnaireLayoutFor, type QuestionnaireLayout } from "@/services/conversationalQuestionnaireLayout";
import { joinDictation, useDictation } from "@/hooks/useDictation";
import { cn } from "@/lib/utils";
import { useUiText, type UiTextKey } from "@/services/locale";
import ConversationalReview from "./ConversationalReview";
import QuestionnaireActionBar from "./QuestionnaireActionBar";

interface Props {
  questions: Record<ConversationalDimensionKey, string>;
  /** Back-office complementary questions; absent = follow-ups only. */
  complementary?: Pick<QuestionnaireQuestionsSettings, "complementary" | "shortAnswerMaxWords">;
  /** Questions about the videos seen (`planVideoQuestions`); absent = none. */
  videoQuestions?: readonly VideoQuestion[];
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
const linkButton = "min-h-11 px-1 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground";

type Mic = ReturnType<typeof useDictation>;

/** State of the open microphone, with the gesture to cut or resume it. */
function MicStatus({ mic, editing, onCut, onResume }: { mic: Mic; editing: boolean; onCut: () => void; onResume: () => void }) {
  const uiText = useUiText();
  const stopped = mic.off !== null || editing;
  const label = mic.off === "cut" || mic.off === "error"
    ? uiText("voiceQuestionnaire.micCut")
    : mic.off === "background"
      ? uiText("voiceQuestionnaire.micPaused")
      : mic.status === "listening"
        ? uiText("voiceQuestionnaire.micOpen")
        : mic.status === "starting"
          ? uiText("voiceQuestionnaire.micOpening")
          : mic.status === "finalizing"
            ? uiText("voiceQuestionnaire.micFinishing")
            : uiText("voiceQuestionnaire.micPaused");
  return (
    <div className="space-y-1" data-testid="questionnaire-mic-status" data-mic={mic.off ?? (editing ? "editing" : mic.status)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="flex items-center gap-2 text-sm text-foreground" role="status">
          {mic.status === "starting" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : mic.status === "listening" && !stopped ? (
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" aria-hidden />
          ) : mic.off ? (
            <MicOff className="h-4 w-4 text-muted-foreground" aria-hidden />
          ) : (
            <MicIcon className="h-4 w-4 text-muted-foreground" aria-hidden />
          )}
          {label}
        </p>
        {stopped ? (
          <button type="button" className={secondaryButton} onClick={onResume} data-testid="questionnaire-mic">
            {uiText("voiceQuestionnaire.micResume")}
          </button>
        ) : (
          <button type="button" className={linkButton} onClick={onCut}>
            {uiText("voiceQuestionnaire.micCutAction")}
          </button>
        )}
      </div>
      {mic.error && <p role="alert" className="text-xs text-destructive">{mic.error}</p>}
    </div>
  );
}

/** Action row of a step: the microphone state first, on its own line. */
function StepActions({ layout, mic, children }: { layout: QuestionnaireLayout; mic: ReactNode; children?: ReactNode }) {
  return (
    <QuestionnaireActionBar docked={layout === "phone"}>
      <div className="!basis-full">{mic}</div>
      {children}
    </QuestionnaireActionBar>
  );
}

function AnswerField({
  id,
  label,
  value,
  partial,
  locked,
  onChange,
  onTakeOver,
}: {
  id: string;
  label: string;
  value: string;
  /** Words being recognized, shown after the text already there. */
  partial: string;
  locked: boolean;
  onChange: (value: string) => void;
  /** The participant touches the text: listening pauses. */
  onTakeOver: () => void;
}) {
  const uiText = useUiText();
  const shown = partial ? joinDictation(value, partial) : value;
  // The field grows with the dictated text (up to 60% of the screen, then it
  // scrolls inside itself), so reading it never fights with the page scroll.
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    el.style.height = "auto";
    if (el.scrollHeight) el.style.height = `${el.scrollHeight + 2}px`;
  }, [shown]);
  return (
    <div>
      <label htmlFor={id} className="sr-only">{label}</label>
      <textarea
        ref={fieldRef}
        id={id}
        value={shown}
        readOnly={locked}
        onFocus={onTakeOver}
        onChange={(e) => onChange(e.target.value)}
        placeholder={uiText("voiceQuestionnaire.answerPlaceholder")}
        className={fieldClass}
        aria-live="polite"
      />
    </div>
  );
}

function ScoreStep({
  state,
  layout,
  mic,
  onConfirm,
}: {
  state: FlowState;
  layout: QuestionnaireLayout;
  mic: ReactNode;
  onConfirm: (score: ConversationalScore, source: ScoreSource) => void;
}) {
  const uiText = useUiText();
  const proposed = state.proposedScore;
  const fromModel = proposed !== null && state.proposedSource === "ai";
  const fromVoice = proposed !== null && state.proposedSource === "voice";
  // v2 lot 4: a proposed score is accepted implicitly; « Question suivante »
  // validates it as is (`ai_confirmed` / `voice_confirmed`), − / + or a tap
  // changes it, « Je préfère ne pas noter » leaves it empty.
  const initial: { score: ConversationalScore; source: ScoreSource } | null = fromModel
    ? { score: proposed, source: "ai_confirmed" }
    : fromVoice
      ? { score: proposed, source: "voice_confirmed" }
      : null;
  const [choice, setChoice] = useState(initial);
  const key = currentDimension(state);
  const notRated = choice !== null && choice.score === null;
  const shown = fromModel ? (choice && choice.score !== null ? choice.score : proposed) : null;
  const adjust = (delta: -1 | 1) => {
    const next = adjustScore(shown, delta);
    if (next !== null) setChoice({ score: next, source: next === proposed ? "ai_confirmed" : "ai_adjusted" });
  };

  return (
    <div className="space-y-5">
      {fromModel ? (
        <div className={cn("space-y-3 rounded-md border border-primary/40 bg-primary/5 p-4", notRated && "opacity-60")} data-testid="questionnaire-score-proposal">
          <p className="text-base text-foreground">
            {notRated
              ? uiText("voiceQuestionnaire.scoreNone")
              : choice?.score === proposed
                ? uiText("voiceQuestionnaire.scoreProposed", { score: String(proposed) })
                : uiText("voiceQuestionnaire.scoreYours", { score: String(shown) })}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={uiText("voiceQuestionnaire.scoreDecrease", { score: String(shown) })}
              disabled={shown === 1}
              onClick={() => adjust(-1)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-border text-foreground hover:border-primary disabled:opacity-40"
            >
              <Minus className="h-5 w-5" aria-hidden />
            </button>
            <span className="min-w-12 text-center font-mono text-2xl text-foreground" data-testid="questionnaire-score-value">{shown}/5</span>
            <button
              type="button"
              aria-label={uiText("voiceQuestionnaire.scoreIncrease", { score: String(shown) })}
              disabled={shown === 5}
              onClick={() => adjust(1)}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-border text-foreground hover:border-primary disabled:opacity-40"
            >
              <Plus className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-base text-foreground">
            {fromVoice ? uiText("voiceQuestionnaire.scoreSpoken", { score: String(proposed) }) : playerScorePrompt(key, uiText)}
          </p>
          <ScorePastilles
            label={uiText("voiceQuestionnaire.scoreScale")}
            value={choice?.score ?? null}
            onChange={(value) => setChoice({ score: value, source: fromVoice && value === proposed ? "voice_confirmed" : "touch" })}
          />
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button
          type="button"
          aria-pressed={notRated}
          onClick={() => setChoice(notRated ? initial : { score: null, source: "touch" })}
          className={cn(linkButton, notRated && "text-primary")}
        >
          {uiText("voiceQuestionnaire.scoreSkip")}
        </button>
      </div>
      <StepActions layout={layout} mic={mic}>
        <button
          type="button"
          className={primaryButton}
          disabled={choice === null}
          onClick={() => choice && onConfirm(choice.score, choice.source)}
        >
          {uiText("voiceQuestionnaire.next")}
        </button>
      </StepActions>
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
  const uiText = useUiText();
  return (
    <div className="flex flex-wrap gap-3" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            aria-label={uiText("voiceQuestionnaire.scoreOption", { score: String(option) })}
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
  optionLabel = (option: T) => option as string,
}: {
  label: string;
  options: readonly T[];
  selected: readonly T[];
  onToggle: (option: T) => void;
  multiple?: boolean;
  /** Text shown for an option; the option itself (the stored value) never changes. */
  optionLabel?: (option: T) => string;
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
              {optionLabel(option)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The stored values stay the Notion option names (French); only the label follows the session language. */
const FAMILIARITY_TEXT: Record<ConversationalFamiliarity, UiTextKey> = {
  Jamais: "voiceQuestionnaire.familiarityNever",
  Parfois: "voiceQuestionnaire.familiaritySometimes",
  Souvent: "voiceQuestionnaire.familiarityOften",
};
const DURATION_TEXT: Record<ConversationalDurationFeeling, UiTextKey> = {
  "Trop court": "voiceQuestionnaire.durationShort",
  Juste: "voiceQuestionnaire.durationRight",
  "Trop long": "voiceQuestionnaire.durationLong",
};

const single = <T extends string>(current: T | null, option: T): T | null => (current === option ? null : option);

function ProfileStep({ layout, mic, onSubmit }: { layout: QuestionnaireLayout; mic: ReactNode; onSubmit: (profile: Pick<ConversationalQuickChoices, "age" | "familiarity">) => void }) {
  const uiText = useUiText();
  const [age, setAge] = useState<ConversationalQuickChoices["age"]>(null);
  const [familiarity, setFamiliarity] = useState<ConversationalQuickChoices["familiarity"]>(null);
  return (
    <div className="space-y-6" data-testid="questionnaire-profile">
      <ChoiceChips label={uiText("voiceQuestionnaire.ageLabel")} options={AGE_OPTIONS} selected={age ? [age] : []} onToggle={(o) => setAge((c) => single(c, o))} />
      <ChoiceChips
        label={uiText("voiceQuestionnaire.familiarityLabel")}
        options={FAMILIARITY_OPTIONS}
        optionLabel={(option) => uiText(FAMILIARITY_TEXT[option])}
        selected={familiarity ? [familiarity] : []}
        onToggle={(o) => setFamiliarity((c) => single(c, o))}
      />
      <StepActions layout={layout} mic={mic}>
        <button type="button" className={primaryButton} onClick={() => onSubmit({ age, familiarity })}>
          {uiText("voiceQuestionnaire.continue")}
        </button>
      </StepActions>
    </div>
  );
}

function WrapUpChoicesStep({ layout, mic, onSubmit }: { layout: QuestionnaireLayout; mic: ReactNode; onSubmit: (choices: Pick<ConversationalQuickChoices, "duration" | "recommendation">) => void }) {
  const uiText = useUiText();
  const [duration, setDuration] = useState<ConversationalQuickChoices["duration"]>(null);
  const [recommendation, setRecommendation] = useState<ConversationalScore>(null);
  return (
    <div className="space-y-6" data-testid="questionnaire-wrap-up-choices">
      <ChoiceChips label={uiText("voiceQuestionnaire.durationLabel")} options={DURATION_OPTIONS} optionLabel={(option) => uiText(DURATION_TEXT[option])} selected={duration ? [duration] : []} onToggle={(o) => setDuration((c) => single(c, o))} />
      <div className="space-y-2">
        <p className="text-base text-foreground">{uiText("voiceQuestionnaire.recommend")}</p>
        <ScorePastilles label={uiText("voiceQuestionnaire.recommendScale")} value={recommendation} onChange={(v) => setRecommendation((c) => (c === v ? null : v))} />
      </div>
      <StepActions layout={layout} mic={mic}>
        <button type="button" className={primaryButton} onClick={() => onSubmit({ duration, recommendation })}>
          {uiText("voiceQuestionnaire.seeSummary")}
        </button>
      </StepActions>
    </div>
  );
}

const noScore = async () => null;

const ConversationalQuestionnaire = ({ questions, complementary, videoQuestions, sessionContext, requestFollowUp, requestScore = noScore, onSave, onProgress, onSkip, submitting }: Props) => {
  const uiText = useUiText();
  const [state, setState] = useState<FlowState>(() => startFlow(questions, videoQuestions));
  /** Set by « D'accord » on the welcome screen: the row is created from then on. */
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;
  const [draft, setDraftState] = useState("");
  const draftRef = useRef("");
  const setDraft = (value: string) => {
    draftRef.current = value;
    setDraftState(value);
  };
  /** The participant is correcting the text: listening is paused. */
  const [editing, setEditing] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const advancingRef = useRef(false);
  const mic = useDictation({ onFinal: (text) => setDraft(joinDictation(draftRef.current, text)) });
  const requestRef = useRef(requestFollowUp);
  requestRef.current = requestFollowUp;
  const scoreRef = useRef(requestScore);
  scoreRef.current = requestScore;
  const key = currentDimension(state);
  const dimension = state.dimensions[key];
  const layout = questionnaireLayoutFor(sessionContext.device_class);
  const phone = layout === "phone";
  const touch = isTouchLayout(layout);
  const quickStep = state.step === "profile" || state.step === "wrap_up_choices";
  const sideBySide = layout === "desktop" && state.step !== "review" && !quickStep;
  const answering = state.step === "answer" || state.step === "follow_up" || state.step === "video_question";
  const video = currentVideoQuestion(state);
  // Two video questions follow each other in the same step: the rank tells them apart.
  const videoRank = video?.rank ?? 0;
  // The microphone is the participant's choice: nothing opens until « Activer le micro ».
  const [micChosen, setMicChosen] = useState(false);
  const wantListening = !!startedAt && answering && micChosen && !editing && !mic.off;

  const { listen, finish, close } = mic;
  // Listening only while an answer is expected; paused everywhere else.
  useEffect(() => {
    if (wantListening) void listen();
    else void finish();
  }, [wantListening, state.index, state.step, videoRank, listen, finish]);

  useEffect(() => { setEditing(false); }, [state.index, state.step, videoRank]);

  // The review is typed: the microphone is released.
  useEffect(() => {
    if (state.step === "review") close();
  }, [state.step, close]);

  useEffect(() => {
    if (state.step !== "follow_up_pending") return;
    const controller = new AbortController();
    let active = true;
    requestRef
      .current({
        dimension: key,
        question: dimension.question,
        answer: dimension.answer,
        context: sessionContext,
        complementary: complementary ? complementaryCandidates(dimension.answer, complementary.complementary[key], complementary.shortAnswerMaxWords) : [],
      }, controller.signal)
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
  }, [state.index, state.step, videoRank]);

  /** « Question suivante » / « Passer »: keeps the last words, then validates. */
  const advance = async (submit: (current: FlowState, text: string) => FlowState, { skip = false } = {}) => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    setAdvancing(true);
    const tail = await mic.finish();
    const text = skip ? "" : joinDictation(draftRef.current, tail);
    advancingRef.current = false;
    setAdvancing(false);
    // Nothing was heard after all: the question stays, the microphone listens again.
    if (!text && !skip) {
      if (!editing) void mic.listen();
      return;
    }
    setDraft("");
    setState((current) => submit(current, text));
  };

  const takeOver = () => {
    // Writing without the microphone: nothing to pause.
    if (!micChosen || editing || mic.off || advancingRef.current) return;
    setEditing(true);
    const base = draftRef.current;
    const shown = mic.partial ? joinDictation(base, mic.partial) : base;
    setDraft(shown);
    // The final wording replaces the live one, unless the text was changed meanwhile.
    void mic.finish({ hidden: true }).then((tail) => {
      if (tail && draftRef.current === shown) setDraft(joinDictation(base, tail));
    });
  };

  const micInvite = answering ? (
    <div className="space-y-2" data-testid="questionnaire-mic-invite">
      <p className="text-sm text-foreground">{uiText("voiceQuestionnaire.micInvite")}</p>
      <button type="button" className={secondaryButton} onClick={() => { setEditing(false); setMicChosen(true); mic.enable(); }} data-testid="questionnaire-mic-enable">
        {uiText("voiceQuestionnaire.micEnable")}
      </button>
    </div>
  ) : null;
  const micStatus = !micChosen ? micInvite : (
    <MicStatus
      mic={mic}
      editing={editing && answering}
      onCut={() => void mic.cut().then((tail) => { if (tail) setDraft(joinDictation(draftRef.current, tail)); })}
      onResume={() => { setEditing(false); mic.enable(); }}
    />
  );

  // A batch provider shows no live text: the button is then open while listening.
  const canValidate = !advancing && (joinDictation(draft, mic.partial) !== "" || (mic.batch && mic.status === "listening"));
  const answerInput = (id: string, label: string, submit: (current: FlowState, text: string) => FlowState, skippable = false) => (
    <div className="space-y-3">
      <AnswerField
        key={id}
        id={id}
        label={label}
        value={draft}
        partial={mic.partial}
        locked={advancing}
        onChange={setDraft}
        onTakeOver={takeOver}
      />
      <StepActions layout={layout} mic={micStatus}>
        {skippable && (
          <button type="button" className={secondaryButton} disabled={advancing} onClick={() => void advance(submit, { skip: true })}>
            {uiText("voiceQuestionnaire.pass")}
          </button>
        )}
        <button type="button" className={primaryButton} disabled={!canValidate} onClick={() => void advance(submit)}>
          {uiText("voiceQuestionnaire.next")}
        </button>
      </StepActions>
    </div>
  );

  // Follow-up first and prominent; the original question and what was already
  // said stay one tap away underneath, never above the new question.
  const extraQuestion = video?.question
    ?? (state.step === "follow_up" || state.step === "score" ? dimension.follow_up?.question : undefined);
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
    profile: uiText("voiceQuestionnaire.quickStart"),
    wrap_up_choices: uiText("voiceQuestionnaire.quickEnd"),
  };
  const context = quickStep ? (
    <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">{QUICK_TITLES[state.step]}</h2>
  ) : extraQuestion ? (
    <div className="space-y-4">
      <div className="space-y-1 rounded-md border border-primary bg-primary/10 p-4" data-testid="questionnaire-follow-up">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-primary">{uiText("voiceQuestionnaire.followUpTag")}{video && video.total > 1 ? ` ${video.rank}/${video.total}` : ""}</p>
        <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">{extraQuestion}</h2>
      </div>
      <details className="rounded-md border border-border p-3">
        <summary className="min-h-6 cursor-pointer text-sm text-muted-foreground">{uiText("voiceQuestionnaire.reviewPrevious")}</summary>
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
      {state.step === "answer" && answerInput(`answer-${key}`, uiText("voiceQuestionnaire.answerLabel"), submitAnswer)}
      {isPending(state) && (
        <>
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {uiText("voiceQuestionnaire.wait")}
          </p>
          <StepActions layout={layout} mic={micStatus} />
        </>
      )}
      {state.step === "follow_up" && dimension.follow_up && answerInput(`follow-up-${key}`, uiText("voiceQuestionnaire.followUpAnswerLabel"), submitFollowUpAnswer, true)}
      {video && answerInput(`video-${video.rank}`, uiText("voiceQuestionnaire.followUpAnswerLabel"), submitVideoAnswer, true)}
      {state.step === "score" && (
        <ScoreStep
          key={key}
          state={state}
          layout={layout}
          mic={micStatus}
          onConfirm={(score, source) => setState((current) => confirmScore(current, score, source))}
        />
      )}
      {state.step === "profile" && <ProfileStep layout={layout} mic={micStatus} onSubmit={(profile) => setState((current) => submitProfile(current, profile))} />}
      {state.step === "wrap_up_choices" && (
        <WrapUpChoicesStep layout={layout} mic={micStatus} onSubmit={(choices) => setState((current) => submitWrapUpChoices(current, choices))} />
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
        phone && "pb-56",
      )}
    >
      <div className={cn("mx-auto space-y-6", sideBySide ? "max-w-5xl" : "max-w-xl tablet:max-w-2xl")}>
        <header className="space-y-3">
          <div className="flex items-start justify-between gap-4">
            {startedAt && state.step !== "review" ? (
              <h1 className="font-serif text-2xl leading-tight text-foreground tablet:text-3xl" data-testid="questionnaire-dimension">{stepTitle(state, uiText)}</h1>
            ) : <span />}
            <div className="flex shrink-0 items-center gap-3">
              {onSkip && (
                // Discreet exit (v2 lot 4): the row already saved stays « En cours ».
                <button
                  type="button"
                  onClick={() => { mic.close(); onSkip(); }}
                  aria-label={uiText("voiceQuestionnaire.exit")}
                  title={uiText("voiceQuestionnaire.exit")}
                  className="-mr-2 -mt-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground/60 hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
          </div>
          {startedAt && state.step !== "review" && (
            <div
              role="progressbar"
              aria-label={uiText("voiceQuestionnaire.progress")}
              aria-valuemin={0}
              aria-valuemax={TOTAL_STEPS}
              aria-valuenow={currentStepNumber(state)}
              aria-valuetext={progressValueText(state, uiText)}
              className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
            >
              <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${(currentStepNumber(state) / TOTAL_STEPS) * 100}%` }} />
            </div>
          )}
          {startedAt && state.index === 0 && state.step === "answer" && (
            <p className="rounded-md border border-border bg-secondary/30 p-3 text-sm text-foreground" data-testid="questionnaire-intro">
              {uiText("voiceQuestionnaire.intro")}
            </p>
          )}
        </header>

        {!startedAt && (
          <section className="space-y-5 rounded-lg border border-border bg-secondary/30 p-5" data-testid="questionnaire-welcome">
            <h2 className="font-serif text-xl leading-snug text-foreground tablet:text-2xl">{uiText("voiceQuestionnaire.welcomeTitle")}</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm text-foreground" data-testid="questionnaire-privacy-points">
              <li>{uiText("voiceQuestionnaire.privacy1")}</li>
              <li>{uiText("voiceQuestionnaire.privacy2")}</li>
              <li>{uiText("voiceQuestionnaire.privacy3")}</li>
              <li>{uiText("voiceQuestionnaire.privacy4")}</li>
              <li>{uiText("voiceQuestionnaire.privacy5")}</li>
            </ul>
            <p className="text-xs text-muted-foreground">
              <a href="/confidentialite" target="_blank" rel="noopener noreferrer" className="underline">{uiText("voiceQuestionnaire.privacyLink")}</a>
            </p>
            <QuestionnaireActionBar docked={phone}>
              <button type="button" className={primaryButton} onClick={() => setStartedAt(new Date().toISOString())}>
                {uiText("voiceQuestionnaire.start")}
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

      </div>
    </div>
  );
};

export default ConversationalQuestionnaire;
