import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { hasSpokenWithCharacter, sliceConversationForCharacter } from './characterConversation';
import type { ResponseDeliveryReceipt } from './responseDelivery';
import { lastCallWithCharacterEndedAbruptly } from './callFarewell';
import { identityCorrectionLine } from './characterIdentityGuard';
import { displayNameForCharacter, isCharacterKey } from './characterRegistry';
import type { ResponseOutputResult } from './streamingAvatar/types';
import { sayCharacterLine } from './locale/characterLines';
import { getSessionLocale } from './locale/runtime';
import { DEFAULT_LOCALE } from './locale/locales';

/** Scripted audio has no word alignment: partial playback stays uncertain. */
export function greetingDelivery(turnId: string, turnIndex: number, character: RuntimeCharacter, text: string,
  output?: Pick<ResponseOutputResult, 'status' | 'started'>): ResponseDeliveryReceipt {
  const complete = output?.status === 'played';
  const uncertain = !complete && output?.started ? text : '';
  return { turnId, turnIndex, character, intent: null, generated: text,
    delivered: complete ? text : '', uncertain, privateContinuation: complete || uncertain ? '' : text,
    status: complete ? 'completed' : output?.status === 'cancelled' ? 'cancelled' : output?.status === 'failed' ? 'failed' : 'unknown',
    scheduledSamples: null, playedSamples: null, sampleRate: null };
}

/** App greeting content approved by Ulrich on 2026-10-26, sandbox-ulrich only; tics lot 1 (29 Nov):
 * fewer closing questions (Max) and « … » (Emma), approved by Ulrich. The first line stays the key. */
/** Said by a character whose lines are not written yet: it names nobody and takes nothing from Max. */
const NEUTRAL_LINES: readonly string[] = ['Allô ?'];

type ScriptedLines = Partial<Record<RuntimeCharacter, readonly string[]>>;
const linesOf = (lines: ScriptedLines, character: RuntimeCharacter): readonly string[] => lines[character] ?? NEUTRAL_LINES;

const approvedSandboxGreetings: ScriptedLines = {
  max: ['Allô. Max à l’appareil. Je vous écoute.', 'Oui, c’est Max.'],
  emma: ['Allô… c’est Emma. À qui je parle ?', 'Oui… je suis là. Je vous écoute.', 'Allô, c’est Emma.'],
};

export function initialGreetingLines(character: RuntimeCharacter, openingLine: string | null, environment = 'prod'): readonly string[] {
  const line = openingLine?.trim();
  const approved = approvedSandboxGreetings[character];
  // The profile remains a single line for already published clients. An author
  // changing that reference always takes precedence over this approved repertoire.
  if (environment === 'sandbox-ulrich' && approved && line === approved[0]) return approved;
  return [line || (character === 'max' ? 'Hallo... à qui ai-je affaire ?' : 'Allô ?')];
}

/** Kept by the experience across calls, with bounded memory and no private history. */
export function createInitialGreetingSelector() {
  const calls = new Map<string, string>();
  const last = new Map<string, string>();
  return (callId: string, environment: string, character: RuntimeCharacter, openingLine: string | null): string => {
    const owner = JSON.stringify([environment, character]);
    const key = JSON.stringify([callId, environment, character]);
    const selected = calls.get(key);
    // The choice is kept in French; only what is spoken follows the session language.
    if (selected !== undefined) return sayCharacterLine(character, selected);
    const lines = initialGreetingLines(character, openingLine, environment);
    const alternatives = lines.filter(line => line !== last.get(owner));
    const available = alternatives.length ? alternatives : lines;
    const line = available[Math.floor(Math.random() * available.length)];
    calls.set(key, line);
    last.set(owner, line);
    if (calls.size > 16) calls.delete(calls.keys().next().value!);
    if (last.size > 16) last.delete(last.keys().next().value!);
    return sayCharacterLine(character, line);
  };
}

type Register = 'vous' | 'tu';

