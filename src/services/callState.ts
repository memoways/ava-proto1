import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { acceptsAccount, asksForAccount, continuesAccount } from './accountRequest';
import { ALREADY_SAID_DEFAULTS, ALREADY_SAID_INSTRUCTION, pickAlreadySaid, type AlreadySaidOptions } from './alreadySaid';
import { containsFarewell, EARLIER_INTRODUCTION_MAX_CHARS, SELF_INTRODUCTION } from './callFarewell';
import { cutBeforeHeard } from './characterConversation';
import { responseClaimsForeignIdentity } from './characterIdentityGuard';
import { addressesInterlocutor, replyWasHeard } from './speechPace';
import { combineTranscriptParts } from './stt/finalization';

/**
 * S4 lot 1 — one call state (plan: docs/plan_etat_appel.md).
 *
 * Several readers walked the whole conversation log on every turn, each with its own loop: heard exchanges
 * (`crescendoExchange`), the account in progress (`accountState`), souvenirs already received
 * (`souvenirsToSetAside`), the character's own heard sentences (`buildAlreadySaidBlock`), the player's sentence
 * joined over an unheard reply (`joinUnheardPlayerTurn`), recall and abrupt leave (`callFarewell.ts`). This pure
 * reducer folds the log once, event by event, into one object; the selectors return exactly what those functions
 * return (proved on the bench's real histories, `callState.test.ts`). No behaviour change.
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
 * Not yet here (lot 2): the Game Master's report kept in the refs of `IndexPRD4.tsx`, and the readers' own loops,
 * which stay the live path except for the heard exchanges.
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
  messages: [], previous: null, characters: { max: EMPTY_LEDGER, emma: EMPTY_LEDGER }, pending: [], lastTagged: null,
  calls: [], playerSpokeInCall: false, introductions: [], callOpened: false, lastPlayerSentenceOfCall: null,
};

function taggedCharacter(message: ConversationMessage): RuntimeCharacter | null {
  if (message.spokenWith === 'max' || message.spokenWith === 'emma') return message.spokenWith;
  if (message.role === 'max' || message.role === 'emma') return message.role;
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
      if (SELF_INTRODUCTION.test(message.content)) {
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
 * `joinUnheardPlayerTurn`: the player cut replies before hearing any of them, so their sentence goes on. The state
 * without those exchanges, and the joined sentence. The saved log keeps them; only the turn's readers join.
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

/** `crescendoExchange`: rank of the player's current sentence with this character. */
export function selectCrescendoExchange(state: CallState, character: RuntimeCharacter): number {
  return ledgerOf(state, character).heardExchanges + 1;
}

/** `accountState`: accounts heard in the current call, whether an acceptance still continues one, questions asked. */
export function selectAccountState(state: CallState, character: RuntimeCharacter): { heard: number; open: boolean; asked: string[] } {
  const ledger = ledgerOf(state, character);
  return { heard: ledger.accountsHeard, open: ledger.sinceRequest < ACCEPTANCE_WINDOW, asked: ledger.askedQuestions.slice(-ASKED_BEFORE_MAX) };
}

/** `isAccountFollowUp`. */
export function selectIsAccountFollowUp(state: CallState, character: RuntimeCharacter, playerText: string): boolean {
  return continuesAccount(playerText) || acceptsAccount(playerText) && selectAccountState(state, character).open;
}

/** `souvenirsToSetAside`: on a follow-up of an account, the souvenirs already received in this call. */
export function selectSouvenirsToSetAside(state: CallState, character: RuntimeCharacter, playerText: string): ReadonlySet<string> {
  if (!selectIsAccountFollowUp(state, character, playerText)) return new Set();
  return new Set(ledgerOf(state, character).souvenirsThisCall);
}

/** `alreadySaidSentences`. */
export function selectAlreadySaidSentences(state: CallState, character: RuntimeCharacter,
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string[] {
  return pickAlreadySaid(state.characters[character].heardReplies, options);
}

/** `buildAlreadySaidBlock`. */
export function selectAlreadySaidBlock(state: CallState, character: RuntimeCharacter,
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string | undefined {
  const lines = selectAlreadySaidSentences(state, character, options);
  return lines.length ? [ALREADY_SAID_INSTRUCTION, ...lines.map((line) => `- ${line}`)].join('\n') : undefined;
}

function currentCallIs(state: CallState, character: RuntimeCharacter): boolean {
  return state.calls.at(-1)?.role === character;
}

/** `isRecallOfCharacter`. */
export function selectIsRecall(state: CallState, character: RuntimeCharacter): boolean {
  return currentCallIs(state, character) && state.calls.slice(0, -1).some((call) => call.role === character);
}

/** `previousCallLeftAbruptly`. */
export function selectPreviousCallLeftAbruptly(state: CallState, character: RuntimeCharacter): boolean {
  if (!currentCallIs(state, character) || state.playerSpokeInCall) return false;
  return state.calls.slice(0, -1).filter((call) => call.role === character).at(-1)?.abrupt === true;
}

/** `earlierSelfIntroductions`. */
export function selectEarlierSelfIntroductions(state: CallState, character: RuntimeCharacter): string | undefined {
  if (!currentCallIs(state, character)) return undefined;
  const current = state.calls.length - 1;
  const quotes: string[] = [];
  for (const { call, quote } of state.introductions) {
    if (call < current && state.calls[call].role === character && !quotes.includes(quote)) quotes.push(quote);
  }
  return quotes.length ? `Tout à l'heure, cette personne t'a dit : ${quotes.slice(-2).map((quote) => `« ${quote} »`).join(' puis ')}.` : undefined;
}

/** `isAbruptCallLeave` (unprojected log). */
export function selectIsAbruptCallLeave(state: CallState, phrases: readonly string[]): boolean {
  const last = state.lastPlayerSentenceOfCall;
  return !last || !containsFarewell(last, phrases);
}
