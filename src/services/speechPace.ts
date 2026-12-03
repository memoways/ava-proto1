/**
 * Speech crescendo (Ulrich, 3 Dec 2026): a character starts taciturn and opens up with the exchanges and
 * the Game Master's relationship tier. Deterministic, no extra LLM call: the limit of the turn goes into
 * the output format, and the response parser cuts at a sentence end beyond it. How the character speaks
 * stays in its sheet. See docs/plan_crescendo_parole.md.
 */
import { RESPONSE_TARGET_WORDS } from '@/agents/responseHook';
import type { ConversationMessage, RelationshipEvidence, RelationshipState } from '@/types';

export interface SpeechPaceSettings {
  openingMaxSentences: number;
  openingWords: number;
  /** First exchange with a character (counted per character in the session, `crescendoExchange`) that opens up. */
  openFromExchange: number;
  openMaxSentences: number;
  openWords: number;
  /** The Game Master's `trust` tier counts from this exchange on, never before. */
  trustFromExchange: number;
}

export const DEFAULT_SPEECH_PACE: SpeechPaceSettings = {
  openingMaxSentences: 3,
  openingWords: 40,
  openFromExchange: 5,
  openMaxSentences: 5,
  openWords: 70,
  trustFromExchange: 9,
};

export const SPEECH_PACE_BOUNDS: Record<keyof SpeechPaceSettings, { min: number; max: number }> = {
  openingMaxSentences: { min: 1, max: 10 },
  openingWords: { min: 10, max: RESPONSE_TARGET_WORDS },
  openFromExchange: { min: 1, max: 30 },
  openMaxSentences: { min: 1, max: 15 },
  openWords: { min: 10, max: RESPONSE_TARGET_WORDS },
  trustFromExchange: { min: 1, max: 40 },
};

/** Integers within bounds, anything else falls back to the default; trust never comes before opening. */
export function normalizeSpeechPace(raw: unknown): SpeechPaceSettings {
  const source = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const result = { ...DEFAULT_SPEECH_PACE };
  for (const key of Object.keys(SPEECH_PACE_BOUNDS) as (keyof SpeechPaceSettings)[]) {
    const value = source[key];
    const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
    if (!Number.isFinite(n)) continue;
    const { min, max } = SPEECH_PACE_BOUNDS[key];
    result[key] = Math.min(max, Math.max(min, Math.round(n)));
  }
  result.trustFromExchange = Math.max(result.trustFromExchange, result.openFromExchange);
  return result;
}

export type SpeechPaceStage = 'opening' | 'held_back' | 'open' | 'trust';

export interface ReplyLimit {
  stage: SpeechPaceStage;
  exchange: number;
  /** Null: no sentence count, the sheet's own length applies. */
  maxSentences: number | null;
  /** Announced to the model. */
  words: number;
  /** The code never speaks a further sentence that would pass this count. */
  cutWords: number;
  /** What the character may deliver at this stage, not only how long. */
  guidance: string;
}

/** « Environ » 40 or 70 words: the cut leaves a quarter more before dropping a sentence. */
const CUT_TOLERANCE = 1.25;

const HOLDING_EVIDENCE: readonly RelationshipEvidence[] = ['boundary_pressure', 'contradiction', 'hostility'];

const OPENING_GUIDANCE = "Parler te coûte encore : au plus une information nouvelle, et rien que la question n'appelle ; ce qu'on ne t'a pas demandé, tu le gardes.";
const GUIDANCE: Record<SpeechPaceStage, string> = {
  opening: OPENING_GUIDANCE,
  held_back: `On vient de te brusquer, tu te refermes. ${OPENING_GUIDANCE}`,
  open: "Tu t'ouvres un peu : un seul fil à la fois, sans enchaîner sur un autre sujet qu'on ne t'a pas demandé.",
  trust: "La confiance est installée : un récit développé est possible si on te le demande, selon ta fiche.",
};

/** A cut reply counts once its voice was audible this long (Ulrich, 3 Dec 2026, lot 8). */
export const HEARD_REPLY_MIN_AUDIBLE_MS = 2_000;

/** Delivered text, or enough voice before the cut. No receipt (old sessions): the reply counts. */
function replyWasHeard(reply: ConversationMessage): boolean {
  const receipt = reply.delivery;
  if (!receipt || receipt.delivered?.trim()) return true;
  const played = receipt.playedSamples && receipt.sampleRate ? receipt.playedSamples / receipt.sampleRate * 1000 : 0;
  return (receipt.audibleMs ?? played) >= HEARD_REPLY_MIN_AUDIBLE_MS;
}

