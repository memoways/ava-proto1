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
 * The reading is a heuristic on speech-to-text French; a wrong « hold » only costs one illustration.
 */
import { asksForAccount } from "@/services/accountRequest";

/** The player asks about the character's present state, not about the facts. */
const ASKS_FEELING_NOW = /(?<![\p{L}])(?:ça|cela)\s+(?:te|vous)\s+(?:fait|rend|pèse)|(?<![\p{L}])(?:tu|vous)\s+(?:te|vous\s+)?(?:sens|sentez|ressens|ressentez|regrettes?|regrettez|as peur|avez peur)|comment\s+(?:tu|vous)\s+(?:te\s+|vous\s+)?(?:sens|sentez|vas|allez|vis|vivez)|(?:ton|votre)\s+ressenti|aujourd['’]hui|maintenant|en ce moment|how do you feel|how are you/iu;

const PAST = new RegExp([
  // passé composé / plus-que-parfait with être or avoir
  String.raw`(?<![\p{L}])(?:j['’](?:ai|avais|étais)|(?:tu|il|elle|on)\s+(?:a|avait|était)|(?:nous|ils|elles)\s+(?:avons|avions|ont|avaient|étaient|sommes)|je\s+(?:suis|n['’]ai|l['’]ai|lui\s+ai|les\s+ai|m['’]étais))(?![\p{L}])`,
  // imparfait (3rd and 1st person), passé simple
  String.raw`(?<![\p{L}])(?:c['’]était|[\p{L}]{3,}(?:ait|aient|ais)(?![\p{L}])|[\p{L}]{3,}(?:èrent|a-t-il)(?![\p{L}]))`,
  // time markers of an account
  String.raw`il y a (?:\p{L}+|\d+) (?:jours?|nuits?|heures?|soirs?)|hier|avant-hier|ce (?:jour|soir|matin)-là|ce jour là|la veille`,
].join("|"), "iu");

/** A sentence that says what the character lives or feels now, whatever its tense. */
const FEELING_NOW = new RegExp([
  String.raw`(?<![\p{L}])je (?:me sens|ne (?:sais|peux|veux|comprends|supporte|ressens)|sais|peux|veux|voudrais|pense|crois|ressens|regrette|crains|comprends|supporte)(?![\p{L}])`,
  String.raw`(?<![\p{L}])(?:ça|cela) (?:me (?:fait|rend|hante|ronge|pèse|brûle|serre)|ne ressemble plus|ne me quitte)`,
  String.raw`je n['’]arrive (?:plus|pas)|j['’]ai (?:peur|mal|honte|froid|besoin|du mal)(?![\p{L}])|je suis (?:fatigué|perdu|vide|seul|désolé|coupable|à bout|incapable|mal|là)(?![\p{L}])`,
  String.raw`(?<![\p{L}])(?:maintenant|aujourd['’]hui|en ce moment|encore aujourd['’]hui|à présent)(?![\p{L}])`,
].join("|"), "iu");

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

export function readPastRecount(input: { userText: string; replyText: string }): PastRecountReading {
  const sentences = sentencesOf(input.replyText);
  const feeling = sentences.filter((sentence) => FEELING_NOW.test(sentence)).length;
  const past = sentences.filter((sentence) => !FEELING_NOW.test(sentence) && PAST.test(sentence)).length;
  const counts = { pastSentences: past, feelingSentences: feeling };
  if (ASKS_FEELING_NOW.test(input.userText)) return { holds: false, reason: "player_asks_feeling_now", ...counts };
  if (past >= PAST_RECOUNT_MIN_SENTENCES && past > feeling) return { holds: true, reason: "reply_in_past", ...counts };
  if (asksForAccount(input.userText) && past >= 1 && past >= feeling) return { holds: true, reason: "player_asks_account", ...counts };
  if (feeling > past) return { holds: false, reason: "reply_feeling_now", ...counts };
  return { holds: false, reason: "no_account", ...counts };
}

/** Journal fields of a cinematic held back during an account (admin « Décisions vidéo »). */
export function pastRecountJournal(reading: PastRecountReading): Record<string, unknown> {
  return { recountReason: reading.reason, recountPastSentences: reading.pastSentences, recountFeelingSentences: reading.feelingSentences };
}
