/**
 * Speech crescendo (Ulrich, 3 Dec 2026): a character starts taciturn and opens up with the exchanges and
 * the Game Master's relationship tier. Deterministic, no extra LLM call: the limit of the turn goes into
 * the output format, and the response parser cuts at a sentence end beyond it. How the character speaks
 * stays in its sheet. See docs/plan_crescendo_parole.md.
 */
import { RESPONSE_TARGET_WORDS } from '@/agents/responseHook';
import type { ConversationMessage, RelationshipEvidence, RelationshipState } from '@/types';
import { acceptsAccount, asksForAccount, continuesAccount } from './accountRequest';
import { audibleReplyMs, HEARD_REPLY_MIN_AUDIBLE_MS } from "./responseDelivery";

export { HEARD_REPLY_MIN_AUDIBLE_MS };

export interface SpeechPaceSettings {
  openingMaxSentences: number;
  openingWords: number;
  /** First exchange with a character (counted per character in the session, `crescendoExchange`) that opens up. */
  openFromExchange: number;
  openMaxSentences: number;
  openWords: number;
  /** The Game Master's `trust` tier counts from this exchange on, never before. */
  trustFromExchange: number;
  /** The player asks to be told (`asksForAccount`): one moment per reply, from the first exchange on. */
  accountMaxSentences: number;
  accountWords: number;
}

export const DEFAULT_SPEECH_PACE: SpeechPaceSettings = {
  openingMaxSentences: 3,
  openingWords: 40,
  openFromExchange: 5,
  openMaxSentences: 5,
  openWords: 70,
  trustFromExchange: 9,
  accountMaxSentences: 8,
  accountWords: 70,
};

