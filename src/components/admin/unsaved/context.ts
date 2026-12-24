import { createContext, useCallback, useContext, useId, useLayoutEffect, type ReactNode } from "react";

export interface UnsavedSection {
  /** True while the screen holds a change that is not saved. */
  dirty: boolean;
  /** What the user recognises: « Réglages LLM », « Profil de Max ». */
  label: string;
  /** Resolve `false` (or throw) when nothing was saved: the user then stays on the page. */
  save?: () => Promise<boolean | void> | boolean | void;
  /** Restores what the screen wrote outside its own state (local cache). */
  discard?: () => void;
  /** Why saving is not possible right now, shown next to the label. */
  blocked?: string | null;
  saving?: boolean;
  /** The screen shows its own sticky bar (`AdminActionBar`): the shared one stays out of the way. */
  ownBar?: boolean;
}

/** What a page of the new admin adds to the shared bar: its changes, before and after. */
export interface UnsavedDetails {
  /** The bar is drawn again when it changes. */
  signature: string;
  node: ReactNode;
}

export interface UnsavedStore {
  set(id: string, section: UnsavedSection): void;
  setDetails(id: string, details: UnsavedDetails | null): void;
  remove(id: string): void;
  confirmLeave(action: () => void): void;
}

export const UnsavedChangesContext = createContext<UnsavedStore | null>(null);

/** Declares a draft to the back-office. Without a provider (isolated tests) it does nothing. */
export function useUnsavedChanges(section: UnsavedSection): void {
  const store = useContext(UnsavedChangesContext);
  const id = useId();
  // Order matters: when React replays effects, the removal runs before the registration.
  useLayoutEffect(() => () => store?.remove(id), [store, id]);
  useLayoutEffect(() => { store?.set(id, section); });
}

/** Shows `details` in the bar while it is on screen. No screen of the current admin uses it. */
export function useUnsavedDetails(details: UnsavedDetails | null): void {
  const store = useContext(UnsavedChangesContext);
  const id = useId();
  useLayoutEffect(() => () => store?.setDetails(id, null), [store, id]);
  useLayoutEffect(() => { store?.setDetails(id, details); });
}

/** Runs `action` at once, or after the user answered about the unsaved changes it would lose. */
export function useConfirmLeave(): (action: () => void) => void {
  const store = useContext(UnsavedChangesContext);
  return useCallback((action: () => void) => {
    if (store) store.confirmLeave(action);
    else action();
  }, [store]);
}
