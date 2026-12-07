import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { acceptsAccount, asksForAccount, continuesAccount } from './accountRequest';
import { ALREADY_SAID_DEFAULTS, ALREADY_SAID_INSTRUCTION, pickAlreadySaid, type AlreadySaidOptions } from './alreadySaid';
import { containsFarewell, EARLIER_INTRODUCTION_MAX_CHARS, lastCallWithCharacterEndedAbruptly, SELF_INTRODUCTION } from './callFarewell';
import { cutBeforeHeard, sliceConversationForCharacter } from './characterConversation';
import { combineTranscriptParts } from './stt/finalization';
import { addressesInterlocutor, replyWasHeard } from './speechPace';

/**
 * Test oracle only (S4 lot 2): the readers that walked the log with their own loop, frozen as they were on main
 * `4bb09047` before the call state became their only source. The live code reads `callState.ts`; the equality tests
 * (`callState.test.ts`) compare its selectors with these on every prefix of the bench's real histories, so a later
 * change of the reducer that alters a value fails there. Never import this file from application code.
 */

const ACCEPTANCE_WINDOW = 2;
const ASKED_BEFORE_MAX = 4;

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

export function isAccountFollowUp(history: ConversationMessage[], playerText: string): boolean {
  return continuesAccount(playerText) || acceptsAccount(playerText) && accountState(history).open;
}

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

export function alreadySaidSentences(character: RuntimeCharacter, history: ConversationMessage[],
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string[] {
  const own = sliceConversationForCharacter(history, character)
    .filter((message) => message.role === character)
    .map((message) => message.content);
  return pickAlreadySaid(own, options);
}

export function buildAlreadySaidBlock(character: RuntimeCharacter, history: ConversationMessage[],
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string | undefined {
  const lines = alreadySaidSentences(character, history, options);
  return lines.length ? [ALREADY_SAID_INSTRUCTION, ...lines.map((line) => `- ${line}`)].join('\n') : undefined;
}

export function joinUnheardPlayerTurn(history: ConversationMessage[], nextText: string): { history: ConversationMessage[]; text: string } {
  let end = history.length;
  let text = nextText;
  while (end >= 2 && history[end - 1].role !== 'user' && cutBeforeHeard(history[end - 1]) && history[end - 2].role === 'user') {
    text = combineTranscriptParts(history[end - 2].content, text);
    end -= 2;
  }
  return end === history.length ? { history, text } : { history: history.slice(0, end), text };
}

function currentCallIndex(history: ConversationMessage[]): number {
  for (let index = history.length - 1; index >= 0; index -= 1) if (history[index].callStart) return index;
  return -1;
}

export function lastPlayerSentenceOfCall(history: ConversationMessage[]): string | null {
  const start = currentCallIndex(history);
  if (start < 0) return null;
  for (let index = history.length - 1; index > start; index -= 1) {
    const message = history[index];
    if (message.role === 'user' && message.content.trim()) return message.content;
  }
  return null;
}

export function isAbruptCallLeave(history: ConversationMessage[], phrases: readonly string[]): boolean {
  const last = lastPlayerSentenceOfCall(history);
  return !last || !containsFarewell(last, phrases);
}

export function previousCallLeftAbruptly(history: ConversationMessage[], character: RuntimeCharacter): boolean {
  const start = currentCallIndex(history);
  if (start < 0 || history[start].role !== character) return false;
  if (history.slice(start + 1).some((message) => message.role === 'user')) return false;
  return lastCallWithCharacterEndedAbruptly(history.slice(0, start), character);
}

export function isRecallOfCharacter(history: ConversationMessage[], character: RuntimeCharacter): boolean {
  const start = currentCallIndex(history);
  if (start < 0 || history[start].role !== character) return false;
  return history.slice(0, start).some((message) => message.callStart && message.role === character);
}

export function earlierSelfIntroductions(history: ConversationMessage[], character: RuntimeCharacter): string | undefined {
  const start = currentCallIndex(history);
  if (start < 0 || history[start].role !== character) return undefined;
  const quotes: string[] = [];
  let inOwnCall = false;
  for (const message of history.slice(0, start)) {
    if (message.callStart) inOwnCall = message.role === character;
    else if (inOwnCall && message.role === 'user' && SELF_INTRODUCTION.test(message.content)) {
      const quote = message.content.replace(/\s+/g, ' ').trim().slice(0, EARLIER_INTRODUCTION_MAX_CHARS);
      if (!quotes.includes(quote)) quotes.push(quote);
    }
  }
  return quotes.length ? `Tout à l'heure, cette personne t'a dit : ${quotes.slice(-2).map((quote) => `« ${quote} »`).join(' puis ')}.` : undefined;
}