/**
 * Rank of the player's current sentence with one character: one more than the earlier exchanges whose reply
 * was heard. A cancelled reply, or a fragment left without one, does not advance the crescendo. `history` is
 * this character's conversation with its delivery receipts (not projected), without the current sentence.
 */
export function crescendoExchange(history: ConversationMessage[]): number {
  let heard = 0;
  let waiting = false;
  for (const message of history) {
    if (message.role === 'user') waiting = true;
    else if (waiting && !message.callStart && replyWasHeard(message)) {
      heard += 1;
      waiting = false;
    }
  }
  return heard + 1;
}

/**
 * Limit of one turn. `exchange` is the rank of the player's current sentence with this character in the
 * session (1 for the first, see `crescendoExchange`). The relationship state is the one the Game Master left after the previous turn:
 * closing evidence there holds the character back, whatever the count.
 */
export function replyLimitForTurn(input: {
  exchange: number;
  relationship: Pick<RelationshipState, 'tier' | 'evidence'>;
  settings?: SpeechPaceSettings;
}): ReplyLimit {
  const settings = normalizeSpeechPace(input.settings);
  const exchange = Math.max(1, Math.floor(input.exchange) || 1);
  const rushed = (input.relationship.evidence ?? []).some((item) => HOLDING_EVIDENCE.includes(item));
  const stage: SpeechPaceStage = exchange < settings.openFromExchange ? 'opening'
    : rushed ? 'held_back'
      : input.relationship.tier === 'trust' && exchange >= settings.trustFromExchange ? 'trust' : 'open';
  if (stage === 'trust') {
    return { stage, exchange, maxSentences: null, words: RESPONSE_TARGET_WORDS, cutWords: RESPONSE_TARGET_WORDS, guidance: GUIDANCE.trust };
  }
  const early = stage !== 'open';
  const words = early ? settings.openingWords : settings.openWords;
  return {
    stage,
    exchange,
    maxSentences: early ? settings.openingMaxSentences : settings.openMaxSentences,
    words,
    cutWords: Math.min(RESPONSE_TARGET_WORDS, Math.round(words * CUT_TOLERANCE)),
    guidance: GUIDANCE[stage],
  };
}

/** Wording of the limit inside the output format (replaces the single technical ceiling below `trust`). */
export function describeReplyLimit(limit: ReplyLimit, words: number = limit.words): string {
  const size = limit.maxSentences === null
    ? `Limite du discours : ${words} mots maximum, y compris citations et questions : c'est une sécurité technique, pas une longueur à atteindre.`
    : `Limite de ce tour : ${limit.maxSentences} phrase${limit.maxSentences > 1 ? 's' : ''} au plus, environ ${words} mots, y compris citations et questions, quelle que soit la longueur que permet ta fiche ; ce qui dépasse n'est pas prononcé.`;
  return `${size} ${limit.guidance}`;
}

/** A fragment this short (« Oui. », « Je… ») weighs on the words, not on the sentence count. */
const FRAGMENT_MAX_WORDS = 2;

export interface SpokenAmount { sentences: number; words: number }

export function countWords(sentence: string): number {
  return sentence.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;
}

/**
 * Keeps whole sentences within the limit of the turn. The first sentence of a reply is always kept; the first
 * one that does not fit closes the reply. `spoken` carries the amount across streamed segments.
 */
export function capSentences(sentences: string[], spoken: SpokenAmount, limit: ReplyLimit): { kept: string[]; spoken: SpokenAmount; closed: boolean } {
  const kept: string[] = [];
  let { sentences: count, words } = spoken;
  let first = spoken.sentences === 0 && spoken.words === 0;
  for (const sentence of sentences) {
    const size = countWords(sentence);
    const weight = size > FRAGMENT_MAX_WORDS ? 1 : 0;
    if (!first && (words + size > limit.cutWords || limit.maxSentences !== null && count + weight > limit.maxSentences)) {
      return { kept, spoken: { sentences: count, words }, closed: true };
    }
    first = false;
    kept.push(sentence);
    count += weight;
    words += size;
  }
  return { kept, spoken: { sentences: count, words }, closed: false };
}
