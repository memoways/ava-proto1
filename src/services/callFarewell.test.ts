import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import {
  ABRUPT_LEAVE_CONTEXT, DEFAULT_CALL_FAREWELL_PHRASES, containsFarewell, lastCallWithCharacterEndedAbruptly,
  directorMayEndAfter, normalizeCallFarewellPhrases, RECALL_CONTEXT, EARLIER_INTRODUCTION_MAX_CHARS,
} from './callFarewell';
import {
  callStateFromHistory, selectEarlierSelfIntroductions, selectIsAbruptCallLeave, selectIsRecall, selectPreviousCallLeftAbruptly,
} from './callState';
import { OPENING_PHASE_CONTEXT } from './volunteerBriefing';
import { OPTIMIZED_V3_LIMITS } from '@/agents/maxOptimizedPromptCompiler';
import { EXPERIENCE_DIRECTOR_SYSTEM_PROMPT } from '@/agents/gameMasterPRD4';
import { closedCallHistory, newCall, readPendingCallClose, savePendingCallClose, type CallClose } from './callCycle';
import { characterRecallGreeting, greetingDelivery } from './characterConversationContinuity';
import { buildExperienceFrame } from './experienceFrame';
import { sliceConversationForCharacter } from './characterConversation';
import type { ConversationMessage, RuntimeCharacter } from '@/types';

const phrases = DEFAULT_CALL_FAREWELL_PHRASES;
// Read from the call state (S4 lot 2), as the turn and the hang-up read them.
const isAbruptCallLeave = (history: ConversationMessage[], given: readonly string[]) =>
  selectIsAbruptCallLeave(callStateFromHistory(history), given);
const lastPlayerSentenceOfCall = (history: ConversationMessage[]) => callStateFromHistory(history).lastPlayerSentenceOfCall;
const previousCallLeftAbruptly = (history: ConversationMessage[], character: RuntimeCharacter) =>
  selectPreviousCallLeftAbruptly(callStateFromHistory(history), character);
const isRecallOfCharacter = (history: ConversationMessage[], character: RuntimeCharacter) =>
  selectIsRecall(callStateFromHistory(history), character);
const earlierSelfIntroductions = (history: ConversationMessage[], character: RuntimeCharacter) =>
  selectEarlierSelfIntroductions(callStateFromHistory(history), character);
let clock = 1000;
const greeting = (character: RuntimeCharacter, content = 'Allô.'): ConversationMessage =>
  ({ role: character, spokenWith: character, content, timestamp: clock += 10, callStart: newCall(900, 600, clock) });
const player = (character: RuntimeCharacter, content: string): ConversationMessage =>
  ({ role: 'user', spokenWith: character, content, timestamp: clock += 10 });
const reply = (character: RuntimeCharacter, content: string): ConversationMessage =>
  ({ role: character, spokenWith: character, content, timestamp: clock += 10,
    delivery: greetingDelivery(`t${clock}`, 1, character, content, { status: 'played', started: true }) });
/** Mirrors handleHangUp: the abrupt flag is computed from the call at click time, then stored on its close. */
const hangUp = (history: ConversationMessage[], extra: Partial<CallClose> = {}) =>
  closedCallHistory(history, { at: clock += 10, remainingSeconds: 300, reason: 'user_hangup',
    abrupt: isAbruptCallLeave(history, phrases), ...extra });

