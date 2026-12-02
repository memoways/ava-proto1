import { describe, expect, it } from 'vitest';
import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { callShortcutTargets } from './callShortcut';

const exchange = (index: number, who: RuntimeCharacter): ConversationMessage[] => [
  { role: 'user', content: `u${index}`, timestamp: index, spokenWith: who },
  { role: who, content: 'r', timestamp: index, spokenWith: who, delivery: {
    turnId: `${who}:${index}`, turnIndex: index, character: who, intent: null, generated: 'r', delivered: 'r', uncertain: '',
    privateContinuation: '', status: 'completed', scheduledSamples: null, playedSamples: null, sampleRate: null } },
];
const exchanges = (count: number, who: RuntimeCharacter = 'max') =>
  Array.from({ length: count }, (_, index) => exchange(index, who)).flat();
const ready = { enabled: true, ready: true };
const base = { current: 'max' as RuntimeCharacter, threshold: 6, activeCharacters: ['max', 'emma'],
  readiness: { max: ready, emma: ready } };

describe('call shortcut targets', () => {
  it('shows nothing before the threshold, offers the others at it and after it', () => {
    expect(callShortcutTargets({ ...base, history: exchanges(5) })).toEqual([]);
    expect(callShortcutTargets({ ...base, history: exchanges(6) })).toEqual(['emma']);
    expect(callShortcutTargets({ ...base, history: exchanges(9) })).toEqual(['emma']);
  });

  it('follows the configured threshold', () => {
    expect(callShortcutTargets({ ...base, threshold: 1, history: exchanges(1) })).toEqual(['emma']);
    expect(callShortcutTargets({ ...base, threshold: 20, history: exchanges(19) })).toEqual([]);
  });

  it('never proposes the character on the line, Ava or Léo', () => {
    const history = exchanges(6, 'emma');
    expect(callShortcutTargets({ ...base, current: 'emma', history })).toEqual(['max']);
    expect(callShortcutTargets({ ...base, current: 'emma', history,
      activeCharacters: ['max', 'emma', 'ava', 'leo'] })).toEqual(['max']);
  });

  it('requires the character to be active in the published experience, enabled and ready', () => {
    const history = exchanges(6);
    expect(callShortcutTargets({ ...base, history, activeCharacters: ['max'] })).toEqual([]);
    expect(callShortcutTargets({ ...base, history, activeCharacters: null })).toEqual([]);
    expect(callShortcutTargets({ ...base, history, readiness: { max: ready, emma: { enabled: true, ready: false } } })).toEqual([]);
    expect(callShortcutTargets({ ...base, history, readiness: { max: ready, emma: { enabled: false, ready: true } } })).toEqual([]);
    expect(callShortcutTargets({ ...base, history, readiness: { max: ready, emma: null } })).toEqual([]);
  });

  it('skips a character already called in the session, even in an earlier call', () => {
    const history = [...exchange(0, 'emma'), ...exchanges(6)];
    expect(callShortcutTargets({ ...base, history })).toEqual([]);
  });
});
