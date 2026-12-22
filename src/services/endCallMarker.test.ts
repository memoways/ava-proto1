import { afterEach, describe, expect, it } from 'vitest';
import { hasEndCallMarker, localizeHangUpLine, stripEndCallMarker, stripEndCallMarkersDeep, stripPartialEndCallMarker, withoutEndCallMarkers } from './endCallMarker';
import { ResponseIntentParser, SPEECH_BOUNDARY, validateRecoverySpeech } from './responseIntentStream';
import { formatPrivateDeliveryContext } from './responseDelivery';
import { getLexicon } from './lexicon';
import { LOCALES } from './locale/locales';
import { resetSessionLocaleForTests, setSessionLocale } from './locale/runtime';

const context = { characterKey: 'emma' as const, displayName: 'Emma Lorenzo', characterId: '11111111-1111-4111-8111-111111111112', notionPageId: '30362322e5958011ad7bffb1ed6772bd', environmentId: 'sandbox-ulrich', promptUpdatedAt: '2026-10-13T00:00:00Z' };
const header = JSON.stringify({ goal: 'end the call', points: [], parole: 'décrocher' }) + SPEECH_BOUNDARY;
const FRENCH = 'Écoute, j’ai plus envie de discuter avec toi.';
const ENGLISH = 'Listen, I don\'t want to talk to you anymore.';
const GERMAN = 'Hör zu, ich hab keine Lust mehr, mit dir zu reden.';
const [fr, en, de] = LOCALES;

afterEach(() => resetSessionLocaleForTests());

