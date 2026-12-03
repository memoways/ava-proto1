import { describe, expect, it } from 'vitest';
import { asksForAccount } from './accountRequest';
import { replyLimitForTurn } from './speechPace';
import { buildResponseStreamContract, validateRecoverySpeech } from './responseIntentStream';

// Player sentences of the call of 3 December (sandbox-ulrich, session 42d6f8b1).
const ASKED = [
  'Salut Max, j’aimerais savoir comment tu vas et puis surtout est-ce que tu veux me raconter ce qui s’est passé devant le chalet hier',
  'tu peux me mendire plus',
  'Ok, je comprends. Mais tu peux raconter toute la scène d’avant le chalet, vraiment tout.',
  'Moi ce qui m’intéresse, c’est qui s’est passé avant, avant en ce moment-là',
  'Qu’est-ce que, mais raconte-moi plus en détail.',
  'Et raconte-moi ce qui s’est passé à l’hôtel, mais vraiment en détail',
  'Et puis après,',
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

  it('announces room and a closing check, never a limit to talk about', () => {
    const contract = buildResponseStreamContract(700, undefined, limit('Raconte-moi.'));
    expect(contract).toContain('Place de ce récit : environ 70 mots');
    expect(contract).toContain('sans annoncer que tu ne pourras pas tout dire');
    expect(contract).toContain('Un seul moment par réplique');
    expect(contract).toContain('Ce n\'est pas une déposition');
    expect(contract).toContain('veut savoir, ou s\'il a une question');
    expect(contract).not.toMatch(/dans l'ordre|un moment après l'autre/);
    expect(contract).not.toMatch(/ce qui dépasse n'est pas prononcé|n'en prends qu'une chose|tu n'énumères jamais/);
  });

  // Call 78c1bb7e: accounts of short sentences ran past the announced count and lost their check question.
  it('speaks an account of short sentences past the announced count, closing question included', () => {
    const account = `${Array.from({ length: 12 }, (_, i) => `Je revois la porte ${i}.`).join(' ')} C’est ça que tu voulais savoir ?`;
    const context = { characterKey: 'max' as const, displayName: 'Max Lorenzo', characterId: '11111111-1111-4111-8111-111111111111', notionPageId: '30362322e5958011ad7bffb1ed6772bc', environmentId: 'sandbox-ulrich', promptUpdatedAt: '2026-10-13T00:00:00Z' };
    expect(validateRecoverySpeech(account, context, true, limit('Raconte-moi.'))).toBe(account);
    expect(validateRecoverySpeech(account, context, true, limit('Tu vas bien ?'))).not.toContain('voulais savoir');
  });
});
