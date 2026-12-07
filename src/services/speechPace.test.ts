import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEECH_PACE, capSentences, countWords, normalizeSpeechPace, replyLimitForTurn } from './speechPace';
import { callStateFromHistory, selectCrescendoExchange } from './callState';
import { normalizeDeliveries, type ResponseDeliveryReceipt } from './responseDelivery';
import { ResponseIntentParser, SPEECH_BOUNDARY, buildResponseStreamContract, validateRecoverySpeech } from './responseIntentStream';
import type { ConversationMessage, RelationshipEvidence, RelationshipTier } from '@/types';

const context = { characterKey: 'max' as const, displayName: 'Max Lorenzo', characterId: '11111111-1111-4111-8111-111111111111', notionPageId: '30362322e5958011ad7bffb1ed6772bc', environmentId: 'sandbox-ulrich', promptUpdatedAt: '2026-10-13T00:00:00Z' };
const header = JSON.stringify({ goal: 'Retenir', points: [] }) + SPEECH_BOUNDARY;
const limitAt = (exchange: number, tier: RelationshipTier = 'contact', evidence: RelationshipEvidence[] = []) =>
  replyLimitForTurn({ exchange, relationship: { tier, evidence } });

describe('speech crescendo stages', () => {
  it('stays short for the first four exchanges, whatever the tier', () => {
    for (const exchange of [1, 2, 3, 4]) {
      expect(limitAt(exchange, 'trust')).toMatchObject({ stage: 'opening', maxSentences: 3, words: 40, cutSentences: 5, cutWords: 60 });
    }
  });
  it('opens from the fifth exchange and needs trust and the ninth for a developed account', () => {
    expect(limitAt(5)).toMatchObject({ stage: 'open', maxSentences: 5, words: 70, cutSentences: 7, cutWords: 105 });
    expect(limitAt(8, 'trust').stage).toBe('open');
    expect(limitAt(9, 'link').stage).toBe('open');
    expect(limitAt(9, 'trust')).toMatchObject({ stage: 'trust', maxSentences: null, cutSentences: null, words: 180, cutWords: 180 });
  });
  it('is held back when the Game Master saw the player rush', () => {
    for (const evidence of ['boundary_pressure', 'contradiction', 'hostility'] as const) {
      expect(limitAt(6, 'link', [evidence])).toMatchObject({ stage: 'held_back', maxSentences: 3, words: 40 });
    }
    expect(limitAt(12, 'trust', ['hostility']).stage).toBe('held_back');
    expect(limitAt(6, 'link', ['precise_listening']).stage).toBe('open');
  });
  it('follows the admin numbers, bounded, and never trusts before opening', () => {
    const settings = normalizeSpeechPace({ openingMaxSentences: 2, openingWords: '25', openFromExchange: 12, trustFromExchange: 3, openWords: 9999 });
    expect(settings).toMatchObject({ openingMaxSentences: 2, openingWords: 25, openFromExchange: 12, trustFromExchange: 12, openWords: 180 });
    expect(replyLimitForTurn({ exchange: 11, relationship: { tier: 'trust', evidence: [] }, settings })).toMatchObject({ stage: 'opening', maxSentences: 2, words: 25 });
    expect(normalizeSpeechPace(undefined)).toEqual(DEFAULT_SPEECH_PACE);
  });
  it('announces the turn limit in the output format instead of the single ceiling', () => {
    const opening = buildResponseStreamContract(700, undefined, limitAt(1));
    expect(opening).toContain('Limite de ce tour : 3 phrases au plus, environ 40 mots');
    expect(opening).toContain('réponds vraiment à la question posée');
    expect(opening).not.toContain('180 mots');
    expect(buildResponseStreamContract(700, undefined, limitAt(9, 'trust'))).toContain('180 mots maximum');
    expect(buildResponseStreamContract(700)).toContain('180 mots maximum');
  });
});