describe('farewell detection in the player\'s last sentence', () => {
  it('finds a farewell whatever the case, accents or punctuation', () => {
    expect(containsFarewell('AU REVOIR !', phrases)).toBe(true);
    expect(containsFarewell('a bientot', phrases)).toBe(true);
    expect(containsFarewell('À BIENTÔT, Max.', phrases)).toBe(true);
    expect(containsFarewell('Bonne soirée…', phrases)).toBe(true);
    expect(containsFarewell("Bon, il faut que j'y aille", phrases)).toBe(true);
    expect(containsFarewell('Ciao', phrases)).toBe(true);
  });
  it('finds a farewell in the middle of the sentence', () => {
    expect(containsFarewell('Merci pour tout, au revoir et prends soin de toi Max', phrases)).toBe(true);
    expect(containsFarewell('Bon je te laisse, on se reparle', phrases)).toBe(true);
  });
  it('does not match a phrase inside another word or a plain sentence', () => {
    expect(containsFarewell('Je ne sais pas quoi te dire.', phrases)).toBe(false);
    expect(containsFarewell('Tu as bien bossé sur ce projet', phrases)).toBe(false); // « bye » inside nothing
    expect(containsFarewell('Les salutations distinguées', phrases)).toBe(false); // « salut » inside a word
    expect(containsFarewell('', phrases)).toBe(false);
  });
  it('reads only the player\'s last sentence of the current call', () => {
    const history = [greeting('max'), player('max', 'Au revoir !'), reply('max', 'Attendez…'), player('max', 'Une dernière question.')];
    expect(lastPlayerSentenceOfCall(history)).toBe('Une dernière question.');
    expect(isAbruptCallLeave(history, phrases)).toBe(true);
    const previous = [greeting('max'), player('max', 'Au revoir'), greeting('max')];
    expect(lastPlayerSentenceOfCall(previous)).toBeNull(); // a farewell of the previous call never counts
  });
  it('a farewell followed by the character\'s answer still counts: the character replies, then the player leaves', () => {
    const history = [greeting('max'), player('max', 'Bon, salut Max.'), reply('max', 'Salut. Prenez soin de vous.')];
    expect(isAbruptCallLeave(history, phrases)).toBe(false);
  });
  it('a call where the player said nothing ends abruptly', () => {
    expect(isAbruptCallLeave([greeting('emma')], phrases)).toBe(true);
  });
  it('normalises the admin list: lines, blanks, duplicates, empty falls back to the default', () => {
    expect(normalizeCallFarewellPhrases('À plus\n\n  a plus \nCiao')).toEqual(['À plus', 'Ciao']);
    expect(normalizeCallFarewellPhrases(['', '  '])).toEqual([...DEFAULT_CALL_FAREWELL_PHRASES]);
    expect(normalizeCallFarewellPhrases(undefined)).toEqual([...DEFAULT_CALL_FAREWELL_PHRASES]);
    expect(normalizeCallFarewellPhrases(['x'.repeat(61), 'Tchüss'])).toEqual(['Tchüss']);
    expect(containsFarewell('ok tchuss', normalizeCallFarewellPhrases(['Tchüss']))).toBe(true);
  });
});

describe('a farewell is answered like any line', () => {
  it('the GM can never end the experience on the turn of a farewell; its rule against hanging up stays', () => {
    expect(directorMayEndAfter('Bon, au revoir Max', phrases)).toBe(false);
    expect(directorMayEndAfter('Je pense qu’on a fait le tour.', phrases)).toBe(true);
    expect(EXPERIENCE_DIRECTOR_SYSTEM_PROMPT).toContain('Le personnage ne raccroche jamais de lui-même');
  });
});

