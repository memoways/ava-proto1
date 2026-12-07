import { describe, expect, it } from 'vitest';
import type { ConversationMessage, RuntimeCharacter } from '@/types';
import bench from '../../scripts/eval-judge/benchScenarios.json';
import { DEFAULT_CALL_FAREWELL_PHRASES } from './callFarewell';
import {
  EMPTY_CALL_STATE, callStateFromHistory, joinUnheardTurn, reduceCallState, selectAccountState, selectAlreadySaidBlock,
  selectCrescendoExchange, selectEarlierSelfIntroductions, selectIsAbruptCallLeave, selectIsAccountFollowUp, selectIsRecall,
  selectPreviousCallLeftAbruptly, selectSouvenirsToSetAside, type CallState,
} from './callState';
import {
  accountState, buildAlreadySaidBlock, crescendoExchange, earlierSelfIntroductions, isAbruptCallLeave, isAccountFollowUp,
  isRecallOfCharacter, joinUnheardPlayerTurn, previousCallLeftAbruptly, souvenirsToSetAside,
} from './callState.legacyOracle';
import { sliceConversationForCharacter } from './characterConversation';
import { projectDeliveredConversation, type ResponseDeliveryReceipt } from './responseDelivery';

const CHARACTERS: RuntimeCharacter[] = ['max', 'emma'];
const FOLLOW_UPS = ['Et après ?', 'Pourquoi pas', 'Raconte-moi ce qui s’est passé ce soir-là', 'Oui', "C'est Paul, au revoir"];
const scenarios = (bench as unknown as { scenarios: Array<{ id: string; userMessage: string; history: ConversationMessage[] }> }).scenarios;

/** What the orchestrator and the hang-up read before S4 lot 2, through the old loops (frozen in the oracle). */
function oldReaders(history: ConversationMessage[], text: string, character: RuntimeCharacter) {
  const joined = joinUnheardPlayerTurn(history, text);
  const characterHistory = sliceConversationForCharacter(joined.history, character);
  const projected = projectDeliveredConversation(joined.history);
  return {
    text: joined.text,
    exchange: crescendoExchange(characterHistory),
    account: accountState(characterHistory),
    followUp: isAccountFollowUp(characterHistory, joined.text),
    setAside: [...souvenirsToSetAside(characterHistory, joined.text)],
    alreadySaid: buildAlreadySaidBlock(character, projected),
    recall: isRecallOfCharacter(projected, character),
    abruptBefore: previousCallLeftAbruptly(projected, character),
    introductions: earlierSelfIntroductions(projected, character),
    abruptLeave: isAbruptCallLeave(history, DEFAULT_CALL_FAREWELL_PHRASES),
  };
}

function selectors(state: CallState, text: string, character: RuntimeCharacter) {
  const joined = joinUnheardTurn(state, text);
  return {
    text: joined.text,
    exchange: selectCrescendoExchange(joined.state, character),
    account: selectAccountState(joined.state, character),
    followUp: selectIsAccountFollowUp(joined.state, character, joined.text),
    setAside: [...selectSouvenirsToSetAside(joined.state, character, joined.text)],
    alreadySaid: selectAlreadySaidBlock(joined.state, character),
    recall: selectIsRecall(joined.state, character),
    abruptBefore: selectPreviousCallLeftAbruptly(joined.state, character),
    introductions: selectEarlierSelfIntroductions(joined.state, character),
    abruptLeave: selectIsAbruptCallLeave(state, DEFAULT_CALL_FAREWELL_PHRASES),
  };
}

/** Every prefix of the log, built event by event (the reducer's own path, not a rebuild). */
function expectSameOnEveryPrefix(history: ConversationMessage[], texts: string[]) {
  let state = EMPTY_CALL_STATE;
  let compared = 0;
  for (let length = 0; length <= history.length; length += 1) {
    if (length) state = reduceCallState(state, history[length - 1].role === 'user'
      ? { type: 'player_turn', message: history[length - 1] } : { type: 'reply', message: history[length - 1] });
    const prefix = history.slice(0, length);
    for (const text of texts) for (const character of CHARACTERS) {
      expect(selectors(state, text, character), `${length} · ${character} · ${text}`).toEqual(oldReaders(prefix, text, character));
      compared += 1;
    }
  }
  return compared;
}

