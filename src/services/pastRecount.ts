/**
 * Cinematics wait while the character recounts past facts (Ulrich, 6 Dec 2026, second listening call
 * `6e7526f7`: the illustrative videos played out of step and disturbed people who have not seen the film).
 * Decision: no cinematic (non-extract video) while the character unrolls what happened in the last days; they
 * come back when the character says how they feel now. Film extracts are not concerned: they illustrate the
 * account itself.
 *
 * Deterministic, no model call. Two signals, either one holds the cinematic back:
 *  - the player asks to be told (`asksForAccount`: « raconte », « qu'est-ce qui s'est passé », « et puis après »);
 *  - the reply itself is mostly in the past tense, with no more present-feeling sentences than past ones.
 * One signal releases it: the player asks how the character feels now (« qu'est-ce que ça te fait »).
 * The reading is a heuristic on speech-to-text text (words per language in `lexicon/`); a wrong « hold » only costs one illustration.
 */
import { asksForAccount } from "@/services/accountRequest";
import { getLexicon } from "@/services/lexicon";

const SENTENCE_MIN_CHARS = 12;
/** At least this many past sentences before a reply counts as an account. */
export const PAST_RECOUNT_MIN_SENTENCES = 2;

function sentencesOf(text: string): string[] {
  return text.split(/[.!?…\n]+/).map((part) => part.trim()).filter((part) => part.length >= SENTENCE_MIN_CHARS);
}

export interface PastRecountReading {
  /** True: a cinematic waits. */
  holds: boolean;
  /** Which signal decided, for the journal. */
  reason: "player_asks_feeling_now" | "player_asks_account" | "reply_in_past" | "reply_feeling_now" | "no_account";
  pastSentences: number;
  feelingSentences: number;
}

export function readPastRecount(input: { userText: string; replyText: string; fixFalsePositives?: boolean }): PastRecountReading {
  const { feelingNow, past: pastSentence, pastFalsePositives, asksFeelingNow } = getLexicon().video;
  const readsPast = (sentence: string) => pastSentence.test(input.fixFalsePositives && pastFalsePositives
    ? sentence.replace(pastFalsePositives, " ") : sentence);
  const sentences = sentencesOf(input.replyText);
  const feeling = sentences.filter((sentence) => feelingNow.test(sentence)).length;
  const past = sentences.filter((sentence) => !feelingNow.test(sentence) && readsPast(sentence)).length;
  const counts = { pastSentences: past, feelingSentences: feeling };
  if (asksFeelingNow.test(input.userText)) return { holds: false, reason: "player_asks_feeling_now", ...counts };
  if (past >= PAST_RECOUNT_MIN_SENTENCES && past > feeling) return { holds: true, reason: "reply_in_past", ...counts };
  if (asksForAccount(input.userText) && past >= 1 && past >= feeling) return { holds: true, reason: "player_asks_account", ...counts };
  if (feeling > past) return { holds: false, reason: "reply_feeling_now", ...counts };
  return { holds: false, reason: "no_account", ...counts };
}

/** Journal fields of a cinematic held back during an account (admin « Décisions vidéo »). */
export function pastRecountJournal(reading: PastRecountReading): Record<string, unknown> {
  return { recountReason: reading.reason, recountPastSentences: reading.pastSentences, recountFeelingSentences: reading.feelingSentences };
}
