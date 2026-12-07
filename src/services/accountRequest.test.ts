import { describe, expect, it } from 'vitest';
import { asksForAccount, continuesAccount } from './accountRequest';
import { addressesInterlocutor, replyLimitForTurn } from './speechPace';
import { callStateFromHistory, selectAccountState, selectSouvenirsToSetAside } from './callState';
import { buildResponseStreamContract, validateRecoverySpeech } from './responseIntentStream';
import type { ConversationMessage } from '@/types';

// Player sentences of the call of 3 December (sandbox-ulrich, session 42d6f8b1).
const ASKED = [
  'Salut Max, j’aimerais savoir comment tu vas et puis surtout est-ce que tu veux me raconter ce qui s’est passé devant le chalet hier',
  'tu peux me mendire plus',
  'Ok, je comprends. Mais tu peux raconter toute la scène d’avant le chalet, vraiment tout.',
  'Moi ce qui m’intéresse, c’est qui s’est passé avant, avant en ce moment-là',
  'Qu’est-ce que, mais raconte-moi plus en détail.',
  'Et raconte-moi ce qui s’est passé à l’hôtel, mais vraiment en détail',
  'Et puis après,',
  'chalet. Et puis après,',
  'D’accord. Puis, après',
  'Dis-m’en plus.',
  'Continue.',
  'Explique-moi.',
  'What happened at the chalet?',
];
const NOT_ASKED = [
  'Tu as fait quoi avec le fusil',
  'Mais pourquoi tu as pointé le fusil sur ta femme et ta fille',
  'Comment ça Pourquoi il sortait pas',
  'Es-tu tu disais quoi juste avant Je n’ai pas entendu.',
  'Je te raconte ma journée si tu veux.',
  'Arrête de raconter.',
  'Ne me raconte pas ça.',
  'On se dira plus tard.',
  'Je ne sais pas trop quoi te dire. Après la pandémie ?',
  'Ja, per.',
  'Après la pandémie, tu feras quoi ?',
  '',
];

describe('a request to be told gives room from the first exchange', () => {
  it.each(ASKED)('reads « %s » as a request', (text) => expect(asksForAccount(text)).toBe(true));
  it.each(NOT_ASKED)('leaves « %s » to the crescendo', (text) => expect(asksForAccount(text)).toBe(false));

  const limit = (playerText: string, exchange = 1, evidence: ('hostility' | 'boundary_pressure')[] = []) =>
    replyLimitForTurn({ exchange, relationship: { tier: 'contact', evidence }, playerText });

  it('opens the account at any stage, held only by hostility', () => {
    expect(limit('Raconte-moi.')).toMatchObject({ stage: 'account', maxSentences: 8, words: 70, cutSentences: 14, cutWords: 105 });
    expect(limit('Raconte-moi.', 7, ['boundary_pressure']).stage).toBe('account');
    expect(limit('Raconte-moi.', 7, ['hostility']).stage).toBe('held_back');
    expect(limit('Tu as fait quoi ?').stage).toBe('opening');
  });

  it('announces room and a costly telling, never a limit to talk about', () => {
    const contract = buildResponseStreamContract(700, undefined, limit('Raconte-moi.'));
    expect(contract).toContain('Place de ce récit : environ 70 mots');
    expect(contract).toContain('sans annoncer que tu ne pourras pas tout dire');
    expect(contract).toContain('Un seul moment par réplique');
    expect(contract).toContain('Raconter te coûte');
    expect(contract).toContain('ni si c\'est cela qu\'on voulait savoir');
    expect(contract).toContain('tu cales sur quelque chose');
    expect(contract).not.toContain('question finale comprise');
    expect(contract).not.toMatch(/dans l'ordre|un moment après l'autre/);
    expect(contract).not.toMatch(/ce qui dépasse n'est pas prononcé|n'en prends qu'une chose|tu n'énumères jamais/);
  });

  // Call 78c1bb7e: accounts of short sentences ran past the announced count and lost their ending.
  it('speaks an account of short sentences past the announced count, closing sentence included', () => {
    const account = `${Array.from({ length: 12 }, (_, i) => `Je revois la porte ${i}.`).join(' ')} Je peux pas.`;
    const context = { characterKey: 'max' as const, displayName: 'Max Lorenzo', characterId: '11111111-1111-4111-8111-111111111111', notionPageId: '30362322e5958011ad7bffb1ed6772bc', environmentId: 'sandbox-ulrich', promptUpdatedAt: '2026-10-13T00:00:00Z' };
    expect(validateRecoverySpeech(account, context, true, limit('Raconte-moi.'))).toBe(account);
    expect(validateRecoverySpeech(account, context, true, limit('Tu vas bien ?'))).not.toContain('Je peux pas');
  });
});