describe('abrupt leave memory, same session and same character only', () => {
  it('marks the close and reminds the same character once, on the first turn of the recall', () => {
    const first = [greeting('max'), player('max', 'Tu connais Emma ?'), reply('max', 'Oui.')];
    const closed = hangUp(first);
    expect(closed[0].callClose).toMatchObject({ reason: 'user_hangup', abrupt: true });
    const recall = [...closed, greeting('max', characterRecallGreeting('max', closed, 'Allô'))];
    expect(recall.at(-1)!.content).toBe('Allô. Oui, c’est Max.');
    expect(previousCallLeftAbruptly(recall, 'max')).toBe(true);
    const frame = buildExperienceFrame({ config: null, filmAnswer: 'vu', abruptLeave: previousCallLeftAbruptly(recall, 'max') });
    expect(frame.prompt).toContain(ABRUPT_LEAVE_CONTEXT);
    // Second player turn of the recall: the reminder is gone.
    const later = [...recall, player('max', 'Désolé.'), reply('max', 'Ce n’est rien.')];
    expect(previousCallLeftAbruptly(later, 'max')).toBe(false);
  });
  it('no reminder after a farewell, and a warm recall greeting', () => {
    const closed = hangUp([greeting('max'), player('max', 'Merci, au revoir.'), reply('max', 'Au revoir.')]);
    expect(closed[0].callClose?.abrupt).toBe(false);
    const recall = [...closed, greeting('max', characterRecallGreeting('max', closed, 'Allô'))];
    expect(previousCallLeftAbruptly(recall, 'max')).toBe(false);
    expect(recall.at(-1)!.content).not.toBe('Allô. Oui, c’est Max.');
  });
  it('never leaks to another character', () => {
    const closed = hangUp([greeting('max'), player('max', 'Bon.')]);
    const emmaCall = [...closed, greeting('emma')];
    expect(previousCallLeftAbruptly(emmaCall, 'emma')).toBe(false);
    expect(previousCallLeftAbruptly(sliceConversationForCharacter(emmaCall, 'emma'), 'emma')).toBe(false);
    expect(characterRecallGreeting('emma', closed, 'Allô ?')).toBe('Allô ?');
    // Max recalled after Emma: his own previous call still counts, Emma's farewell does not erase it.
    const emmaClosed = hangUp([...emmaCall, player('emma', 'À bientôt Emma')]);
    const maxRecall = [...emmaClosed, greeting('max')];
    expect(emmaClosed.find(m => m.role === 'emma' && m.callStart)?.callClose?.abrupt).toBe(false);
    expect(previousCallLeftAbruptly(sliceConversationForCharacter(maxRecall, 'max'), 'max')).toBe(true);
  });
  it('same session, same person: every turn of a recall says so, whatever the name (3 Dec 2026, Max)', () => {
    const first = [greeting('max'), player('max', 'Salut Max, comment tu vas'), reply('max', 'Je tiens, mais ça ne va pas vraiment.')];
    expect(isRecallOfCharacter(first, 'max')).toBe(false);
    const closed = hangUp(first);
    const recall = [...closed, greeting('max', characterRecallGreeting('max', closed, 'Allô')), player('max', 'Ici Paul'), reply('max', 'Oui.')];
    expect(isRecallOfCharacter(recall, 'max')).toBe(true);
    expect(isRecallOfCharacter(sliceConversationForCharacter(recall, 'max'), 'max')).toBe(true);
    // Emma's first call after Max is not a recall for her.
    expect(isRecallOfCharacter([...closed, greeting('emma')], 'emma')).toBe(false);
    const frame = buildExperienceFrame({ config: null, filmAnswer: 'vu', recall: true, abruptLeave: true });
    expect(frame.prompt).toContain(RECALL_CONTEXT);
    expect(RECALL_CONTEXT).toMatch(/autre prénom que tout à l'heure, ne laisse pas passer/);
    expect(RECALL_CONTEXT).toMatch(/ne redis pas ce que tu lui as déjà dit/);
    // The cut is no longer optional: raised first, with a question, once.
    expect(ABRUPT_LEAVE_CONTEXT).toMatch(/Dans cette première réponse, relève-le d'abord/);
    expect(ABRUPT_LEAVE_CONTEXT).not.toMatch(/Tu peux le relever/);
    expect(ABRUPT_LEAVE_CONTEXT).toMatch(/s'arrête sur cette question/);
  });
  it('quotes how the player named themself earlier, to this character only (3 Dec 2026, « Tagada »)', () => {
    const first = hangUp([greeting('max'), player('max', "Bonjour Max, c'est Tagada, comment tu vas"), reply('max', 'Ça ne va pas.'), player('max', "C'est compliqué")]);
    const recall = [...first, greeting('max')];
    const quote = earlierSelfIntroductions(recall, 'max');
    expect(quote).toBe("Tout à l'heure, cette personne t'a dit : « Bonjour Max, c'est Tagada, comment tu vas ».");
    expect(earlierSelfIntroductions(first, 'max')).toBeUndefined();
    expect(earlierSelfIntroductions([...first, greeting('emma')], 'emma')).toBeUndefined();
    expect(earlierSelfIntroductions([...hangUp([greeting('max'), player('max', "C'est Emma qui parle ?")]), greeting('max')], 'max')).toBeUndefined();
    expect(buildExperienceFrame({ config: null, filmAnswer: 'vu', recall: true, earlierIntroductions: quote }).prompt).toContain('Tagada');
  });
  it('the worst case of fixed facts and the default frame fits the frame section', () => {
    const facts = buildExperienceFrame({ config: null, filmAnswer: 'pas_vu', openingPhase: true, recall: true, abruptLeave: true });
    expect(facts.prompt).toContain(OPENING_PHASE_CONTEXT);
    const longest = `Tout à l'heure, cette personne t'a dit : « ${'a'.repeat(EARLIER_INTRODUCTION_MAX_CHARS)} » puis « ${'b'.repeat(EARLIER_INTRODUCTION_MAX_CHARS)} ».`;
    const withFrame = buildExperienceFrame({ config: { enabled: true } as never, filmAnswer: 'pas_vu', openingPhase: true, recall: true, abruptLeave: true, earlierIntroductions: longest });
    expect(withFrame.prompt.length).toBeLessThanOrEqual(OPTIMIZED_V3_LIMITS.frameChars);
  });
  it('a new session starts with an empty log: no memory', () => {
    expect(previousCallLeftAbruptly([greeting('max')], 'max')).toBe(false);
    expect(lastCallWithCharacterEndedAbruptly([], 'max')).toBe(false);
  });
  it('timer, reload or network cut never write an abrupt leave', () => {
    // The timer ends the experience without this flag; a pending close saved offline keeps the click's value.
    const timedOut = closedCallHistory([greeting('max'), player('max', 'Hmm.')], { at: 1, remainingSeconds: 0, reason: 'timeout_configured_duration' });
    expect(lastCallWithCharacterEndedAbruptly(timedOut, 'max')).toBe(false);
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { setItem: (k: string, v: string) => store.set(k, v), getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => store.delete(k) });
    savePendingCallClose('s', { callId: 'c', at: 1, remainingSeconds: 10, reason: 'user_hangup', revision: null, abrupt: false });
    expect(readPendingCallClose('s')).toMatchObject({ abrupt: false });
    store.set('ava:pending-call-close:s', JSON.stringify({ callId: 'c', at: 1, remainingSeconds: 10, reason: 'user_hangup', revision: null, abrupt: 'yes' }));
    expect(readPendingCallClose('s')).toBeNull();
    vi.unstubAllGlobals();
  });
  it('an old session without the flag stays readable and never reminds', () => {
    const old: ConversationMessage[] = [greeting('max'), player('max', 'Bonjour')];
    const closed = closedCallHistory(old, { at: 1, remainingSeconds: 100, reason: 'user_hangup' });
    const recall = [...closed, greeting('max')];
    expect(previousCallLeftAbruptly(recall, 'max')).toBe(false);
    expect(characterRecallGreeting('max', closed, 'Allô')).not.toBe('Allô. Oui, c’est Max.');
  });
  it('a reply cut by the hang-up never changes the verdict: only the player\'s sentences count', () => {
    const history = [greeting('emma'), player('emma', 'Je dois y aller, bonne soirée'),
      { role: 'emma', spokenWith: 'emma', content: 'Attends, je voulais', timestamp: clock += 10,
        delivery: greetingDelivery('cut', 2, 'emma', 'Attends, je voulais te dire', { status: 'cancelled', started: true }) } as ConversationMessage];
    expect(isAbruptCallLeave(history, phrases)).toBe(false);
  });
});
