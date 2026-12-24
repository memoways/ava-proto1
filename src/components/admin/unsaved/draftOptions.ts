/**
 * What the new admin changes in the hooks it shares with the current admin. Without these options
 * a hook behaves exactly as the current screen always did.
 */

/** Saves a draft and returns what was read back. `saved`: the version the draft started from. */
export type SaveDraft<T> = (next: T, saved: T) => Promise<T>;

export interface Question {
  title: string;
  text?: string;
  /** Word on the button that confirms. */
  action: string;
}

/** Asks before an action that cannot be taken back. */
export type Confirm = (question: Question) => boolean | Promise<boolean>;

/** The question of the browser, as in the current admin. */
export const browserConfirm: Confirm = ({ title, text }) => window.confirm(text ? `${title} ${text}` : title);