const informalAddress = /(?:^|[^\p{L}])(?:(?:tu|te|toi|ton|ta|tes)(?=$|[^\p{L}])|t['’])/giu;
const formalAddress = /(?:^|[^\p{L}])(?:vous|votre|vos)(?=$|[^\p{L}])/giu;

/**
 * The register a character already uses with the player in this call. A scripted
 * line in the middle of a call must not switch back to « vous » once the
 * character says « tu » (recette G1.2). First contact stays formal.
 */
export function characterRegister(character: RuntimeCharacter, history: ConversationMessage[]): Register {
  const own = sliceConversationForCharacter(history, character).filter(message => message.role === character);
  for (const message of own.reverse()) {
    const informal = message.content.match(informalAddress)?.length ?? 0;
    const formal = message.content.match(formalAddress)?.length ?? 0;
    if (informal !== formal) return informal > formal ? 'tu' : 'vous';
  }
  return 'vous';
}

export const recoveryLinesInformal: ScriptedLines = {
  max: [
    'Un instant. Reprends les derniers mots.',
    'Je t’ai perdu un moment. Redisons ça simplement.',
    'Attends. Tu peux reprendre la fin ?',
    'Ça a coupé. Juste la dernière phrase ?',
    'Reprends, je t’écoute.',
  ],
  emma: [
    'Pardon… La fin m’a échappé. Tu peux reprendre ?',
    'Attends, je n’ai pas tout saisi. Encore une fois ?',
    'Je suis là… Redis-moi juste la fin.',
    'Excuse-moi, ça a coupé un instant. Tu disais ?',
    'Je t’écoute. On reprend doucement ?',
  ],
  // Ava (10): proposed lines, not reviewed by Romed yet (lot A3, 30 Dec 2026).
  ava: [
    'Hein ? J’ai pas entendu la fin. Tu redis ?',
    'Attends… tu as dit quoi, à la fin ?',
    'Ça a coupé. Tu peux redire ?',
    'J’ai pas compris le bout. Tu recommences ?',
    'Je suis là. Tu disais quoi ?',
  ],
  // Léo (15): proposed lines, not reviewed by Romed yet (31 Dec 2026).
  leo: [
    'Hein ? J’ai pas capté la fin. Tu répètes ?',
    'Attends… tu as dit quoi, à la fin ?',
    'Ça a coupé. Tu peux redire ?',
    'J’ai pas suivi la fin. Tu reprends ?',
    'Ouais, je suis là. Tu disais quoi ?',
  ],
};

const recoveryLines: ScriptedLines = {
  max: [
    'Un instant. Reprenez les derniers mots.',
    'Je vous ai perdu un moment. Redisons ça simplement.',
    'Attendez. Vous pouvez reprendre la fin ?',
    'Ça a coupé. Juste la dernière phrase ?',
    'Reprenez, je vous écoute.',
  ],
  emma: [
    'Pardon… La fin m’a échappé. Vous pouvez reprendre ?',
    'Attendez, je n’ai pas tout saisi. Encore une fois ?',
    'Je suis là… Redites-moi juste la fin.',
    'Excusez-moi, ça a coupé un instant. Vous disiez ?',
    'Je vous écoute. On reprend doucement ?',
  ],
  ava: [
    'Hein ? J’ai pas entendu la fin. Vous redites ?',
    'Attendez… vous avez dit quoi, à la fin ?',
    'Ça a coupé. Vous pouvez redire ?',
    'J’ai pas compris le bout. Vous recommencez ?',
    'Je suis là. Vous disiez quoi ?',
  ],
  leo: [
    'Hein ? J’ai pas capté la fin. Vous répétez ?',
    'Attendez… vous avez dit quoi, à la fin ?',
    'Ça a coupé. Vous pouvez redire ?',
    'J’ai pas suivi la fin. Vous reprenez ?',
    'Ouais, je suis là. Vous disiez quoi ?',
  ],
};

function unusedLine(lines: readonly string[], character: RuntimeCharacter, history: ConversationMessage[]): string {
  const own = sliceConversationForCharacter(history, character).filter(message => message.role === character);
  const said = own.map(message => message.content);
  const available = lines.filter(line => !said.includes(line));
  // Exhaust the repertoire before reusing its least recently spoken line.
  if (!available.length) return [...lines].sort((a, b) => said.lastIndexOf(a) - said.lastIndexOf(b))[0];
  return available[Math.floor(Math.random() * available.length)];
}

/** Only French has two scripted registers; another language translates the formal set. */
function usesInformalLines(character: RuntimeCharacter, history: ConversationMessage[]): boolean {
  return getSessionLocale() === DEFAULT_LOCALE && characterRegister(character, history) === 'tu';
}

function spoken(lines: readonly string[], character: RuntimeCharacter): string[] {
  return lines.map(line => sayCharacterLine(character, line));
}

export function characterRecoveryLine(character: RuntimeCharacter, history: ConversationMessage[]): string {
  const lines = usesInformalLines(character, history) ? recoveryLinesInformal : recoveryLines;
  return unusedLine(spoken(linesOf(lines, character), character), character, history);
}

/** Historical: only an executed transfer event of an old session, never the other character's private words. */
export function latestCallTransfer(character: RuntimeCharacter, history: ConversationMessage[]): ConversationMessage['callTransfer'] {
  const event = sliceConversationForCharacter(history, character).reverse().find(message => message.role === character && message.callTransfer)?.callTransfer;
  if (!event || !isCharacterKey(event.from) || event.from === character || typeof event.returning !== 'boolean') return undefined;
  return { from: event.from, returning: event.returning };
}

export function canRetryCharacterResponse(error: unknown): boolean {
  if (error instanceof Error && error.name === 'AbortError') return false;
  const message = error instanceof Error ? error.message : String(error);
  if (/identity|identit|Structured data|Fiche personnage|context|\b(?:400|401|403|404)\b/i.test(message)) return false;
  return /LLM|fetch|network|timeout|timed out|Missing response|Invalid response|Incomplete response|Empty response|Response intent/i.test(message);
}

/**
 * After a previous call left without a farewell (appel par boutons lot 2): a short, neutral greeting. The character
 * reacts in its own words on its first reply, from the experience frame; no line here assumes a warm reunion.
 */
const neutralRecallGreetings: ScriptedLines = {
  max: ['Allô. Oui, c’est Max.'],
  emma: ['Allô… Oui, c’est Emma.'],
  ava: ['Allô… Oui, c’est Ava.'],
  leo: ['Allô… Ouais, c’est Léo.'],
};

const recallLines: ScriptedLines = {
  max: ['Oui, c’est de nouveau Max. Je vous écoute.', 'Me revoilà. Nous en étions où ?'],
  emma: ['Oui, c’est de nouveau Emma. Je vous écoute.', 'Me revoilà… On peut reprendre.'],
  ava: ['C’est encore Ava. Je vous écoute.', 'Me revoilà. On parlait de quoi ?'],
  leo: ['C’est encore Léo. Je vous écoute.', 'Me revoilà. On en était où ?'],
};

export const recallLinesInformal: ScriptedLines = {
  max: ['Oui, c’est de nouveau Max. Je t’écoute.', 'Me revoilà. On en était où ?'],
  emma: ['Oui, c’est de nouveau Emma. Je t’écoute.', 'Me revoilà… On peut reprendre.'],
  ava: ['C’est encore Ava. Je t’écoute.', 'Me revoilà. Tu voulais me dire quoi ?'],
  leo: ['C’est encore Léo. Je t’écoute.', 'Me revoilà. Tu voulais savoir quoi ?'],
};

/** Direct grid calls never invent a transfer by the previous character. */
export function characterRecallGreeting(character: RuntimeCharacter, history: ConversationMessage[], openingLine: string | null): string {
  if (!hasSpokenWithCharacter(history, character)) return sayCharacterLine(character, initialGreetingLines(character, openingLine)[0]);
  if (lastCallWithCharacterEndedAbruptly(history, character)) return sayCharacterLine(character, linesOf(neutralRecallGreetings, character)[0]);
  const lines = usesInformalLines(character, history) ? recallLinesInformal : recallLines;
  return unusedLine(spoken(linesOf(lines, character), character), character, history);
}

/** False while only the neutral « Allô ? » is written for a character. */
export const hasScriptedLines = (character: RuntimeCharacter): boolean => character in recallLines && character in recoveryLines;

/** Every French line a non-French session may speak for a character: the texts to translate. */
export function scriptedCharacterSources(character: RuntimeCharacter, openingLine: string | null): string[] {
  const opening = [
    ...initialGreetingLines(character, openingLine, 'prod'),
    ...initialGreetingLines(character, openingLine, 'sandbox-ulrich'),
  ];
  return [...new Set([...opening, ...linesOf(neutralRecallGreetings, character), ...linesOf(recallLines, character), ...linesOf(recoveryLines, character),
    identityCorrectionLine(displayNameForCharacter(character).split(/\s+/)[0])])];
}
