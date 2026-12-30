import { AVA_CHARACTER_KEYS, isCharacterKey } from './characterRegistry';
import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { acceptsAccount, asksForAccount, continuesAccount } from './accountRequest';
import { ALREADY_SAID_DEFAULTS, ALREADY_SAID_INSTRUCTION, pickAlreadySaid, type AlreadySaidOptions } from './alreadySaid';
import { containsFarewell, EARLIER_INTRODUCTION_MAX_CHARS } from './callFarewell';
import { getLexicon } from './lexicon';
import { cutBeforeHeard } from './characterConversation';
import { responseClaimsForeignIdentity } from './characterIdentityGuard';
import { addressesInterlocutor, replyWasHeard } from './speechPace';
import { combineTranscriptParts } from './stt/finalization';

/**
 * S4 — one call state (plan: docs/plan_etat_appel.md).
 *
 * Several readers walked the whole conversation log on every turn, each with its own loop: heard exchanges, the
 * account in progress, souvenirs already received, the character's own heard sentences, the player's sentence joined
 * over an unheard reply, recall and abrupt leave. This pure reducer folds the log once, event by event, into one
 * object; since lot 2 its selectors are the only source of these values for the turn (`processPRD4Turn`) and the
 * hang-up (`IndexPRD4.tsx`). The loops they replaced are frozen in `callState.legacyOracle.ts`, for the equality
 * tests only (`callState.test.ts`, every prefix of the bench's real histories). No behaviour change.
 *
 * The log with its delivery receipts is the only copy of the receipts here; every value read from it follows the
 * same rules as the old readers:
 * - a reply belongs to `spokenWith`, else to its role; an untagged player message belongs to the next tagged
 *   message, else to the previous one (`inferSpokenWith`); a reply claiming the other character's identity is out
 *   of that character's conversation (`sliceConversationForCharacter`);
 * - exchanges, account and souvenirs read the receipts unprojected (a cut reply can still have been heard);
 * - already said and call markers read the projected conversation (`projectDeliveredConversation`): a reply counts
 *   with its delivered words only, and a reply with none is absent.
 *
 * Not here: the Game Master's report (its own pure reducer, `gmCarryOver.ts`, since lot 3), and the second copy of the
 * receipts in `conversation_memory.deliveryByCharacter`, kept after the lot 3 measure (see the plan).
 */

export type CallEvent =
  /** The player's sentence, as logged. */
  | { type: 'player_turn'; message: ConversationMessage }
  /** A character's line entered the log (greeting, reply, scripted line), with its receipt when already known. */
  | { type: 'reply'; message: ConversationMessage }
  /** A logged message changed after the fact: its reply was heard or cut (receipt), its call was closed. */
  | { type: 'revise'; index: number; message: ConversationMessage };

/** What one character's conversation holds, folded message by message in its own order. */
interface CharacterLedger {
  /** Exchanges whose reply was heard (`crescendoExchange` - 1). */
  heardExchanges: number;
  waitingForReply: boolean;
  /** `accountState`: accounts heard in the current call, player sentences since a request, questions asked. */
  accountsHeard: number;
  sinceRequest: number;
  accountWaiting: boolean;
  askedQuestions: readonly string[];
  /** Souvenirs received in heard replies of the current call, first-seen order. */
  souvenirsThisCall: readonly string[];
  /** Its own replies as heard (projected content), in order. */
  heardReplies: readonly string[];
}

interface CallMarker {
  role: ConversationMessage['role'];
  abrupt: boolean;
}

export interface CallState {
  /** The log as received, with its receipts. */
  readonly messages: readonly ConversationMessage[];
  /** State before the last message (the log one message shorter). */
  readonly previous: CallState | null;
  readonly characters: Readonly<Record<RuntimeCharacter, CharacterLedger>>;
  /** Untagged messages since the last tagged one: they join the next tagged message's character. */
  readonly pending: readonly ConversationMessage[];
  readonly lastTagged: RuntimeCharacter | null;
  /** Calls of the projected conversation (greetings carrying `callStart`), in order. */
  readonly calls: readonly CallMarker[];
  /** A projected player message after the latest call start. */
  readonly playerSpokeInCall: boolean;
  /** The player naming themself, with the call it happened in (index in `calls`). */
  readonly introductions: readonly { call: number; quote: string }[];
  /** Unprojected: a call was started, and the player's last non-empty sentence since. */
  readonly callOpened: boolean;
  readonly lastPlayerSentenceOfCall: string | null;
}