/** Streams the reply cut in two at every position, then character by character. */
function say(speech: string): string {
  const wire = header + speech;
  const cuts = [...Array.from({ length: wire.length + 1 }, (_, i) => [wire.slice(0, i), wire.slice(i)]), [...wire]];
  let first: string | null = null;
  for (const chunks of cuts) {
    const spoken: string[] = [];
    const p = new ResponseIntentParser(context, () => {}, text => spoken.push(text));
    for (const chunk of chunks) { p.push(chunk); expect(p.generated).not.toMatch(/\[/); }
    const last = p.finish(true);
    expect(spoken.join(' ')).toBe(last);
    expect(p.generated.trim()).toBe(last);
    first ??= last;
    expect(last).toBe(first);
  }
  return first!;
}

describe('hang-up marker in a streamed reply', () => {
  const sentences = [[fr, FRENCH], [en, ENGLISH], [de, GERMAN]] as const;
  it.each(sentences.flatMap(([locale, sentence]) => [
    `${sentence} [END_CALL]`, `${sentence} [END_CALL].`, `${sentence} [END_CALL]…`, `${sentence}[END_CALL]`, `${sentence}\n[END_CALL]\n`,
    `[END_CALL] ${sentence}`, `${sentence.slice(0, -1)} [END_CALL].`, `${sentence} \\[END\\_CALL\\]`, `${sentence} [end call]`,
    `${sentence} [END_CALL] [END_CALL]`, `${sentence} [END_CALL]</speech>`, `${sentence} (END_CALL)`,
    `${sentence} [END_CA`,
  ].map(speech => [locale, speech, sentence] as const)))('%s: %s', (locale, speech, sentence) => {
    setSessionLocale(locale);
    expect(say(speech)).toBe(sentence);
  });
  it('keeps what is said around it', () => {
    setSessionLocale(en);
    expect(say('Fine. [END_CALL] Goodbye.')).toBe('Fine. Goodbye.');
  });
  it('takes the emphasis around it away too', () => {
    setSessionLocale(en);
    for (const wrap of ['**', '*', '_', '`']) expect(say(`${ENGLISH} ${wrap}[END_CALL]${wrap}`)).toBe(ENGLISH);
  });
  it('does not slow down on a run of spaces (read on every chunk)', () => {
    const parser = new ResponseIntentParser(context, () => undefined, () => undefined);
    parser.push(`${header}${FRENCH}`);
    const started = performance.now();
    for (let i = 0; i < 1500; i += 1) { parser.push(i % 2 ? '    ' : '\n\n\n\n'); void parser.generated; }
    expect(performance.now() - started).toBeLessThan(2000);
    const long = `${FRENCH}${' '.repeat(20_000)}[END_CALL]${' '.repeat(20_000)}`;
    expect(stripEndCallMarker(long).trim()).toBe(FRENCH);
    expect(performance.now() - started).toBeLessThan(2500);
  });
  it('still refuses any other bracket, and a reply made of the marker alone', () => {
    const run = (speech: string) => validateRecoverySpeech(speech, context, true);
    expect(() => run('Je pars. [rire] Voilà.')).toThrow('Structured data in speech');
    expect(() => run('Je pars. [END_CALL] {"a":1}.')).toThrow('Structured data in speech');
    expect(() => run('[END_CALL]')).toThrow('Empty response speech');
  });
  it('a stream cut in the middle of the marker is still an incomplete reply', () => {
    const p = new ResponseIntentParser(context, () => {}, () => {});
    p.push(`${header}${FRENCH} [END_CA`);
    expect(p.generated.trim()).toBe(FRENCH);
    expect(() => p.finish(false)).toThrow('Incomplete response');
  });
});

describe('closing sentence of the sheets', () => {
  it.each([[en, ENGLISH], [de, GERMAN]] as const)('%s: said in the session language (session 3e4b9d36, turn 17)', (locale, expected) => {
    setSessionLocale(locale);
    expect(say(`${FRENCH} [END_CALL]`)).toBe(expected);
    expect(say(`Écoute, j'ai plus envie de discuter avec toi. [END_CALL]…`)).toBe(expected);
    expect(say(`Okay. J'ai plus envie de parler avec toi.`)).toBe(`Okay. ${expected}`);
  });
  it('stays as it is in French', () => {
    setSessionLocale(fr);
    expect(say(FRENCH)).toBe(FRENCH);
  });
  it('leaves a longer sentence alone', () => {
    const longer = "J'ai plus envie de parler avec toi de ça.";
    expect(localizeHangUpLine(longer, getLexicon(en).speech.hangUpLine)).toBe(longer);
  });
});

describe('stored texts', () => {
  it('returns any text without the marker unchanged', () => {
    for (const text of ['  Bonjour [rire] ', 'Il dit « … »', '', 'Send [END]']) expect(stripEndCallMarker(text)).toBe(text);
    expect(hasEndCallMarker('the end. Call me')).toBe(false);
  });
  it('cuts an unfinished marker only when asked', () => {
    expect(stripEndCallMarker('Adieu. [END_')).toBe('Adieu. [END_');
    expect(stripPartialEndCallMarker('Adieu. [END_')).toBe('Adieu.');
  });
  it('cleans the history read by a model without touching the stored messages', () => {
    const stored = [
      { role: 'user', content: 'What is [END_CALL]?' },
      { role: 'emma', content: `${ENGLISH} [END_CALL]…` },
      { role: 'emma', content: '[END_CALL]' },
    ];
    const copy = structuredClone(stored);
    expect(withoutEndCallMarkers(stored)).toEqual([stored[0], { role: 'emma', content: ENGLISH }]);
    expect(stored).toEqual(copy);
  });
  it('cleans nested values and keeps the rest', () => {
    const date = 3;
    expect(stripEndCallMarkersDeep({ a: [`${ENGLISH} [END_CALL]`], b: null, c: date, d: { e: true } })).toEqual({ a: [ENGLISH], b: null, c: date, d: { e: true } });
  });
  it('never hands the marker back through the private delivery note', () => {
    const generated = `${ENGLISH} [END_CALL]…`;
    const note = formatPrivateDeliveryContext([{ turnId: 't', turnIndex: 17, character: 'emma', intent: null, generated, delivered: '', uncertain: '',
      privateContinuation: generated, status: 'cancelled', scheduledSamples: null, playedSamples: null, sampleRate: null, audibleMs: 0 }]);
    expect(note).toContain(ENGLISH);
    expect(note).not.toContain('END_CALL');
  });
});
