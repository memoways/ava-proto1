/**
 * PRD4 §14.2 — Nouveau questionnaire (10 questions + email/opt-ins).
 */
import { useState } from "react";
import { useUiText } from "@/services/locale/uiText";
import type { QuestionnairePRD4Answers } from "@/types";

interface Props {
  teaserSeen: boolean;
  onSubmit: (answers: QuestionnairePRD4Answers) => void;
  onSkip?: () => void;
  submitting?: boolean;
}


const defaultAnswers: QuestionnairePRD4Answers = {
  q1_film_seen: "non",
  q2_teaser_helpful: null,
  q3_role_clarity: 3,
  q4_role_summary_accuracy: 3,
  q5_ptt_clarity: 3,
  q6_max_used_role: 3,
  q7_max_credible: 3,
  q8_want_other_characters: 3,
  q8b_next_character_wanted: "aucun",
  q9_duration_feeling: "juste",
  q10_open_feedback: "",
  contact_email: "",
  opt_in_updates: false,
  opt_in_feedback: false,
};

const Slider = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) => (
  <div className="space-y-2">
    <div className="flex justify-between text-sm">
      <span className="text-foreground">{label}</span>
      <span className="font-mono text-primary">{value}/5</span>
    </div>
    <input
      type="range"
      min={1}
      max={5}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-6 w-full cursor-pointer accent-primary"
    />
  </div>
);

const Radio = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) => (
  <div className="space-y-2">
    <p className="text-sm text-foreground">{label}</p>
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`min-h-10 rounded-md border px-3 py-2 text-xs transition-all tablet:text-sm ${
            value === opt.value
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:border-primary/50"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  </div>
);

const QuestionnaireScreenPRD4 = ({ teaserSeen, onSubmit, onSkip, submitting }: Props) => {
  const [a, setA] = useState<QuestionnairePRD4Answers>({
    ...defaultAnswers,
    q2_teaser_helpful: teaserSeen ? 3 : null,
  });
  const uiText = useUiText();
  const update = <K extends keyof QuestionnairePRD4Answers>(key: K, value: QuestionnairePRD4Answers[K]) =>
    setA((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="min-h-screen bg-background px-6 py-10 tablet:px-10">
      <div className="mx-auto max-w-xl space-y-8 tablet:max-w-2xl">

        <header className="space-y-2 text-center">
          <p className="text-xs font-mono uppercase tracking-[0.3em] text-primary">{uiText("questionnaire.eyebrow")}</p>
          <h2 className="font-serif text-3xl text-foreground">{uiText("questionnaire.title")}</h2>
          <p className="text-sm text-muted-foreground">{uiText("questionnaire.length")}</p>
        </header>

        <section className="space-y-6 rounded-lg border border-border bg-secondary/30 p-6">
          <Radio
            label={uiText("questionnaire.q1")}
            options={[
              { value: "oui", label: uiText("questionnaire.yes") },
              { value: "non", label: uiText("questionnaire.no") },
            ]}
            value={a.q1_film_seen}
            onChange={(v) => update("q1_film_seen", v)}
          />

          {teaserSeen && (
            <Slider
              label={uiText("questionnaire.q2")}
              value={a.q2_teaser_helpful ?? 3}
              onChange={(v) => update("q2_teaser_helpful", v)}
            />
          )}

          <Slider
            label={uiText("questionnaire.q3")}
            value={a.q3_role_clarity}
            onChange={(v) => update("q3_role_clarity", v)}
          />
          <Slider
            label={uiText("questionnaire.q4")}
            value={a.q4_role_summary_accuracy}
            onChange={(v) => update("q4_role_summary_accuracy", v)}
          />
          <Slider
            label={uiText("questionnaire.q5")}
            value={a.q5_ptt_clarity}
            onChange={(v) => update("q5_ptt_clarity", v)}
          />
          <Slider
            label={uiText("questionnaire.q6")}
            value={a.q6_max_used_role}
            onChange={(v) => update("q6_max_used_role", v)}
          />
          <Slider
            label={uiText("questionnaire.q7")}
            value={a.q7_max_credible}
            onChange={(v) => update("q7_max_credible", v)}
          />
          <Slider
            label={uiText("questionnaire.q8")}
            value={a.q8_want_other_characters}
            onChange={(v) => update("q8_want_other_characters", v)}
          />
          <Radio
            label={uiText("questionnaire.q8b")}
            options={[
              { value: "emma", label: "Emma" },
              { value: "ava", label: "Ava" },
              { value: "leo", label: "Léo" },
              { value: "max", label: uiText("questionnaire.maxAgain") },
              { value: "aucun", label: uiText("questionnaire.nobody") },
            ]}
            value={a.q8b_next_character_wanted}
            onChange={(v) => update("q8b_next_character_wanted", v)}
          />
          <Radio
            label={uiText("questionnaire.q9")}
            options={[
              { value: "trop_court", label: uiText("questionnaire.tooShort") },
              { value: "juste", label: uiText("questionnaire.justRight") },
              { value: "trop_long", label: uiText("questionnaire.tooLong") },
            ]}
            value={a.q9_duration_feeling}
            onChange={(v) => update("q9_duration_feeling", v)}
          />

          <div className="space-y-1">
            <label className="text-sm text-foreground">
              {uiText("questionnaire.q10")}
            </label>
            <textarea
              className="min-h-[100px] w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              placeholder={uiText("questionnaire.freePlaceholder")}
              value={a.q10_open_feedback}
              onChange={(e) => update("q10_open_feedback", e.target.value)}
            />
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-secondary/30 p-6">
          <p className="text-sm text-foreground">{uiText("questionnaire.emailQuestion")}</p>
          <p className="text-xs text-muted-foreground">
            {uiText("questionnaire.emailHint")}
          </p>
          <input
            type="email"
            className="w-full rounded-md border border-border bg-secondary px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            placeholder={uiText("questionnaire.emailPlaceholder")}
            value={a.contact_email}
            onChange={(e) => update("contact_email", e.target.value)}
          />
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={a.opt_in_updates}
              onChange={(e) => update("opt_in_updates", e.target.checked)}
              className="mt-0.5 accent-primary"
            />
            {uiText("newsletter.consent")}
          </label>
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={a.opt_in_feedback}
              onChange={(e) => update("opt_in_feedback", e.target.checked)}
              className="mt-0.5 accent-primary"
            />
            {uiText("questionnaire.contactConsent")}
          </label>
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => onSubmit(a)}
            disabled={submitting}
            className="w-full rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? uiText("questionnaire.sending") : uiText("questionnaire.send")}
          </button>
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              disabled={submitting}
              className="w-full rounded-md border border-border bg-transparent px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50 sm:w-auto sm:px-6"
            >
              {uiText("questionnaire.skip")}
            </button>
          )}
        </div>

      </div>
    </div>
  );
};

export default QuestionnaireScreenPRD4;
