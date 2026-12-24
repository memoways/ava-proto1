import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { TurnTarget } from "@/services/cinematicFeedbackBoard";

/** A text typed on a turn after the call, not recorded yet. */
export interface AfterCallDraft { target: TurnTarget; played: boolean; text: string }

export interface AfterCallDrafts {
  drafts: ReadonlyMap<string, AfterCallDraft>;
  set: (draft: AfterCallDraft) => void;
}

/** Filled by the new admin: a turn closed, a filter or another tab then keeps the typed text. */
export const AfterCallDraftsContext = createContext<AfterCallDrafts | null>(null);

const keyOf = ({ sessionId, turnIndex, turnId, videoId }: TurnTarget) => [sessionId, turnIndex, turnId, videoId].join(":");

/** The text of one turn. Without the page's store (current admin), it lives as long as the open turn. */
export function useAfterCallText(target: TurnTarget, played: boolean): [string, (text: string) => void] {
  const store = useContext(AfterCallDraftsContext);
  const [text, setText] = useState("");
  return store ? [store.drafts.get(keyOf(target))?.text ?? "", (next) => store.set({ target, played, text: next })] : [text, setText];
}

/** The store itself: an empty text is no draft. */
export function useAfterCallDrafts(): AfterCallDrafts {
  const [drafts, setDrafts] = useState<ReadonlyMap<string, AfterCallDraft>>(new Map());
  const set = useCallback((draft: AfterCallDraft) => setDrafts((current) => {
    const next = new Map(current);
    if (draft.text) next.set(keyOf(draft.target), draft); else next.delete(keyOf(draft.target));
    return next;
  }), []);
  return useMemo(() => ({ drafts, set }), [drafts, set]);
}