const ACCEPTANCE_WINDOW = 2;
const ASKED_BEFORE_MAX = 4;

const EMPTY_LEDGER: CharacterLedger = {
  heardExchanges: 0, waitingForReply: false,
  accountsHeard: 0, sinceRequest: Infinity, accountWaiting: false, askedQuestions: [],
  souvenirsThisCall: [], heardReplies: [],
};

export const EMPTY_CALL_STATE: CallState = {
  messages: [], previous: null, characters: Object.fromEntries(AVA_CHARACTER_KEYS.map(key => [key, EMPTY_LEDGER])) as Record<RuntimeCharacter, CharacterLedger>, pending: [], lastTagged: null,
  calls: [], playerSpokeInCall: false, introductions: [], callOpened: false, lastPlayerSentenceOfCall: null,
};

function taggedCharacter(message: ConversationMessage): RuntimeCharacter | null {
  if (isCharacterKey(message.spokenWith)) return message.spokenWith;
  if (isCharacterKey(message.role)) return message.role;
  return null;
}

/** One message of this character's conversation (`sliceConversationForCharacter` order). */
function foldIntoLedger(ledger: CharacterLedger, message: ConversationMessage, character: RuntimeCharacter): CharacterLedger {
  if (message.role !== 'user' && responseClaimsForeignIdentity(message.content, character)) return ledger;
  if (message.role === 'user') {
    const told = asksForAccount(message.content) || ledger.sinceRequest < ACCEPTANCE_WINDOW && acceptsAccount(message.content);
    return { ...ledger, waitingForReply: true, sinceRequest: told ? 0 : ledger.sinceRequest + 1, accountWaiting: ledger.accountWaiting || told };
  }
  const next = { ...ledger };
  if (message.callStart) {
    next.accountsHeard = 0;
    next.sinceRequest = Infinity;
    next.accountWaiting = false;
    next.souvenirsThisCall = [];
  }
  const heard = replyWasHeard(message);
  if (next.waitingForReply && !message.callStart && heard) {
    next.heardExchanges += 1;
    next.waitingForReply = false;
  }
  if (!heard) return next;
  if (next.accountWaiting && !message.callStart) {
    next.accountsHeard += 1;
    next.accountWaiting = false;
  }
  const asked = (message.content.match(/[^.!?…]+\?/gu) ?? [])
    .filter((sentence) => addressesInterlocutor(sentence)).map((sentence) => sentence.trim())
    .filter((sentence) => !next.askedQuestions.includes(sentence));
  if (asked.length) next.askedQuestions = [...next.askedQuestions, ...new Set(asked)];
  const souvenirs = (message.pipeline?.prompt?.souvenirs ?? []).filter((id) => !next.souvenirsThisCall.includes(id));
  if (souvenirs.length) next.souvenirsThisCall = [...next.souvenirsThisCall, ...new Set(souvenirs)];
  return next;
}

/** Content of the message in the projected conversation, or null when it is absent from it. */
function projectedContent(message: ConversationMessage): string | null {
  if (message.role === 'user' || !message.delivery) return message.content;
  return message.delivery.delivered.trim() ? message.delivery.delivered : null;
}