// Call 2a281016 (4 December): the same satisfaction check closed every account, and « pourquoi pas » was not heard.
describe('the accounts of a call do not end the same way', () => {
  const user = (content: string): ConversationMessage => ({ role: 'user', content, spokenWith: 'max', timestamp: 0 });
  const max = (content: string): ConversationMessage => ({ role: 'max', content, spokenWith: 'max', timestamp: 0 });
  const turn = (playerText: string, history: ConversationMessage[] = []) =>
    replyLimitForTurn({ exchange: 1, relationship: { tier: 'contact', evidence: [] }, playerText,
      account: selectAccountState(callStateFromHistory(history), 'max') });
  const told = (count: number, reply = 'Je peux pas.') =>
    Array.from({ length: count }, () => [user('Raconte-moi.'), max(reply)]).flat();

  it('stalls, then holds a detail, then asks, then starts over', () => {
    expect([0, 1, 2, 3].map((count) => turn('Raconte-moi.', told(count)).ending)).toEqual(['stall', 'detail', 'question', 'stall']);
  });

  it('starts over on a new call and ignores an unheard account', () => {
    const recalled: ConversationMessage[] = [...told(2), { ...max('Oui ?'), callStart: {} as ConversationMessage['callStart'] }];
    expect(turn('Raconte-moi.', recalled).ending).toBe('stall');
    const unheard: ConversationMessage = { ...max('Je…'), delivery: { delivered: '', playedSamples: 0, sampleRate: 24000 } as ConversationMessage['delivery'] };
    expect(turn('Raconte-moi.', [user('Raconte-moi.'), unheard]).ending).toBe('stall');
  });

  it('reminds a question turn of the questions already asked to the player', () => {
    const history = told(2, 'Je revois la porte. Toi, tu aurais fait quoi ? Pourquoi moi ?');
    const guidance = turn('Raconte-moi.', history).guidance;
    expect(guidance).toContain('Tu as déjà demandé : « Toi, tu aurais fait quoi ? »');
    expect(guidance).not.toContain('« Pourquoi moi ?');
    expect(turn('Raconte-moi.', told(1, 'Tu aurais fait quoi ?')).guidance).not.toContain('Tu as déjà demandé');
  });

  it.each(['J’ai dit pourquoi pas.', 'Oui, vas-y.', 'Je t’écoute.', 'Je veux bien'])('reads « %s » as more, only after a request', (text) => {
    expect(turn(text, [user('Raconte-moi.'), max('Je peux pas.'), user('Poklopa.'), max('Tu peux répéter ?')]).stage).toBe('account');
    expect(turn(text).stage).toBe('opening');
    expect(turn(text, [...told(1), user('Tu vas bien ?'), max('Non.'), user('Tu dors ?'), max('Non.')]).stage).toBe('opening');
  });

  const context = { characterKey: 'max' as const, displayName: 'Max Lorenzo', characterId: '11111111-1111-4111-8111-111111111111', notionPageId: '30362322e5958011ad7bffb1ed6772bc', environmentId: 'sandbox-ulrich', promptUpdatedAt: '2026-10-13T00:00:00Z' };
  const speak = (text: string, playerText: string, history: ConversationMessage[] = []) =>
    validateRecoverySpeech(text, context, true, turn(playerText, history));

  it.each([
    'C’est ce moment-là que tu veux que je raconte, ou tu as une question précise ?',
    'C’est ça que tu veux savoir, ou tu veux rester sur ce moment-là ?',
    'C’est ce que vous vouliez entendre ?',
    'Tu veux que je continue ?',
    'Tu as d’autres questions ?',
  ])('never speaks the check « %s »', (check) => {
    for (const playerText of ['Raconte-moi.', 'Tu vas bien ?']) expect(speak(`Je revois la porte. ${check}`, playerText)).toBe('Je revois la porte.');
  });

  it.each(['Tu dors ?', 'T’aurais tiré ?', 'Qu’est-ce que ton père aurait fait ?', 'Vous le croyez ?'])('reads « %s » as spoken to the player', (q) =>
    expect(addressesInterlocutor(q)).toBe(true));
  it.each(['Pourquoi moi ?', 'Où est-elle ?', 'Et cette tête ?'])('reads « %s » as a question to himself', (q) =>
    expect(addressesInterlocutor(q)).toBe(false));

  it('keeps a question to the player only on the turn that ends on one', () => {
    const reply = 'Pourquoi j’ai fait ça ? Je revois la porte. Toi, tu le regarderais comment ?';
    expect(speak(reply, 'Raconte-moi.')).toBe('Pourquoi j’ai fait ça ? Je revois la porte.');
    expect(speak(reply, 'Raconte-moi.', told(2))).toBe(reply);
    expect(speak(reply, 'Tu vas bien ?')).toBe('Pourquoi j’ai fait ça ?');
  });
});