export const SPEECH_PACE_BOUNDS: Record<keyof SpeechPaceSettings, { min: number; max: number }> = {
  openingMaxSentences: { min: 1, max: 10 },
  openingWords: { min: 10, max: RESPONSE_TARGET_WORDS },
  openFromExchange: { min: 1, max: 30 },
  openMaxSentences: { min: 1, max: 15 },
  openWords: { min: 10, max: RESPONSE_TARGET_WORDS },
  trustFromExchange: { min: 1, max: 40 },
  accountMaxSentences: { min: 3, max: 20 },
  accountWords: { min: 40, max: RESPONSE_TARGET_WORDS },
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

export type SpeechPaceStage = 'opening' | 'held_back' | 'open' | 'trust' | 'account';

/** How a requested account ends; decided by the code, since « from time to time » left to the model means every time. */
export type AccountEnding = 'stall' | 'detail' | 'question';

export interface ReplyLimit {
  /** Account turns only. */
  ending?: AccountEnding;
  stage: SpeechPaceStage;
  exchange: number;
  /** Null: no sentence count, the sheet's own length applies. */
  maxSentences: number | null;
  /** Announced to the model. */
  words: number;
  /** The code never speaks a further sentence that would pass this count (above the announced sentences). */
  cutSentences: number | null;
  /** The code never speaks a further sentence that would pass this count. */
  cutWords: number;
  /** What the character may deliver at this stage, not only how long. */
  guidance: string;
}

/**
 * The announced length is what the model aims at; the cut is a safety net that lets an answer reach its end:
 * half as many words again, and two more sentences.
 */
const CUT_TOLERANCE = 1.5;
const CUT_EXTRA_SENTENCES = 2;
/**
 * An account is told in short sentences: the sentence margin is wider, so the cut does not remove its ending
 * (call 78c1bb7e: both accounts stopped at exactly the announced count).
 */
const ACCOUNT_CUT_EXTRA_SENTENCES = 6;

const HOLDING_EVIDENCE: readonly RelationshipEvidence[] = ['boundary_pressure', 'contradiction', 'hostility'];

const OPENING_GUIDANCE = "Parler te coûte encore : réponds vraiment à la question posée, jusqu'au bout de ta réponse ; ce qu'on ne t'a pas demandé, tu le gardes.";
const GUIDANCE: Record<SpeechPaceStage, string> = {
  opening: OPENING_GUIDANCE,
  held_back: `On vient de te brusquer, tu te refermes. ${OPENING_GUIDANCE}`,
  open: "Tu t'ouvres un peu : un seul fil à la fois, sans enchaîner sur un autre sujet qu'on ne t'a pas demandé.",
  trust: "La confiance est installée : un récit développé est possible si on te le demande, selon ta fiche.",
  account: "On te demande de raconter : entre dans le récit, sans annoncer que tu ne pourras pas tout dire. Raconter te coûte : tu revis ce que tu dis, rien n'est anodin. Un seul moment par réplique : celui qu'on te nomme, sinon celui qui te prend maintenant. Tu n'as aucun recul, les choses se mélangent : tu cherches tes mots, tu te trompes, tu reprends autrement, tu essaies de recoller les morceaux sans y arriver. Dis ce que tu as vu, entendu, senti dans ton corps ; un petit détail peut prendre toute la place. Jamais deux faits à la suite sans ce qu'ils te font. Un moment que tu as raconté est derrière toi : ne le repasse pas, même avec d'autres mots. Quand on te demande la suite, avance à ce qui vient après. Une image peut te hanter et revenir en un éclat, mais le fait n'est pas raconté une seconde fois. N'ajoute aucun geste que tes souvenirs ne donnent pas. Tu ne demandes ni de l'aide, ni si c'est cela qu'on voulait savoir, ni si on a une question, ni s'il faut continuer.",
};

/** Order of the endings of the accounts of one call, then again (Ulrich, 4 Dec 2026, call 2a281016). */
const ACCOUNT_ENDINGS: readonly AccountEnding[] = ['stall', 'detail', 'question'];

const ENDING_GUIDANCE: Record<AccountEnding, string> = {
  stall: "Fin de ce récit : tu cales sur quelque chose que tu n'arrives pas à dire, et tu t'arrêtes là. Aucune question à ton interlocuteur.",
  detail: "Fin de ce récit : tu restes pris par un seul détail de ce moment-ci, sans repasser ce qui précède et sans conclure. Aucune question à ton interlocuteur.",
  question: "Fin de ce récit : une seule question à ton interlocuteur, née de ce que tu viens de dire et qui te dépasse, qui l'oblige à prendre position ; jamais pour savoir si ton récit convient.",
};

/** A sentence spoken to the other person, as opposed to a question the character asks itself. */
const ADDRESSED = /(?<![\p{L}])(?:(?:tu|toi|te|ton|ta|tes|vous|votre|vos)(?![\p{L}])|t['’])/iu;
const ASKED_BEFORE_MAX = 4;

/** A request to be told stays open for an acceptance over this many further player sentences. */
const ACCEPTANCE_WINDOW = 2;

export function addressesInterlocutor(sentence: string): boolean {
  return ADDRESSED.test(sentence);
}

/**
 * Accounts of the current call with one character: how many were heard, whether an acceptance (« pourquoi pas »)
 * still continues one, and the questions the character already asked the other person in the session.
 */
export function accountState(history: ConversationMessage[]): { heard: number; open: boolean; asked: string[] } {
  let heard = 0;
  let since = Infinity;
  let waiting = false;
  const asked: string[] = [];
  for (const message of history) {
    if (message.role === 'user') {
      const told = asksForAccount(message.content) || since < ACCEPTANCE_WINDOW && acceptsAccount(message.content);
      since = told ? 0 : since + 1;
      waiting ||= told;
      continue;
    }
    if (message.callStart) { heard = 0; since = Infinity; waiting = false; }
    if (!replyWasHeard(message)) continue;
    if (waiting && !message.callStart) { heard += 1; waiting = false; }
    for (const sentence of message.content.match(/[^.!?…]+\?/gu) ?? []) {
      if (addressesInterlocutor(sentence)) asked.push(sentence.trim());
    }
  }
  return { heard, open: since < ACCEPTANCE_WINDOW, asked: [...new Set(asked)].slice(-ASKED_BEFORE_MAX) };
}

/** The player asks for the rest of an account, or accepts to be told it. `history` as in `accountState`. */
export function isAccountFollowUp(history: ConversationMessage[], playerText: string): boolean {
  return continuesAccount(playerText) || acceptsAccount(playerText) && accountState(history).open;
}

/**
 * On a follow-up of an account (« et après », « pourquoi pas »): the souvenirs this character already received
 * in replies heard during the current call, so the search brings something else (call 973aea25: the same one
 * three turns in a row). Empty on any other sentence. `history` as in `accountState`.
 */
export function souvenirsToSetAside(history: ConversationMessage[], playerText: string): ReadonlySet<string> {
  const sent = new Set<string>();
  if (!isAccountFollowUp(history, playerText)) return sent;
  for (const message of history) {
    if (message.role === 'user') continue;
    if (message.callStart) sent.clear();
    if (!replyWasHeard(message)) continue;
    for (const id of message.pipeline?.prompt?.souvenirs ?? []) sent.add(id);
  }
  return sent;
}

function accountGuidance(ending: AccountEnding, asked: string[]): string {
  const before = ending === 'question' && asked.length
    ? ` Tu as déjà demandé : ${asked.map((question) => `« ${question} »`).join(' ; ')}. Ne repose aucune de ces questions, même autrement.` : '';
  return `${GUIDANCE.account} ${ENDING_GUIDANCE[ending]}${before}`;
}

/** Delivered text, or enough voice before the cut. No receipt (old sessions): the reply counts. */
export function replyWasHeard(reply: ConversationMessage): boolean {
  const receipt = reply.delivery;
  if (!receipt || receipt.delivered?.trim()) return true;
  return (audibleReplyMs(receipt) ?? 0) >= HEARD_REPLY_MIN_AUDIBLE_MS;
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
 * Limit of one turn. A request to be told (`playerText`) opens a developed account at every stage, unless the
 * Game Master saw hostility. `exchange` is the rank of the player's current sentence with this character in the
 * session (1 for the first, see `crescendoExchange`). The relationship state is the one the Game Master left after the previous turn:
 * closing evidence there holds the character back, whatever the count.
 */
export function replyLimitForTurn(input: {
  exchange: number;
  relationship: Pick<RelationshipState, 'tier' | 'evidence'>;
  settings?: SpeechPaceSettings;
  playerText?: string;
  /** This character's conversation with its delivery receipts, without the current sentence. */
  history?: ConversationMessage[];
}): ReplyLimit {
  const settings = normalizeSpeechPace(input.settings);
  const exchange = Math.max(1, Math.floor(input.exchange) || 1);
  const rushed = (input.relationship.evidence ?? []).some((item) => HOLDING_EVIDENCE.includes(item));
  const account = accountState(input.history ?? []);
  const playerText = input.playerText ?? '';
  const asked = (asksForAccount(playerText) || account.open && acceptsAccount(playerText))
    && !(input.relationship.evidence ?? []).includes('hostility');
  if (asked) {
    const ending = ACCOUNT_ENDINGS[account.heard % ACCOUNT_ENDINGS.length];
    return { stage: 'account', ending, exchange, maxSentences: settings.accountMaxSentences, words: settings.accountWords,
      cutSentences: settings.accountMaxSentences + ACCOUNT_CUT_EXTRA_SENTENCES,
      cutWords: Math.min(RESPONSE_TARGET_WORDS, Math.round(settings.accountWords * CUT_TOLERANCE)), guidance: accountGuidance(ending, account.asked) };
  }
  const stage: SpeechPaceStage = exchange < settings.openFromExchange ? 'opening'
    : rushed ? 'held_back'
      : input.relationship.tier === 'trust' && exchange >= settings.trustFromExchange ? 'trust' : 'open';
  if (stage === 'trust') {
    return { stage, exchange, maxSentences: null, cutSentences: null, words: RESPONSE_TARGET_WORDS, cutWords: RESPONSE_TARGET_WORDS, guidance: GUIDANCE.trust };
  }
  const early = stage !== 'open';
  const words = early ? settings.openingWords : settings.openWords;
  const maxSentences = early ? settings.openingMaxSentences : settings.openMaxSentences;
  return {
    stage,
    exchange,
    maxSentences,
    cutSentences: maxSentences + CUT_EXTRA_SENTENCES,
    words,
    cutWords: Math.min(RESPONSE_TARGET_WORDS, Math.round(words * CUT_TOLERANCE)),
    guidance: GUIDANCE[stage],
  };
}

/** Wording of the limit inside the output format (replaces the single technical ceiling below `trust`). */
export function describeReplyLimit(limit: ReplyLimit, words: number = limit.words): string {
  if (limit.stage === 'account') {
    return `Place de ce récit : environ ${words} mots, ${limit.maxSentences} phrases au plus${limit.ending === 'question' ? ', question finale comprise' : ''} ; c'est de la place, pas un compte à tenir, et tu n'en parles jamais. ${limit.guidance}`;
  }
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
    if (!first && (words + size > limit.cutWords || limit.cutSentences !== null && count + weight > limit.cutSentences)) {
      return { kept, spoken: { sentences: count, words }, closed: true };
    }
    first = false;
    kept.push(sentence);
    count += weight;
    words += size;
  }
  return { kept, spoken: { sentences: count, words }, closed: false };
}