function foldMessage(state: CallState, message: ConversationMessage): CallState {
  const characters = { ...state.characters };
  let pending = state.pending;
  let lastTagged = state.lastTagged;
  const tagged = taggedCharacter(message);
  if (tagged) {
    let ledger = characters[tagged];
    for (const earlier of pending) ledger = foldIntoLedger(ledger, earlier, tagged);
    ledger = foldIntoLedger(ledger, message, tagged);
    characters[tagged] = ledger;
    pending = [];
    lastTagged = tagged;
  } else {
    pending = [...pending, message];
  }

  // Already said: the character's own reply as heard, in its own conversation.
  const projected = projectedContent(message);
  if (projected !== null && message.role !== 'user' && tagged === message.role
    && !responseClaimsForeignIdentity(projected, message.role)) {
    characters[message.role] = { ...characters[message.role], heardReplies: [...characters[message.role].heardReplies, projected] };
  }

  // Call markers of the projected conversation.
  let { calls, playerSpokeInCall, introductions } = state;
  if (projected !== null) {
    if (message.callStart) {
      calls = [...calls, { role: message.role, abrupt: message.callClose?.abrupt === true }];
      playerSpokeInCall = false;
    } else if (message.role === 'user' && calls.length) {
      playerSpokeInCall = true;
      if (getLexicon().player.selfIntroduction.test(message.content)) {
        introductions = [...introductions, { call: calls.length - 1, quote: message.content.replace(/\s+/g, ' ').trim().slice(0, EARLIER_INTRODUCTION_MAX_CHARS) }];
      }
    }
  }

  // Unprojected: the player's last sentence of the current call.
  let { callOpened, lastPlayerSentenceOfCall } = state;
  if (message.callStart) {
    callOpened = true;
    lastPlayerSentenceOfCall = null;
  } else if (callOpened && message.role === 'user' && message.content.trim()) {
    lastPlayerSentenceOfCall = message.content;
  }

  return {
    messages: [...state.messages, message], previous: state, characters, pending, lastTagged,
    calls, playerSpokeInCall, introductions, callOpened, lastPlayerSentenceOfCall,
  };
}

/** The reducer. Pure: the given state is never changed. */
export function reduceCallState(state: CallState, event: CallEvent): CallState {
  if (event.type !== 'revise') return foldMessage(state, event.message);
  if (!Number.isInteger(event.index) || event.index < 0 || event.index >= state.messages.length) return state;
  const messages = state.messages.slice();
  messages[event.index] = event.message;
  return callStateFromHistory(messages);
}

/** The state of a whole log (each message as its event). */
export function callStateFromHistory(history: readonly ConversationMessage[]): CallState {
  return history.reduce<CallState>((state, message) => reduceCallState(state, message.role === 'user'
    ? { type: 'player_turn', message } : { type: 'reply', message }), EMPTY_CALL_STATE);
}

/**
 * The player cut replies before hearing any of them (`cutBeforeHeard`), so their sentence goes on. The state without
 * those exchanges, and the joined sentence. Only what the turn reads is joined (character, GM, search); the saved log
 * and the screen keep both sentences and the cut replies.
 */
export function joinUnheardTurn(state: CallState, nextText: string): { state: CallState; text: string } {
  let current = state;
  let text = nextText;
  for (;;) {
    const messages = current.messages;
    const reply = messages.at(-1);
    const sentence = messages.at(-2);
    if (!reply || !sentence || reply.role === 'user' || !cutBeforeHeard(reply) || sentence.role !== 'user') break;
    text = combineTranscriptParts(sentence.content, text);
    current = current.previous!.previous!;
  }
  return { state: current, text };
}

/** A character's ledger, with the trailing untagged messages given to the last tagged character (`inferSpokenWith`). */
function ledgerOf(state: CallState, character: RuntimeCharacter): CharacterLedger {
  let ledger = state.characters[character];
  if (state.pending.length && state.lastTagged === character) {
    for (const message of state.pending) ledger = foldIntoLedger(ledger, message, character);
  }
  return ledger;
}

/**
 * Rank of the player's current sentence with one character: one more than the earlier exchanges whose reply was
 * heard. A cancelled reply, or a fragment left without one, does not advance the crescendo.
 */
export function selectCrescendoExchange(state: CallState, character: RuntimeCharacter): number {
  return ledgerOf(state, character).heardExchanges + 1;
}

/**
 * Accounts of the current call with one character: how many were heard, whether an acceptance (« pourquoi pas »)
 * still continues one, and the questions the character already asked the other person in the session.
 */
export function selectAccountState(state: CallState, character: RuntimeCharacter): { heard: number; open: boolean; asked: string[] } {
  const ledger = ledgerOf(state, character);
  return { heard: ledger.accountsHeard, open: ledger.sinceRequest < ACCEPTANCE_WINDOW, asked: ledger.askedQuestions.slice(-ASKED_BEFORE_MAX) };
}