// Call 973aea25 (4 December): « Max repeats a lot of information ».
describe('a follow-up of an account brings something else', () => {
  const user = (content: string): ConversationMessage => ({ role: 'user', content, spokenWith: 'max', timestamp: 0 });
  const max = (...souvenirs: string[]): ConversationMessage => ({ role: 'max', content: 'Je revois la porte.', spokenWith: 'max', timestamp: 0,
    pipeline: { prompt: { variant: 'optimized_v3', systemChars: 0, limitChars: 0, sections: [], souvenirs } } });
  const history = [user('Raconte-moi.'), max('a', 'b'), user('Et après.'), max('b', 'c')];
  // Read from the call state (S4 lot 2), as the search reads it.
  const souvenirsToSetAside = (log: ConversationMessage[], playerText: string) =>
    selectSouvenirsToSetAside(callStateFromHistory(log), 'max', playerText);

  it.each(['chalet. Et puis après,', 'Et après.', 'D’accord. Puis, après', 'Continue.', 'Dis-m’en plus.', 'And then?'])(
    'reads « %s » as asking for the rest', (text) => expect(continuesAccount(text)).toBe(true));
  it.each(['Raconte-moi ce qui s’est passé à l’hôtel.', 'Après la pandémie, tu feras quoi ?', 'Continue à parler d’Ava.', 'Arrête de raconter.'])(
    'reads « %s » as something else', (text) => expect(continuesAccount(text)).toBe(false));

  it('sets aside what was already received, only on a follow-up', () => {
    expect([...souvenirsToSetAside(history, 'Et puis après,')]).toEqual(['a', 'b', 'c']);
    expect([...souvenirsToSetAside(history, 'Pourquoi pas.')]).toEqual(['a', 'b', 'c']);
    expect(souvenirsToSetAside(history, 'Raconte-moi l’hôtel.').size).toBe(0);
    expect(souvenirsToSetAside([user('Tu vas bien ?'), max('a')], 'Pourquoi pas.').size).toBe(0);
  });

  it('starts over on a new call and keeps what was never heard', () => {
    const recalled: ConversationMessage = { ...max(), callStart: {} as ConversationMessage['callStart'] };
    expect([...souvenirsToSetAside([...history, recalled, max('d')], 'Et après.')]).toEqual(['d']);
    const unheard: ConversationMessage = { ...max('e'), delivery: { delivered: '', playedSamples: 0, sampleRate: 24000 } as ConversationMessage['delivery'] };
    expect(souvenirsToSetAside([user('Raconte-moi.'), unheard], 'Et après.').size).toBe(0);
  });
});
