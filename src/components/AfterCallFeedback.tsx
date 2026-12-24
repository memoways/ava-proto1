import { useState } from "react";
import { useAfterCallText } from "@/components/admin/decisions/afterCallDrafts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CINEMATIC_RATING_LABELS, CINEMATIC_RATING_SCORES } from "@/services/cinematicLiveRating";
import {
  buildAdminComment,
  buildAdminMissed,
  buildAdminRating,
  supabaseAdminFeedbackWriter,
  type AdminFeedbackWriter,
  type TurnTarget,
} from "@/services/cinematicFeedbackBoard";

/**
 * Admin › Décisions vidéo › Par session (cinematics lot 4): rate and comment a played cinematic after the call, or
 * say « il en fallait une ici » on a turn without video. Each action appends one `source: 'admin'` row; nothing is
 * ever updated, and nothing reaches a character or the Game Master.
 */
export default function AfterCallFeedback({
  target,
  played,
  onSaved,
  writer = supabaseAdminFeedbackWriter,
}: {
  target: TurnTarget;
  /** A cinematic was played at this turn (otherwise the turn can only be marked as missing one). */
  played: boolean;
  onSaved?: () => void;
  writer?: AdminFeedbackWriter;
}) {
  const [text, setText] = useAfterCallText(target, played);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async (row: ReturnType<typeof buildAdminMissed> | null, done: string) => {
    if (!row) return;
    setBusy(true);
    setMessage(null);
    try {
      await writer(row);
      setMessage({ ok: true, text: done });
      setText("");
      onSaved?.();
    } catch (error) {
      setMessage({ ok: false, text: `Non enregistré : ${error instanceof Error ? error.message : "erreur"}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-md border border-dashed p-2" data-testid="after-call-feedback">
      {played ? (
        <>
          <p className="font-medium text-foreground">Noter après coup</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Note après coup">
            {CINEMATIC_RATING_SCORES.map((score) => (
              <Button
                key={score}
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                title={CINEMATIC_RATING_LABELS[score]}
                onClick={() => void save(buildAdminRating(target, score), `Note ${score}/5 enregistrée.`)}
              >
                {score}
              </Button>
            ))}
          </div>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Commentaire après coup sur cette cinématique"
            aria-label="Commentaire après coup"
            rows={2}
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy || !text.trim()}
            onClick={() => void save(buildAdminComment(target, text), "Commentaire enregistré.")}
          >
            Enregistrer le commentaire
          </Button>
        </>
      ) : (
        <>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Laquelle ? (facultatif : scène, personnages, lieu, émotion)"
            aria-label="Cinématique qui manquait"
            rows={2}
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void save(buildAdminMissed(target, text), "Moment manqué enregistré.")}
          >
            Il en fallait une ici
          </Button>
        </>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
