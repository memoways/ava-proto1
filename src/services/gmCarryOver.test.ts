import { describe, expect, it } from 'vitest';
import type { PRD4PostTurnEvaluation } from '@/types';
import type { StateLevels } from './characterState';
import { joinGuidanceParts, type GmGuidancePart } from './gmSpeechGuidance';
import {
  EMPTY_GM_CARRY_OVER,
  gmCarryOverReducer,
  selectCharacterState,
  selectEmotionalState,
  selectGmGuidanceParts,
  selectGmSpeechState,
  selectTopicsCovered,
  type GmCarryOver,
  type GmCarryOverEvent,
} from './gmCarryOver';

const LEVELS_A: StateLevels = { combativite: 3, initiative: 2, lucidite: 4, ouverture: 3, agitation: 1 };
const LEVELS_B: StateLevels = { combativite: 1, initiative: 1, lucidite: 1, ouverture: 1, agitation: 1 };

function postTurn(over: Partial<PRD4PostTurnEvaluation> = {}): PRD4PostTurnEvaluation {
  return {
    execution_status: 'executed',
    next_turn_guidance: '  Relance sur le chalet.  ',
    next_speech_state: 'confiant',
    topics_covered: [],
    ...over,
  } as PRD4PostTurnEvaluation;
}

function withEmotion(emotionalState: string): Pick<PRD4PostTurnEvaluation, 'memory_after'> {
  return { memory_after: { relationship: { emotionalState } } as PRD4PostTurnEvaluation['memory_after'] };
}

const run = (events: GmCarryOverEvent[], from: GmCarryOver = EMPTY_GM_CARRY_OVER) =>
  events.reduce(gmCarryOverReducer, from);

/** A state where every field is set, to see what each reset clears. */
const FULL: GmCarryOver = {
  guidance: { kind: 'gm_advice', text: 'conseil' },
  speechState: 'confiant',
  emotionalState: 'chaleureux',
  characterStates: { max: LEVELS_A },
  topicsCovered: ['chalet'],
};

describe('gmCarryOver — post-turn (IndexPRD4 post-turn site)', () => {
  it('queues trimmed advice and the speech state for the next turn', () => {
    const state = run([{ type: 'gm_post_turn', current: true, result: postTurn() }]);
    expect(selectGmGuidanceParts(state)).toEqual([{ kind: 'gm_advice', text: 'Relance sur le chalet.' }]);
    expect(selectGmSpeechState(state)).toBe('confiant');
  });

  it('drops a late result: guard « tour courant »', () => {
    const state = run([{ type: 'gm_post_turn', current: false, result: postTurn({ ...withEmotion('triste'), topics_covered: ['abri'] }) }], FULL);
    expect(state).toBe(FULL);
  });

  it('version « guidance off » queues neither advice nor speech state, and clears the previous ones', () => {
    const state = run([{ type: 'gm_post_turn', current: true, result: postTurn({ speech_guidance: 'off' }) }], FULL);
    expect(state.guidance).toBeNull();
    expect(state.speechState).toBeNull();
  });

  it('a post-turn that did not execute clears advice and speech state but keeps emotion and topics', () => {
    const state = run([{ type: 'gm_post_turn', current: true, result: postTurn({ execution_status: 'failed', ...withEmotion('triste'), topics_covered: ['abri'] }) }], FULL);
    expect(state.guidance).toBeNull();
    expect(state.speechState).toBeNull();
    expect(state.emotionalState).toBe('chaleureux');
    expect(state.topicsCovered).toEqual(['chalet']);
  });

  it('blank advice queues nothing', () => {
    const state = run([{ type: 'gm_post_turn', current: true, result: postTurn({ next_turn_guidance: '   ' }) }]);
    expect(selectGmGuidanceParts(state)).toEqual([]);
  });

  it('keeps the previous emotion when the executed result has none', () => {
    const state = run([{ type: 'gm_post_turn', current: true, result: postTurn() }], FULL);
    expect(selectEmotionalState(state)).toBe('chaleureux');
    expect(selectEmotionalState(run([{ type: 'gm_post_turn', current: true, result: postTurn(withEmotion('triste')) }], FULL))).toBe('triste');
  });

  it('stores the character state per character, even from a post-turn that did not execute', () => {
    const state = run([
      { type: 'gm_post_turn', current: true, result: postTurn({ character_key: 'emma', character_state_after: LEVELS_B, execution_status: 'failed' }) },
    ], FULL);
    expect(selectCharacterState(state, 'max')).toBe(LEVELS_A);
    expect(selectCharacterState(state, 'emma')).toBe(LEVELS_B);
    expect(selectCharacterState(state, 'nobody')).toBeNull();
  });

  it('adds topics case-insensitively, first-seen order, keeping the 24 latest', () => {
    const first = Array.from({ length: 23 }, (_, i) => `sujet ${i}`);
    let state = run([{ type: 'gm_post_turn', current: true, result: postTurn({ topics_covered: first }) }]);
    state = run([{ type: 'gm_post_turn', current: true, result: postTurn({ topics_covered: ['SUJET 3', ' abri ', 'Abri', '', 'chalet'] }) }], state);
    expect(selectTopicsCovered(state)).toHaveLength(24);
    expect(selectTopicsCovered(state).slice(-2)).toEqual(['abri', 'chalet']);
    expect(selectTopicsCovered(state)[0]).toBe('sujet 1');
  });

  it('a topic cut from the 24 in the same batch is not added back (known set taken once)', () => {
    const full = Array.from({ length: 24 }, (_, i) => `s${i}`);
    const state = run([{ type: 'gm_post_turn', current: true, result: postTurn({ topics_covered: ['neuf', 's0'] }) }], { ...EMPTY_GM_CARRY_OVER, topicsCovered: full });
    expect(state.topicsCovered).not.toContain('s0');
    expect(state.topicsCovered.at(-1)).toBe('neuf');
  });
});

