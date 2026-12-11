import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { getLexicon } from './lexicon';
import { frLexicon } from './lexicon/fr';

/**
 * Farewell of the player (decision 5, 2 Dec 2026). The code looks for one of these phrases in the player's last
 * sentence of the call. Editable in Conversation › « Formules d'au revoir »; this list is only the default.
 * Matching ignores case, accents and punctuation, and finds the phrase anywhere in the sentence.
 * Another session language adds the phrases of its lexicon to this list (lot M5).
 */
export const DEFAULT_CALL_FAREWELL_PHRASES: readonly string[] = [
  'au revoir', 'aurevoir', 'salut', 'à plus', 'à plus tard', 'à bientôt', 'à la prochaine', 'à tout à l’heure',
  'à demain', 'bye', 'bye bye', 'ciao', 'tchao', 'adieu', 'bonne soirée', 'bonne journée', 'bonne nuit', 'bonne fin de journée',
  'je te laisse', 'je vous laisse', 'je dois y aller', 'je dois te laisser', 'je dois vous laisser', 'il faut que j’y aille',
  'je raccroche', 'on se rappelle', 'je te rappelle', 'je vous rappelle', 'prends soin de toi', 'prenez soin de vous',
];

export const CALL_FAREWELL_MAX_PHRASES = 60;
export const CALL_FAREWELL_MAX_PHRASE_CHARS = 60;

/** Lower case, no accents, apostrophes and punctuation as spaces, single spaces. */
export function normalizeFarewellText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * Admin list: an array or one phrase per line. Blank, duplicate (after normalisation) and overlong phrases are
 * dropped; an empty result falls back to the default list, so clearing the field never turns every leave abrupt.
 */
export function normalizeCallFarewellPhrases(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\r?\n/) : null;
  if (!raw) return [...DEFAULT_CALL_FAREWELL_PHRASES];
  const seen = new Set<string>();
  const phrases: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const phrase = item.trim();
    const key = normalizeFarewellText(phrase);
    if (!key || phrase.length > CALL_FAREWELL_MAX_PHRASE_CHARS || seen.has(key)) continue;
    seen.add(key);
    phrases.push(phrase);
    if (phrases.length >= CALL_FAREWELL_MAX_PHRASES) break;
  }
  return phrases.length ? phrases : [...DEFAULT_CALL_FAREWELL_PHRASES];
}

/** True when a whole-word farewell phrase appears anywhere in the text. */
export function containsFarewell(text: string, phrases: readonly string[]): boolean {
  const haystack = ` ${normalizeFarewellText(text)} `;
  if (!haystack.trim()) return false;
  return [...phrases, ...getLexicon().player.farewellPhrases].some(phrase => {
    const needle = normalizeFarewellText(phrase);
    return Boolean(needle) && haystack.includes(` ${needle} `);
  });
}

/**
 * A farewell is a normal line (complément A2): the character answers it and never hangs up on that word alone.
 * A director « end » decided on the turn of a farewell is therefore ignored; the player leaves with the buttons.
 * The GM rule « le personnage ne raccroche jamais de lui-même » stays in its prompt.
 */
export function directorMayEndAfter(playerSentence: string, phrases: readonly string[]): boolean {
  return !containsFarewell(playerSentence, phrases);
}

/** Whether this character's latest call in the log was closed abruptly (old sessions: never). */
export function lastCallWithCharacterEndedAbruptly(history: ConversationMessage[], character: RuntimeCharacter): boolean {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const message = history[index];
    if (message.callStart && message.role === character) return message.callClose?.abrupt === true;
  }
  return false;
}

/** Fixed, shared by the character and the GM through the experience frame; no imposed sentence. */
export const RECALL_CONTEXT = 'RAPPEL DANS LA MÊME SESSION : tu as déjà parlé avec cette même personne tout à l\'heure, dans cette session. C\'est bien elle, même si elle ne redonne pas son nom. Si elle donne un autre prénom que tout à l\'heure, ne laisse pas passer : étonne-toi tout de suite avec tes mots, rappelle-lui le prénom d\'avant et demande-lui lequel est le sien. Ne te présente pas de nouveau, ne refais pas l\'accueil d\'un premier appel, ne redis pas ce que tu lui as déjà dit : reprends là où vous en étiez.';

/** Fixed, shared by the character and the GM; mandatory on the first reply of the recall (3 Dec 2026). */
export const ABRUPT_LEAVE_CONTEXT = 'CONTINUITÉ DE L\'APPEL : la dernière fois, cette même personne a quitté ton appel d\'un coup, sans rien dire, sans au revoir. Dans cette première réponse, relève-le d\'abord avec tes propres mots et selon ton caractère (surprise, inquiétude, agacement léger…) et demande-lui ce qui s\'est passé. Ta réplique s\'arrête sur cette question : laisse-la répondre avant de parler d\'autre chose. N\'en fais ni un reproche répété ni le seul sujet.';

/** French rule, kept for the legacy oracle of the call state: the live reading takes the session language's (`lexicon/`). */
export const SELF_INTRODUCTION = frLexicon.player.selfIntroduction;
export const EARLIER_INTRODUCTION_MAX_CHARS = 120;
