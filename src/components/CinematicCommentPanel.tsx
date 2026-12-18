import { cn } from "@/lib/utils";
import {
  COMMENT_CHOICE_LABELS,
  type CommentChoice,
  type CommentPhase,
} from "@/services/cinematicComment";

const CHOICES: CommentChoice[] = ["this_cinematic", "missed_here", "off_topic"];

interface CinematicCommentPanelProps {
  phase: CommentPhase;
  choice: CommentChoice;
  /** Text already final (dictated or typed), editable. */
  text: string;
  /** Words being recognized, not yet final. */
  partial: string;
  error: string | null;
  hasVideo: boolean;
  /** The video commented is a film extract. */
  extract?: boolean;
  onChoice: (choice: CommentChoice) => void;
  onText: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
  /** Dictation stopped (error or background): ask for the microphone again, from a gesture. */
  onRetryMic?: () => void;
}

/**
 * « Mode test cinématiques », lot 3: the voice comment. A bottom sheet, so on a phone the 16:9 video in the middle
 * band stays visible. While the character finishes its reply the sheet says so; then the dictation shows its words.
 */
export function CinematicCommentPanel(props: CinematicCommentPanelProps) {
  const { phase, choice, text, partial, error, hasVideo } = props;
  if (phase === "idle") return null;
  const status = phase === "waiting_reply"
    ? "Micro de conversation coupé. La dictée s'ouvre quand le personnage a fini sa phrase."
    : phase === "saving"
      ? "Enregistrement…"
      : error ?? "Je t'écoute : dis ce qui va, ce qui ne va pas, ou la cinématique qui manquait ici.";
  return (
    <div
      data-testid="cinematic-comment-panel"
      data-phase={phase}
      className="fixed inset-x-0 bottom-0 z-[60] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="w-full max-w-lg space-y-2 rounded-2xl border border-amber-400/30 bg-black/85 p-3 text-white shadow-lg backdrop-blur-md">
        <p data-testid="cinematic-comment-status" className={cn("text-xs", error && phase === "dictating" ? "text-red-300" : "text-amber-100/80")}>
          {status}
        </p>
        <div role="radiogroup" aria-label="Sujet du commentaire" className="flex flex-wrap gap-1.5">
          {CHOICES.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={choice === value}
              data-testid={`cinematic-comment-choice-${value}`}
              onClick={() => props.onChoice(value)}
              className={cn(
                "rounded-full px-3 py-1 text-xs transition-colors",
                choice === value ? "bg-amber-300 text-black" : "bg-white/10 text-white/80 hover:bg-white/20",
              )}
            >
              {value === "this_cinematic" && hasVideo && props.extract ? "Cet extrait" : COMMENT_CHOICE_LABELS[value]}
              {value === "this_cinematic" && !hasVideo ? " (aucune ici)" : ""}
            </button>
          ))}
        </div>
        <textarea
          data-testid="cinematic-comment-text"
          aria-label="Texte du commentaire"
          value={text}
          onChange={(event) => props.onText(event.target.value)}
          rows={3}
          disabled={phase === "saving"}
          placeholder={phase === "waiting_reply" ? "En attente de la fin de la réplique…" : "Le texte dicté s'affiche ici, modifiable."}
          className="w-full resize-none rounded-lg border border-white/15 bg-white/5 p-2 text-base text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-amber-300/60 sm:text-sm"
        />
        {partial ? <p data-testid="cinematic-comment-partial" className="text-sm italic text-white/60">{partial}</p> : null}
        <div className="flex items-center justify-end gap-2">
          {error && props.onRetryMic ? (
            <button type="button" onClick={props.onRetryMic} className="mr-auto rounded-full px-3 py-1.5 text-xs text-amber-200 underline">
              Réactiver le micro
            </button>
          ) : null}
          <button
            type="button"
            data-testid="cinematic-comment-cancel"
            onClick={props.onCancel}
            disabled={phase === "saving"}
            className="rounded-full px-3 py-1.5 text-sm text-white/70 hover:text-white"
          >
            Annuler
          </button>
          <button
            type="button"
            data-testid="cinematic-comment-save"
            onClick={props.onSave}
            disabled={phase === "saving"}
            className="rounded-full bg-amber-300 px-4 py-1.5 text-sm font-medium text-black disabled:opacity-60"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}

export default CinematicCommentPanel;
