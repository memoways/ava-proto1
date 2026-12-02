import { describe, expect, it } from 'vitest';
import type { ConversationMessage, RuntimeCharacter } from '@/types';
import type { ResponseDeliveryReceipt } from './responseDelivery';
import { HandoffCoordinator, completedCallExchanges } from './handoffCoordinator';

const receipt = (turnId: string, character: RuntimeCharacter = 'max', patch: Partial<ResponseDeliveryReceipt> = {}): ResponseDeliveryReceipt => ({
  turnId, turnIndex: 1, character, intent: null, generated: 'Réponse.', delivered: 'Réponse.', uncertain: '',
  privateContinuation: '', status: 'completed', scheduledSamples: null, playedSamples: null, sampleRate: null, ...patch,
});
const user = (content: string, who: RuntimeCharacter = 'max'): ConversationMessage => ({ role: 'user', content, timestamp: 1, spokenWith: who });
const reply = (turnId: string, who: RuntimeCharacter = 'max', patch: Partial<ResponseDeliveryReceipt> = {}): ConversationMessage =>
  ({ role: who, content: 'Réponse.', timestamp: 2, spokenWith: who, delivery: receipt(turnId, who, patch) });

describe('call lease', () => {
  it('uses the same lease for any registry member and rejects a replaced request/call/version', () => {
    const coordinator = new HandoffCoordinator<'one' | 'two' | 'three'>();
    for (const character of ['one', 'two', 'three'] as const) {
      const lease = coordinator.bind('session', 'call1', character, 'v1', 'request1');
      expect(coordinator.bind('session', 'call1', character, 'v1', 'request1').signal).toBe(lease.signal);
      expect(lease.current()).toBe(true);
      coordinator.bind('session', 'call1', character, 'v1', 'request2');
      expect(lease.current()).toBe(false);
      expect(lease.signal.aborted).toBe(true);
      const next = coordinator.bind('session', 'call2', character, 'v1', 'request2');
      coordinator.bind('session', 'call2', character, 'v2', 'request2');
      expect(next.current()).toBe(false);
    }
  });

  it('keeps the GM post-turn alive across turns of a call and stops it when the call ends', () => {
    const coordinator = new HandoffCoordinator<'one'>();
    const first = coordinator.bind('s', 'c1', 'one', 'v1', 'r1');
    const second = coordinator.bind('s', 'c1', 'one', 'v1', 'r2');
    expect(first.current()).toBe(false);
    expect(first.postTurnSignal.aborted).toBe(false);
    expect(second.postTurnSignal).toBe(first.postTurnSignal);
    coordinator.endCall();
    expect(second.postTurnSignal.aborted).toBe(true);
    expect(second.current()).toBe(false);
  });

  it('a late GM answer of the previous call does not belong to the new call', () => {
    const coordinator = new HandoffCoordinator<'one' | 'two'>();
    const oldCall = coordinator.bind('s', 'c1', 'one', 'v1', 'r1');
    coordinator.endCall();
    const newCall = coordinator.bind('s', 'c2', 'two', 'v1', 'r1');
    expect(oldCall.postTurnSignal.aborted).toBe(true);
    expect(newCall.postTurnSignal.aborted).toBe(false);
    expect(newCall.current()).toBe(true);
  });
});

describe('completed exchanges of the current call', () => {
  it('counts fragments as one exchange and excludes the greeting and an interrupted reply', () => {
    const history: ConversationMessage[] = [
      reply('opening'),
      user('un'), user('deux'), user('trois'),
      reply('s:1'),
      user('suite'),
      reply('s:2', 'max', { status: 'interrupted' }),
    ];
    expect(completedCallExchanges(history, 'max')).toBe(1);
  });

  it('does not count a reply cut before its end or with an uncertain tail', () => {
    expect(completedCallExchanges([user('a'), reply('s:1', 'max', { delivered: 'Ré', uncertain: 'ponse.' })], 'max')).toBe(0);
    expect(completedCallExchanges([user('a'), reply('s:1', 'max', { privateContinuation: 'suite' })], 'max')).toBe(0);
  });

  it('restarts from zero at every new call of the same character', () => {
    const call = (id: string): ConversationMessage => ({ role: 'max', content: 'Allô', timestamp: 0, spokenWith: 'max',
      callStart: { id, startedAt: 0, configuredDurationSeconds: 900, remainingSeconds: 900, deadlineAt: 1 } as unknown as ConversationMessage['callStart'] });
    const history = [call('c1'), user('a'), reply('s:1'), user('b'), reply('s:2'), call('c2')];
    expect(completedCallExchanges(history, 'max')).toBe(0);
    expect(completedCallExchanges([...history, user('c'), reply('s:3')], 'max')).toBe(1);
  });

  it('an old session with a transferred call still reads: the count restarts at the transfer', () => {
    const history: ConversationMessage[] = [user('a'), reply('s:1'), user('b'), reply('s:2'),
      { role: 'emma', content: 'Allô', timestamp: 5, spokenWith: 'emma', callTransfer: { from: 'max', returning: false } },
      { role: 'max', content: 'Rebonjour', timestamp: 6, spokenWith: 'max', callTransfer: { from: 'emma', returning: true } }];
    expect(completedCallExchanges(history, 'max')).toBe(0);
    expect(completedCallExchanges(history, 'emma')).toBe(0);
  });
});
