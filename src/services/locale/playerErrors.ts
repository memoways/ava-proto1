/**
 * A thrown message shown to the player (lot M5): the known French ones are read in the session language,
 * anything else is shown as it came, as before.
 */
import { frenchUiText, type UiTextKey } from "./catalog";
import type { UiTextLookup } from "./translations";

const KNOWN: readonly UiTextKey[] = [
  "error.versionUnavailable",
  "error.callIdentityMissing",
  "error.offerChanged",
  "error.resumeDeadline",
];

export function playerErrorText(error: unknown, uiText: UiTextLookup): string {
  if (!(error instanceof Error)) return uiText("notice.retrySoon");
  const key = KNOWN.find((candidate) => frenchUiText(candidate) === error.message);
  return key ? uiText(key) : error.message;
}