describe('gmCarryOver — turn start (one-shot consumption)', () => {
  it('reads advice and speech state, then clears them; emotion, topics and character states stay', () => {
    expect(joinGuidanceParts(selectGmGuidanceParts(FULL))).toBe(joinGuidanceParts([{ kind: 'gm_advice', text: 'conseil' }]));
    expect(selectGmSpeechState(FULL)).toBe('confiant');
    const state = run([{ type: 'turn_started' }], FULL);
    expect(state).toEqual({ ...FULL, guidance: null, speechState: null });
  });
});

describe('gmCarryOver — session resumed (gm_post_turn_log)', () => {
  const log = [
    { character_key: 'max', character_state_after: { ...LEVELS_A }, turn_index: 1 },
    { character_key: 'emma', character_state_after: { broken: 'x' }, turn_index: 2 },
  ];

  it('restores advice, speech state, topics and character states; emotion is cleared', () => {
    const latestGm = postTurn({ topics_covered: ['chalet', 'abri'] });
    const state = run([{ type: 'session_resumed', latestGm, postTurnLog: log }], FULL);
    expect(state.guidance).toEqual({ kind: 'gm_advice', text: 'Relance sur le chalet.' });
    expect(state.speechState).toBe('confiant');
    expect(state.emotionalState).toBeNull();
    expect(state.topicsCovered).toEqual(['chalet', 'abri']);
    expect(Object.keys(state.characterStates)).toEqual(['max']);
  });

  it('version « guidance off » or not executed: no advice, no speech state, topics still restored', () => {
    for (const latestGm of [postTurn({ speech_guidance: 'off' }), postTurn({ execution_status: 'skipped' })]) {
      const state = run([{ type: 'session_resumed', latestGm: { ...latestGm, topics_covered: ['abri'] }, postTurnLog: [] }], FULL);
      expect(state.guidance).toBeNull();
      expect(state.speechState).toBeNull();
      expect(state.topicsCovered).toEqual(['abri']);
    }
  });

  it('no post-turn for the active character: everything empty', () => {
    expect(run([{ type: 'session_resumed', latestGm: null, postTurnLog: null }], FULL)).toEqual(EMPTY_GM_CARRY_OVER);
  });
});

describe('gmCarryOver — resets and their asymmetries (kept as they are, submitted to Ulrich)', () => {
  it('new session clears advice, emotion, character states and topics — asymmetry: NOT the proposed speech state', () => {
    const state = run([{ type: 'session_started' }], FULL);
    expect(state).toEqual({ ...EMPTY_GM_CARRY_OVER, speechState: 'confiant' });
  });

  it('call opened from the grid clears advice, speech state, emotion and topics — asymmetry: NOT the character states', () => {
    const state = run([{ type: 'call_opened' }], FULL);
    expect(state).toEqual({ ...EMPTY_GM_CARRY_OVER, characterStates: { max: LEVELS_A } });
  });

  it('end-of-session reset clears advice and emotion only — asymmetry: NOT the speech state, topics nor character states', () => {
    const state = run([{ type: 'session_reset' }], FULL);
    expect(state).toEqual({ ...FULL, guidance: null, emotionalState: null });
  });
});

/**
 * The five former refs and their write sites, copied from IndexPRD4.tsx at d7a7ab6d, for the equality test only.
 */