describe('call state equals the old readers on the bench histories', () => {
  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))('%s', (_id, scenario) => {
    expect(expectSameOnEveryPrefix(scenario.history, [scenario.userMessage, ...FOLLOW_UPS])).toBeGreaterThan(0);
  });

  it('also when player sentences carry no `spokenWith` (attribution from the next or previous line)', () => {
    for (const scenario of scenarios.slice(0, 8)) {
      const untagged = scenario.history.map((message) => message.role === 'user' ? { ...message, spokenWith: undefined } : message);
      expectSameOnEveryPrefix(untagged, [scenario.userMessage, 'Et après ?']);
    }
  });

  it('also when every reply was cut before being heard, or heard only in part', () => {
    for (const scenario of scenarios.slice(0, 8)) {
      const cut = scenario.history.map((message, index) => message.role === 'user' || !message.delivery ? message : {
        ...message, delivery: index % 3 === 0
          ? { ...message.delivery, delivered: '', status: 'interrupted' as const, cutByPlayer: true, audibleMs: 300 }
          : index % 3 === 1 ? { ...message.delivery, delivered: '', status: 'interrupted' as const, audibleMs: 2400 } : message.delivery,
      });
      expectSameOnEveryPrefix(cut, ['Et après ?', 'Pourquoi pas']);
    }
  });
});

const receipt = (overrides: Partial<ResponseDeliveryReceipt> = {}): ResponseDeliveryReceipt => ({
  turnId: 't', turnIndex: 1, character: 'max', intent: null, generated: 'Oui, je me souviens de ce soir-là.', delivered: 'Oui, je me souviens de ce soir-là.',
  uncertain: '', privateContinuation: '', status: 'completed', scheduledSamples: null, playedSamples: null, sampleRate: null, ...overrides,
});
const said = (content: string, at: number): ConversationMessage => ({ role: 'user', content, timestamp: at, spokenWith: 'max' });
const answered = (at: number, delivery = receipt()): ConversationMessage => ({ role: 'max', content: delivery.generated, timestamp: at, spokenWith: 'max', delivery });

/** Three calls (Max abrupt, Emma, Max again), introductions, souvenirs: what the bench histories never hold. */
function multiCallHistory(): ConversationMessage[] {
  const greet = (role: RuntimeCharacter, at: number, abrupt: boolean | null, delivered = 'Allô ?'): ConversationMessage => ({
    role, content: 'Allô ?', timestamp: at, spokenWith: role,
    delivery: receipt({ character: role, generated: 'Allô ?', delivered }),
    callStart: { id: `c${at}`, startedAt: at, deadlineAt: at + 1, durationSeconds: 960, remainingSeconds: 960 } as never,
    ...(abrupt === null ? {} : { callClose: { at: at + 1, abrupt, callId: `c${at}`, reason: 'user_hangup', revision: 'r', remainingSeconds: 1 } as never }),
  });
  const line = (role: RuntimeCharacter, at: number, content: string, souvenirs: string[], delivery?: Partial<ResponseDeliveryReceipt>): ConversationMessage => ({
    role, content, timestamp: at, spokenWith: role, pipeline: { prompt: { souvenirs } } as never,
    delivery: receipt({ character: role, generated: content, delivered: content, ...delivery }),
  });
  const player = (with_: RuntimeCharacter, at: number, content: string): ConversationMessage => ({ role: 'user', content, timestamp: at, spokenWith: with_ });
  return [
    greet('max', 1, true),
    player('max', 2, "C'est Tagada, bonsoir"),
    line('max', 3, 'Tagada ? Drôle de nom. Tu veux savoir quoi au juste ?', ['s1']),
    player('max', 4, 'Raconte-moi ce qui s’est passé au chalet'),
    line('max', 5, 'Le chalet. Il faisait froid, je me souviens du bruit de la porte. Tu étais où, toi ?', ['s2', 's3']),
    player('max', 6, 'Et après ?'),
    line('max', 7, 'Après, la route. Je ne sais plus très bien dans quel ordre.', ['s3', 's4'], { delivered: '', status: 'interrupted', audibleMs: 2600 }),
    greet('emma', 8, false),
    player('emma', 9, 'Je suis Paul. Au revoir'),
    line('emma', 10, 'Paul… D’accord. Au revoir, alors.', ['e1']),
    greet('max', 11, null, ''),
    greet('max', 12, null),
    player('max', 13, 'Ici Ulrich'),
    line('max', 14, 'Ulrich ? Tout à l’heure tu disais Tagada. Lequel est le tien ?', ['s5']),
    player('max', 15, 'Pourquoi pas les deux. Raconte encore le chalet'),
    line('max', 16, 'Le chalet, encore. Je revois la neige contre la vitre, rien d’autre.', ['s2'], { delivered: '', status: 'interrupted', cutByPlayer: true, audibleMs: 800 }),
  ];
}