/** The player asks for the rest of an account, or accepts to be told it. */
export function selectIsAccountFollowUp(state: CallState, character: RuntimeCharacter, playerText: string): boolean {
  return continuesAccount(playerText) || acceptsAccount(playerText) && selectAccountState(state, character).open;
}

/**
 * On a follow-up of an account (« et après », « pourquoi pas »): the souvenirs this character already received in
 * replies heard during the current call, so the search brings something else (call 973aea25: the same one three turns
 * in a row). Empty on any other sentence.
 */
export function selectSouvenirsToSetAside(state: CallState, character: RuntimeCharacter, playerText: string): ReadonlySet<string> {
  if (!selectIsAccountFollowUp(state, character, playerText)) return new Set();
  return new Set(ledgerOf(state, character).souvenirsThisCall);
}

/** The character's own heard sentences of the session (most recent kept first), chronological, bounded. */
export function selectAlreadySaidSentences(state: CallState, character: RuntimeCharacter,
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string[] {
  return pickAlreadySaid(state.characters[character].heardReplies, options);
}

/** « Déjà dit » prompt block, or undefined when nothing long enough was said yet. */
export function selectAlreadySaidBlock(state: CallState, character: RuntimeCharacter,
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string | undefined {
  const lines = selectAlreadySaidSentences(state, character, options);
  return lines.length ? [ALREADY_SAID_INSTRUCTION, ...lines.map((line) => `- ${line}`)].join('\n') : undefined;
}

function currentCallIs(state: CallState, character: RuntimeCharacter): boolean {
  return state.calls.at(-1)?.role === character;
}

/**
 * Same-session recall (3 Dec 2026, Ulrich's call test: Max recalled after a cut answered as if nothing had happened,
 * nearly word for word). True on every turn of a call with this character when it already had an earlier call in
 * this session. The session is the identity: same session, same person, whatever name the player gives.
 */
export function selectIsRecall(state: CallState, character: RuntimeCharacter): boolean {
  return currentCallIs(state, character) && state.calls.slice(0, -1).some((call) => call.role === character);
}

/**
 * Decision 6: the character recalled in the same session learns once that the player left its previous call without
 * a word. Only for its own previous call (another character's close never counts), only on the first player turn of
 * the new call, only from this session's log (a new session starts with an empty log).
 */
export function selectPreviousCallLeftAbruptly(state: CallState, character: RuntimeCharacter): boolean {
  if (!currentCallIs(state, character) || state.playerSpokeInCall) return false;
  return state.calls.slice(0, -1).filter((call) => call.role === character).at(-1)?.abrupt === true;
}

/**
 * 3 Dec 2026 (Ulrich: « Tagada », then « Ulrich » on the recall, no reaction). The words the player used to name
 * themself in this character's earlier calls of the session, quoted so the character can notice another name even
 * once that call has left its history window. No name is extracted: the model reads the quote. Max two, latest kept.
 * Another character's calls never count.
 */
export function selectEarlierSelfIntroductions(state: CallState, character: RuntimeCharacter): string | undefined {
  if (!currentCallIs(state, character)) return undefined;
  const current = state.calls.length - 1;
  const quotes: string[] = [];
  for (const { call, quote } of state.introductions) {
    if (call < current && state.calls[call].role === character && !quotes.includes(quote)) quotes.push(quote);
  }
  return quotes.length ? `Tout à l'heure, cette personne t'a dit : ${quotes.slice(-2).map((quote) => `« ${quote} »`).join(' puis ')}.` : undefined;
}

/**
 * Leaving the current call with « Terminer l'appel » or the call shortcut: abrupt when the player's last sentence of
 * the call (unprojected log) holds no farewell, including a call where the player said nothing. Only these two exits
 * ask; the timer, a reload or a network cut never do.
 */
export function selectIsAbruptCallLeave(state: CallState, phrases: readonly string[]): boolean {
  const last = state.lastPlayerSentenceOfCall;
  return !last || !containsFarewell(last, phrases);
}