function legacyRefs() {
  const pendingGmGuidanceRef = { current: null as GmGuidancePart | null };
  const pendingSpeechStateRef = { current: null as string | null };
  const pendingEmotionalStateRef = { current: null as string | null };
  const characterStateRef = { current: {} as Record<string, StateLevels> };
  const gmTopicsCoveredRef = { current: [] as string[] };
  const snapshot = (): GmCarryOver => ({
    guidance: pendingGmGuidanceRef.current,
    speechState: pendingSpeechStateRef.current,
    emotionalState: pendingEmotionalStateRef.current,
    characterStates: characterStateRef.current,
    topicsCovered: gmTopicsCoveredRef.current,
  });
  const apply = (event: GmCarryOverEvent): void => {
    switch (event.type) {
      case 'session_resumed': {
        const latestGm = event.latestGm;
        const resumedGuidanceAllowed = latestGm?.execution_status === 'executed' && latestGm.speech_guidance !== 'off';
        const resumedAdvice = resumedGuidanceAllowed ? latestGm?.next_turn_guidance?.trim() : '';
        pendingGmGuidanceRef.current = resumedAdvice ? { kind: 'gm_advice', text: resumedAdvice } : null;
        pendingSpeechStateRef.current = resumedGuidanceAllowed ? latestGm?.next_speech_state ?? null : null;
        pendingEmotionalStateRef.current = null;
        // rebuildCharacterStates is shared: compared through its result
        characterStateRef.current = gmCarryOverReducer(EMPTY_GM_CARRY_OVER, event).characterStates as Record<string, StateLevels>;
        gmTopicsCoveredRef.current = latestGm?.topics_covered ?? [];
        return;
      }
      case 'session_started':
        pendingGmGuidanceRef.current = null;
        pendingEmotionalStateRef.current = null;
        characterStateRef.current = {};
        gmTopicsCoveredRef.current = [];
        return;
      case 'turn_started':
        pendingGmGuidanceRef.current = null;
        pendingSpeechStateRef.current = null;
        return;
      case 'gm_post_turn': {
        if (!event.current) return;
        const ev = event.result;
        const gmExecuted = ev.execution_status === 'executed';
        const speechGuidanceAllowed = gmExecuted && ev.speech_guidance !== 'off';
        const nextAdvice = speechGuidanceAllowed ? ev.next_turn_guidance?.trim() : '';
        pendingGmGuidanceRef.current = nextAdvice ? { kind: 'gm_advice', text: nextAdvice } : null;
        pendingSpeechStateRef.current = speechGuidanceAllowed ? ev.next_speech_state ?? null : null;
        if (ev.character_key && ev.character_state_after) {
          characterStateRef.current = { ...characterStateRef.current, [ev.character_key]: ev.character_state_after };
        }
        if (gmExecuted) {
          pendingEmotionalStateRef.current = ev.memory_after?.relationship.emotionalState
            ?? pendingEmotionalStateRef.current;
        }
        if (gmExecuted && ev.topics_covered?.length) {
          const known = new Set(gmTopicsCoveredRef.current.map((t) => t.toLowerCase()));
          for (const topic of ev.topics_covered) {
            const clean = topic?.trim();
            if (clean && !known.has(clean.toLowerCase())) {
              known.add(clean.toLowerCase());
              gmTopicsCoveredRef.current = [...gmTopicsCoveredRef.current, clean].slice(-24);
            }
          }
        }
        return;
      }
      case 'call_opened':
        pendingGmGuidanceRef.current = null; pendingSpeechStateRef.current = null;
        pendingEmotionalStateRef.current = null;
        gmTopicsCoveredRef.current = [];
        return;
      case 'session_reset':
        pendingGmGuidanceRef.current = null;
        pendingEmotionalStateRef.current = null;
        return;
    }
  };
  return { apply, snapshot };
}

describe('gmCarryOver — equal to the former refs on mixed sequences', () => {
  const results: PRD4PostTurnEvaluation[] = [
    postTurn({ topics_covered: ['chalet', 'Chalet', 'abri'], ...withEmotion('chaleureux'), character_key: 'max', character_state_after: LEVELS_A }),
    postTurn({ speech_guidance: 'off', topics_covered: ['hôtel'], ...withEmotion('triste') }),
    postTurn({ execution_status: 'failed', character_key: 'emma', character_state_after: LEVELS_B, topics_covered: ['x'] }),
    postTurn({ next_turn_guidance: '', next_speech_state: null, topics_covered: Array.from({ length: 30 }, (_, i) => `t${i}`) }),
    postTurn({ next_speech_state: undefined }),
  ];
  const pool: GmCarryOverEvent[] = [
    { type: 'session_started' },
    { type: 'turn_started' },
    { type: 'call_opened' },
    { type: 'session_reset' },
    { type: 'session_resumed', latestGm: results[0], postTurnLog: [{ character_key: 'max', character_state_after: LEVELS_A }] },
    { type: 'session_resumed', latestGm: results[1], postTurnLog: [] },
    ...results.flatMap((result) => [
      { type: 'gm_post_turn', current: true, result } as GmCarryOverEvent,
      { type: 'gm_post_turn', current: false, result } as GmCarryOverEvent,
    ]),
  ];

  it('every sequence of 3 events from every site gives the same values at each step', () => {
    let compared = 0;
    for (const a of pool) for (const b of pool) for (const c of pool) {
      const legacy = legacyRefs();
      let state = EMPTY_GM_CARRY_OVER;
      for (const event of [a, b, c]) {
        legacy.apply(event);
        state = gmCarryOverReducer(state, event);
        expect(state).toEqual(legacy.snapshot());
        compared += 1;
      }
    }
    expect(compared).toBe(pool.length ** 3 * 3);
  });
});