describe('heard exchanges only advance the crescendo', () => {
  // Read from the call state (S4 lot 2), as the turn reads it.
  const crescendoExchange = (history: ConversationMessage[]) => selectCrescendoExchange(callStateFromHistory(history), 'max');
  const receipt = (over: Partial<ResponseDeliveryReceipt>): ResponseDeliveryReceipt => ({
    turnId: 't', turnIndex: 1, character: 'max', intent: null, generated: 'Oui. Je suis là.', delivered: '', uncertain: 'Oui. Je suis là.',
    privateContinuation: '', status: 'cancelled', scheduledSamples: null, playedSamples: null, sampleRate: null, ...over });
  const said = (content: string): ConversationMessage => ({ role: 'user', content, timestamp: 1 });
  const answered = (delivery?: ResponseDeliveryReceipt): ConversationMessage => ({ role: 'max', content: 'Oui. Je suis là.', timestamp: 2, delivery });
  const greeting: ConversationMessage = { ...answered(receipt({ delivered: 'Oui. Je suis là.', status: 'completed' })),
    callStart: { id: 'c', startedAt: 1, durationSeconds: 600, remainingSeconds: 600, deadlineAt: 2 } };
  const heard = answered(receipt({ delivered: 'Oui. Je suis là.', uncertain: '', status: 'completed' }));

  it('ignores a reply cut before it was heard, and the greeting', () => {
    expect(crescendoExchange([])).toBe(1);
    // Session fcd2eb8a: the first reply was cut after 0.4 s of voice.
    expect(crescendoExchange([greeting, said('Ici, c’est Frederick'), answered(receipt({ audibleMs: 417 })),
      said('J’aimerais savoir comment'), heard, said('Comment ça va'), heard])).toBe(3);
  });
  it('counts a cut reply heard for two seconds, in batch or progressive voice', () => {
    expect(crescendoExchange([said('a'), answered(receipt({ audibleMs: 2000 }))])).toBe(2);
    expect(crescendoExchange([said('a'), answered(receipt({ audibleMs: 1999 }))])).toBe(1);
    expect(crescendoExchange([said('a'), answered(receipt({ playedSamples: 96000, sampleRate: 48000 }))])).toBe(2);
    expect(crescendoExchange([said('a'), answered(receipt({ delivered: 'Oui.', status: 'interrupted' }))])).toBe(2);
  });
  it('counts a block once, fragments without a reply included, and keeps old sessions', () => {
    expect(crescendoExchange([said('a'), said('b'), heard])).toBe(2);
    expect(crescendoExchange([said('a'), greeting])).toBe(1);
    expect(crescendoExchange([said('a'), answered(), said('b'), answered()])).toBe(3);
  });
  it('keeps the audible duration through the stored receipts', () => {
    expect(normalizeDeliveries({ max: [receipt({ audibleMs: 3108 })] }).max?.[0].audibleMs).toBe(3108);
    expect(normalizeDeliveries({ max: [receipt({})] }).max?.[0].audibleMs).toBeUndefined();
  });
});

describe('cut at a sentence end beyond the limit', () => {
  const long = 'Je sais pas par où commencer. Hier, devant le chalet, il y avait le fusil. Papa s’est transformé sous nos yeux. Anne criait très fort. Léo a tiré aussi. Ensuite la contamination a gagné la maison. Mona aussi.';
  const streamed = (speech: string, limit = limitAt(1)) => {
    const wire = header + speech;
    let last = '';
    for (let i = 0; i <= wire.length; i++) {
      const spoken: string[] = [];
      const parser = new ResponseIntentParser(context, () => {}, segment => spoken.push(segment));
      parser.setLimit(limit); parser.push(wire.slice(0, i)); parser.push(wire.slice(i));
      last = parser.finish(true);
      expect(spoken.join(' ')).toBe(last);
    }
    return last;
  };
  it('speaks the three announced sentences and two more of margin at the start, however the stream is split', () => {
    expect(streamed(long)).toBe('Je sais pas par où commencer. Hier, devant le chalet, il y avait le fusil. Papa s’est transformé sous nos yeux. Anne criait très fort. Léo a tiré aussi.');
  });
  it('drops the sentence that would pass the words of the turn', () => {
    const speech = `${'mot '.repeat(30)}fin. Encore ${'encore '.repeat(34)}fin. Court.`;
    expect(countWords(streamed(speech))).toBe(31);
  });
  it('always keeps the first sentence, even longer than the turn', () => {
    const speech = `${'mot '.repeat(60)}fin. Puis autre chose.`;
    expect(countWords(streamed(speech))).toBe(61);
  });
  it('does not count tiny fragments as sentences', () => {
    expect(streamed('Oui. Non. C’est compliqué ici. Je dors plus. Ava reste enfermée. Papa crie encore fort. Emma ne parle plus. Léo s’est enfermé. Mona est loin.'))
      .toBe('Oui. Non. C’est compliqué ici. Je dors plus. Ava reste enfermée. Papa crie encore fort. Emma ne parle plus.');
  });
  it('still ends on a question, and never fails on an unfinished tail', () => {
    expect(streamed('Tu appelles de la cellule ? Parce que le fusil était là.')).toBe('Tu appelles de la cellule ?');
    expect(streamed(`${long} Et puis « je`)).not.toContain('contamination');
  });
  it('applies to the recovery path and leaves a reply without limit whole', () => {
    expect(validateRecoverySpeech(long, context, true, limitAt(1))).not.toContain('contamination');
    expect(validateRecoverySpeech(long, context, true)).toBe(long);
    expect(capSentences(['Un deux trois.'], { sentences: 5, words: 10 }, limitAt(1)).closed).toBe(true);
  });
});
