import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Confirm, Question } from "@/components/admin/unsaved/draftOptions";

/** Asks before an action that cannot be taken back; the page draws `dialog` once. */
export function useConfirm(): { confirm: Confirm; dialog: ReactNode } {
  const [question, setQuestion] = useState<Question | null>(null);
  const answer = useRef<(yes: boolean) => void>(() => {});
  const reply = (yes: boolean) => { answer.current(yes); answer.current = () => {}; setQuestion(null); };
  const confirm = useCallback<Confirm>((next) => new Promise<boolean>((resolve) => {
    answer.current(false);
    answer.current = resolve;
    setQuestion(next);
  }), []);
  return {
    confirm,
    dialog: (
      <AlertDialog open={question !== null} onOpenChange={(open) => { if (!open) reply(false); }}>
        {question ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{question.title}</AlertDialogTitle>
              <AlertDialogDescription>{question.text ?? "Cette action ne s’annule pas."}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={() => reply(true)}>{question.action}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    ),
  };
}
