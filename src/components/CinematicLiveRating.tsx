import { cn } from "@/lib/utils";
import {
  CINEMATIC_RATING_LABELS,
  CINEMATIC_RATING_SCORES,
  type CinematicRatingScore,
} from "@/services/cinematicLiveRating";

interface CinematicLiveRatingProps {
  /** Test mode on: the banner shows during the whole call. */
  active: boolean;
  /** A video can be rated now: the six pastilles show. */
  rating: boolean;
  /** The video on screen is a film extract. */
  extract?: boolean;
  /** Highlighted pastille: the last score given for this showing. */
  selected: CinematicRatingScore | null;
  onRate: (score: CinematicRatingScore) => void;
  /** Lot 3: opens the voice comment; absent, no button. Hidden while a comment is open. */
  onComment?: () => void;
  commentOpen?: boolean;
  /** No video on screen: the last one shown without a score, still to rate. */
  late?: { title: string; extract: boolean; others: number } | null;
  onDismissLate?: () => void;
}

/**
 * « Mode test cinématiques » in game (cinematics lot 2): a discreet banner, and six pastilles while a cinematic
 * or a film extract plays. Top centre, below the corner buttons: on a phone the 16:9 video sits in the middle band, so the pastilles
 * stay on the black bar above it. One tap, no confirmation, no waiting; a new tap replaces the previous score.
 * Told moment lot 4: without time to rate during the video, the pastilles stay afterwards with its title.
 */
export function CinematicLiveRating({ active, rating, extract = false, selected, onRate, onComment, commentOpen = false, late = null, onDismissLate }: CinematicLiveRatingProps) {
  if (!active) return null;
  const lateShown = !rating && !commentOpen && late ? late : null;
  const label = lateShown ? `Noter après coup ${lateShown.extract ? "l'extrait" : "la cinématique"} « ${lateShown.title} »`
    : `Noter ${extract ? "cet extrait du film" : "cette cinématique"}`;
  return (
    <div
      data-testid="cinematic-test-mode"
      className="pointer-events-none fixed inset-x-0 top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] z-50 flex flex-col items-center gap-1.5 px-3"
    >
      <div className="flex items-center gap-1.5">
        <span className="rounded-full border border-amber-400/30 bg-black/50 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-amber-200/80 backdrop-blur-sm">
          Mode test cinématiques
        </span>
        {onComment && !commentOpen ? (
          <button
            type="button"
            data-testid="cinematic-comment-open"
            onClick={onComment}
            className="pointer-events-auto rounded-full border border-amber-400/40 bg-black/60 px-3 py-1 text-xs text-amber-100 backdrop-blur-sm hover:bg-black/75"
          >
            Commentaire
          </button>
        ) : null}
      </div>
      {lateShown ? (
        <p data-testid="cinematic-late-title" className="max-w-full truncate rounded-full bg-black/55 px-3 py-0.5 text-xs text-amber-100 backdrop-blur-sm">
          {lateShown.extract ? "Extrait" : "Cinématique"} d'avant : « {lateShown.title} »{lateShown.others > 0 ? ` · encore ${lateShown.others} à noter` : ""}
        </p>
      ) : null}
      {rating || lateShown ? (
        <div className="flex items-center gap-1.5">
        <div
          role="radiogroup"
          aria-label={`${label}, de 0 contresens à 5 renforce vraiment le moment`}
          data-testid="cinematic-live-rating"
          className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-border/20 bg-black/55 p-1 backdrop-blur-sm"
        >
          {CINEMATIC_RATING_SCORES.map((score) => (
            <button
              key={score}
              type="button"
              role="radio"
              aria-checked={selected === score}
              aria-label={`${score} : ${CINEMATIC_RATING_LABELS[score]}`}
              title={`${score} : ${CINEMATIC_RATING_LABELS[score]}`}
              data-testid={`cinematic-rate-${score}`}
              onClick={() => onRate(score)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full font-mono text-sm transition-colors",
                selected === score
                  ? "bg-amber-300 text-black"
                  : "bg-white/10 text-white/80 hover:bg-white/25",
                score === 0 && selected !== 0 && "text-red-300",
              )}
            >
              {score}
            </button>
          ))}
        </div>
        {lateShown && onDismissLate ? (
          <button
            type="button"
            data-testid="cinematic-late-dismiss"
            aria-label="Ne pas noter cette vidéo"
            title="Ne pas noter cette vidéo"
            onClick={onDismissLate}
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white/80 backdrop-blur-sm hover:bg-black/75"
          >
            ×
          </button>
        ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default CinematicLiveRating;