describe('call state equals the old readers across several calls', () => {
  it('recall, abrupt leave, introductions, souvenirs set aside, joined sentence', () => {
    expectSameOnEveryPrefix(multiCallHistory(), ['Et après ?', 'Pourquoi pas', 'Bonjour, c’est Léa', 'au revoir']);
    const joined = joinUnheardTurn(callStateFromHistory(multiCallHistory().slice(0, 12)), 'Et après ?');
    expect(selectIsRecall(joined.state, 'max')).toBe(true);
    expect(selectPreviousCallLeftAbruptly(joined.state, 'max')).toBe(true);
    expect(selectEarlierSelfIntroductions(joined.state, 'max')).toContain('Tagada');
    const followUp = callStateFromHistory(multiCallHistory().slice(0, 6));
    expect([...selectSouvenirsToSetAside(followUp, 'max', 'Et après ?')]).toEqual(['s1', 's2', 's3']);
  });
});

describe('call state reducer', () => {
  it('counts heard exchanges per character, a cut reply unheard', () => {
    let state = callStateFromHistory([said('Bonjour', 1), answered(2), said('Et vous ?', 3)]);
    expect(selectCrescendoExchange(state, 'max')).toBe(2);
    expect(selectCrescendoExchange(state, 'emma')).toBe(1);
    state = reduceCallState(state, { type: 'reply', message: answered(4, receipt({ delivered: '', status: 'interrupted', cutByPlayer: true, audibleMs: 400 })) });
    expect(selectCrescendoExchange(state, 'max')).toBe(2);
  });

  it('never changes the state it is given', () => {
    const before = callStateFromHistory([said('Bonjour', 1)]);
    const snapshot = JSON.stringify({ ...before, previous: null });
    reduceCallState(before, { type: 'reply', message: answered(2) });
    expect(JSON.stringify({ ...before, previous: null })).toBe(snapshot);
  });

  it('takes a late receipt into account (the reply turns out cut before being heard)', () => {
    const state = callStateFromHistory([said('Bonjour', 1), answered(2)]);
    expect(selectCrescendoExchange(state, 'max')).toBe(2);
    const cut = reduceCallState(state, { type: 'revise', index: 1, message: answered(2, receipt({ delivered: '', status: 'interrupted', cutByPlayer: true, audibleMs: 100 })) });
    expect(selectCrescendoExchange(cut, 'max')).toBe(1);
    expect(joinUnheardTurn(cut, 'pardon, je disais').text).toBe('Bonjour pardon, je disais');
    expect(reduceCallState(state, { type: 'revise', index: 9, message: answered(3) })).toBe(state);
  });

  it('joins the player sentence over replies cut before being heard', () => {
    const cut = receipt({ delivered: '', status: 'interrupted', cutByPlayer: true, audibleMs: 500 });
    const state = callStateFromHistory([said('Bonjour', 1), answered(2), said('Tu étais', 3), answered(4, cut), said('au chalet', 5), answered(6, cut)]);
    const joined = joinUnheardTurn(state, 'ce soir-là ?');
    expect(joined.text).toBe('Tu étais au chalet ce soir-là ?');
    expect(joined.state.messages).toHaveLength(2);
  });
});
