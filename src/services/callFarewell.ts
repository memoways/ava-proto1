import type { ConversationMessage, RuntimeCharacter } from '@/types';

/**
 * Farewell of the player (decision 5, 2 Dec 2026). The code looks for one of these phrases in the player's last
 * sentence of the call. Editable in Expérience › « Formules d'au revoir »; this list is only the default.
 * Matching ignores case, accents and punctuation, and finds the phrase anywhere in the sentence.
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
  return phrases.some(phrase => {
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

/** Index of the greeting that opened the current call (the latest call marker), or -1. */
function currentCallIndex(history: ConversationMessage[]): number {
  for (let index = history.length - 1; index >= 0; index -= 1) if (history[index].callStart) return index;
  return -1;
}

/** The player's last sentence of the current call, or null when the player said nothing in it. */
export function lastPlayerSentenceOfCall(history: ConversationMessage[]): string | null {
  const start = currentCallIndex(history);
  if (start < 0) return null;
  for (let index = history.length - 1; index > start; index -= 1) {
    const message = history[index];
    if (message.role === 'user' && message.content.trim()) return message.content;
  }
  return null;
}

/**
 * Leaving the current call with « Terminer l'appel » or the call shortcut: abrupt when the player's last sentence
 * of the call holds no farewell (including a call where the player said nothing). Only these two exits call it;
 * the timer, a reload or a network cut never do.
 */
export function isAbruptCallLeave(history: ConversationMessage[], phrases: readonly string[]): boolean {
  const last = lastPlayerSentenceOfCall(history);
  return !last || !containsFarewell(last, phrases);
}

/**
 * Decision 6: the character recalled in the same session learns once that the player left its previous call
 * without a word. Only for its own previous call (another character's close never counts), only on the first
 * player turn of the new call, only from this session's log (a new session starts with an empty log).
 * `history` excludes the current player message, as given to the character's turn.
 */
export function previousCallLeftAbruptly(history: ConversationMessage[], character: RuntimeCharacter): boolean {
  const start = currentCallIndex(history);
  if (start < 0 || history[start].role !== character) return false;
  if (history.slice(start + 1).some(message => message.role === 'user')) return false;
  return lastCallWithCharacterEndedAbruptly(history.slice(0, start), character);
}

/** Whether this character's latest call in the log was closed abruptly (old sessions: never). */
export function lastCallWithCharacterEndedAbruptly(history: ConversationMessage[], character: RuntimeCharacter): boolean {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const message = history[index];
    if (message.callStart && message.role === character) return message.callClose?.abrupt === true;
  }
  return false;
}

/**
 * Same-session recall (3 Dec 2026, Ulrich's call test: Max recalled after a cut answered as if nothing had happened,
 * nearly word for word). True on every turn of a call with this character when it already had an earlier call in
 * this session. The session is the identity: same session, same person, whatever name the player gives.
 */
export function isRecallOfCharacter(history: ConversationMessage[], character: RuntimeCharacter): boolean {
  const start = currentCallIndex(history);
  if (start < 0 || history[start].role !== character) return false;
  return history.slice(0, start).some(message => message.callStart && message.role === character);
}

/** Fixed, shared by the character and the GM through the experience frame; no imposed sentence. */
export const RECALL_CONTEXT = 'RAPPEL DANS LA MÊME SESSION : tu as déjà parlé avec cette même personne tout à l\'heure, dans cette session. C\'est bien elle, même si elle ne redonne pas son nom. Si elle donne un autre prénom que tout à l\'heure, ne laisse pas passer : étonne-toi tout de suite avec tes mots, rappelle-lui le prénom d\'avant et demande-lui lequel est le sien. Ne te présente pas de nouveau, ne refais pas l\'accueil d\'un premier appel, ne redis pas ce que tu lui as déjà dit : reprends là où vous en étiez.';

/** Fixed, shared by the character and the GM; mandatory on the first reply of the recall (3 Dec 2026). */
export const ABRUPT_LEAVE_CONTEXT = 'CONTINUITÉ DE L\'APPEL : la dernière fois, cette même personne a quitté ton appel d\'un coup, sans rien dire, sans au revoir. Dans cette première réponse, relève-le d\'abord avec tes propres mots et selon ton caractère (surprise, inquiétude, agacement léger…) et demande-lui ce qui s\'est passé. Ta réplique s\'arrête sur cette question : laisse-la répondre avant de parler d\'autre chose. N\'en fais ni un reproche répété ni le seul sujet.';

/** A player sentence that may carry a name (« c'est Tagada », « je m'appelle Paul »): a capitalised word follows. */
export const SELF_INTRODUCTION = /(?:^|[^\p{L}])(?:[Cc]['’]est|[Jj]e m['’]appelle|[Jj]e suis|[Ii]ci)\s+(?!(?:Max|Emma|Ava|Léo|Mona)(?![\p{L}]))\p{Lu}\p{Ll}+/u;
export const EARLIER_INTRODUCTION_MAX_CHARS = 120;

/**
 * 3 Dec 2026 (Ulrich: « Tagada », then « Ulrich » on the recall, no reaction). The words the player used to name
 * themself in this character's earlier calls of the session, quoted so the character can notice another name even
 * once that call has left its history window. No name is extracted: the model reads the quote. Max two, latest kept.
 * Another character's calls never count.
 */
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
  return quotes.length ? `Tout à l'heure, cette personne t'a dit : ${quotes.slice(-2).map(quote => `« ${quote} »`).join(' puis ')}.` : undefined;
}
