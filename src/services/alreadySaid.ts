import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { sliceConversationForCharacter } from './characterConversation';

/**
 * Tics lot 1, correctif 2: what the character already said in this call.
 * The character only receives the last few messages (8 to 10), so by turn 11 it no
 * longer sees its own words of turns 2 to 5 and says them again (« j'ai pointé le
 * fusil sur Emma, puis sur Ava » at turns 2, 3, 5 and 11 of `9d8b42a5`). This block
 * lists its own heard sentences of the current call, most recent first kept, so the
 * prompt can ask for something new. Pure and deterministic: no model, no setting.
 * Since 3 Dec 2026 the scope is the session, not only the current call: a character recalled after a cut
 * repeated its first call nearly word for word. The most recent sentences are kept first, so on a recall the
 * previous call fills the block until the new call has its own.
 */
export const ALREADY_SAID_TITLE = 'DÉJÀ DIT PAR TOI À CETTE PERSONNE';
export const ALREADY_SAID_INSTRUCTION =
  "Tu as déjà dit ces phrases à cette personne, dans cet appel ou un appel précédent de la session. Ne les redis pas, ni presque mot pour mot : si tu y reviens, dis ce qui a bougé depuis ou passe à autre chose.";

export interface AlreadySaidOptions {
  /** Sentences shorter than this are ordinary (« Oui. », « Je te passe Emma. ») and not listed. */
  minWords: number;
  maxSentences: number;
  /** Bound of the listed sentences, instruction excluded. */
  maxChars: number;
}

export const ALREADY_SAID_DEFAULTS: AlreadySaidOptions = { minWords: 6, maxSentences: 8, maxChars: 700 };

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[’']/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

/** A « … » inside a sentence (« Après… je ne sais pas ») does not end it. */
function sentences(text: string): string[] {
  return text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+|(?<=…)\s+(?=\p{Lu})/u).map((part) => part.trim()).filter(Boolean);
}

/** The character's own heard sentences of the session (most recent kept first), chronological, bounded. */
export function alreadySaidSentences(character: RuntimeCharacter, history: ConversationMessage[],
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string[] {
  const own = sliceConversationForCharacter(history, character)
    .filter((message) => message.role === character)
    .map((message) => message.content);
  return pickAlreadySaid(own, options);
}

/** Same selection from the character's own heard replies, in order (shared with the call state, S4). */
export function pickAlreadySaid(replies: readonly string[], options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string[] {
  const own = replies.flatMap((reply) => sentences(reply));
  const kept: string[] = [];
  const seen = new Set<string>();
  let chars = 0;
  for (let index = own.length - 1; index >= 0 && kept.length < options.maxSentences; index -= 1) {
    const sentence = own[index];
    const key = normalize(sentence);
    if (!key || seen.has(key) || key.split(' ').length < options.minWords) continue;
    if (chars + sentence.length > options.maxChars) break;
    seen.add(key);
    kept.push(sentence);
    chars += sentence.length;
  }
  return kept.reverse();
}

/** Prompt block, or undefined when nothing long enough was said yet. */
export function buildAlreadySaidBlock(character: RuntimeCharacter, history: ConversationMessage[],
  options: AlreadySaidOptions = ALREADY_SAID_DEFAULTS): string | undefined {
  const lines = alreadySaidSentences(character, history, options);
  return lines.length ? [ALREADY_SAID_INSTRUCTION, ...lines.map((line) => `- ${line}`)].join('\n') : undefined;
}
