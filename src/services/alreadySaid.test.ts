import { describe, expect, it } from 'vitest';
import type { ConversationMessage } from '@/types';
import { ALREADY_SAID_INSTRUCTION, ALREADY_SAID_TITLE } from './alreadySaid';
import { callStateFromHistory, selectAlreadySaidBlock, selectAlreadySaidSentences } from './callState';
import { buildOptimizedPromptAssembly } from '@/agents/maxOptimizedPromptCompiler';
import { makeCanonicalPresentFixture } from '@/agents/__fixtures__/canonicalPresentFixture';

// Read from the call state (S4 lot 2), as the turn reads them.
const alreadySaidSentences = (character: 'max' | 'emma', history: ConversationMessage[]) =>
  selectAlreadySaidSentences(callStateFromHistory(history), character);
const buildAlreadySaidBlock = (character: 'max' | 'emma', history: ConversationMessage[]) =>
  selectAlreadySaidBlock(callStateFromHistory(history), character);

const at = (role: ConversationMessage['role'], content: string, extra: Partial<ConversationMessage> = {}): ConversationMessage =>
  ({ role, content, timestamp: 0, spokenWith: 'max', ...extra });

// Turns 2 and 3 of `9d8b42a5` (28 Nov, Fiche entière), heard text.
const call: ConversationMessage[] = [
  at('max', 'Oui, c’est Max. Qu’est-ce qui vous amène ?', { callStart: { kind: 'grid' } as unknown as ConversationMessage['callStart'] }),
  at('user', 'Tu as fait quoi avec le fusil'),
  at('max', 'J’ai pointé le fusil sur Emma, puis sur Ava. Léo me l’a pris des mains ; je n’ai pas résisté. Après… je ne sais pas comment regarder ça en face, pas encore.'),
  at('user', 'Pourquoi'),
  at('max', 'Oui. J’ai pointé le fusil sur Emma, puis sur Ava. J’avais peur de la perdre.'),
];

describe('already said in the call (tics lot 1, correctif 2)', () => {
  it('lists the character’s own long sentences once, in order, without short ones', () => {
    const lines = alreadySaidSentences('max', call);
    expect(lines).toEqual([
      'Léo me l’a pris des mains ; je n’ai pas résisté.',
      'Après… je ne sais pas comment regarder ça en face, pas encore.',
      'J’ai pointé le fusil sur Emma, puis sur Ava.',
    ]);
    expect(lines).not.toContain('Oui.');
    expect(lines).not.toContain('J’avais peur de la perdre.');
  });

  it('keeps the previous call of the session (recall, 3 Dec 2026) but never the other character’s words', () => {
    const previous = [at('max', 'Je suis resté devant la porte du chalet toute la nuit sans rien dire.'), ...call];
    expect(alreadySaidSentences('max', previous).join(' ')).toContain('toute la nuit');
    // Session a342f409: right after the recall greeting, the first call fills the block.
    const recall = [...call, at('max', 'Allô. Oui, c’est Max.', { callStart: { kind: 'grid' } as unknown as ConversationMessage['callStart'] })];
    expect(alreadySaidSentences('max', recall)).toContain('J’ai pointé le fusil sur Emma, puis sur Ava.');
    const emma = [...call, at('emma', 'Il a pointé son fusil sur moi, puis sur Ava, devant les enfants.', { spokenWith: 'emma' })];
    expect(alreadySaidSentences('max', emma).join(' ')).not.toContain('devant les enfants');
  });

  it('stays bounded and keeps the most recent sentences', () => {
    const long = [at('user', 'Raconte'), ...Array.from({ length: 20 }, (_, index) =>
      at('max', `Phrase numéro ${index} assez longue pour compter dans la liste des phrases dites.`))];
    const lines = alreadySaidSentences('max', long);
    expect(lines).toHaveLength(8);
    expect(lines.at(-1)).toContain('numéro 19');
    expect(lines.join('').length).toBeLessThanOrEqual(700);
  });

  it('sends nothing before the character said anything long', () => {
    expect(buildAlreadySaidBlock('max', [at('user', 'Allô ?'), at('max', 'Oui. Je vous écoute.')])).toBeUndefined();
  });

  it('reaches the optimized prompt whole, even when the sheet says the same thing', () => {
    const sheet = makeCanonicalPresentFixture('max');
    const block = buildAlreadySaidBlock('max', call)!;
    const result = buildOptimizedPromptAssembly({ character: sheet, characterName: sheet.name!, userMessage: 'Et après ?', historyChars: 1_500, alreadySaid: block });
    expect(result.finalSystemPrompt).toContain(`# ${ALREADY_SAID_TITLE}\n${ALREADY_SAID_INSTRUCTION}`);
    expect(result.finalSystemPrompt).toContain('- J’ai pointé le fusil sur Emma, puis sur Ava.');
    expect(result.budget?.withinBudget).toBe(true);
    const without = buildOptimizedPromptAssembly({ character: sheet, characterName: sheet.name!, userMessage: 'Et après ?', historyChars: 1_500 });
    expect(without.finalSystemPrompt).not.toContain(ALREADY_SAID_TITLE);
  });
});
