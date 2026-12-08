/**
 * Speech lot 11 (Ulrich, 3 Dec 2026, call 42d6f8b1): when the player asks to be told, the character gets room.
 * Deterministic reading of the player's sentence, no extra LLM call. Speech-to-text text: accents and
 * punctuation as the recogniser writes them, « tu peux me mendire plus » included. A false positive only
 * gives more room, never forces a length. The words of each language are in `lexicon/` (lot M5).
 */
import { getLexicon } from '@/services/lexicon';

function withoutRefusals(playerText: string): string {
  return playerText.trim().replace(getLexicon().account.refusals, ' ').trim();
}

/** The player asks for the rest of what is being told, without naming anything new. */
export function continuesAccount(playerText: string): boolean {
  const text = withoutRefusals(playerText);
  const { leftover, continuations } = getLexicon().account;
  return [text, text.replace(leftover, '')].some((part) => continuations.some((pattern) => pattern.test(part)));
}

export function asksForAccount(playerText: string): boolean {
  const text = withoutRefusals(playerText);
  return Boolean(text) && (getLexicon().account.requests.some((pattern) => pattern.test(text)) || continuesAccount(text));
}

/**
 * A short yes to being told more (call 2a281016: « J'ai dit pourquoi pas » fell back to a factual reply). Only
 * meaningful just after a request to be told, see `accountState`.
 */
export function acceptsAccount(playerText: string): boolean {
  return getLexicon().account.acceptance.test(playerText.trim());
}
