import type { PRD4PostTurnEvaluation } from '@/types';
import { rebuildCharacterStates, type StateLevels } from './characterState';
import type { GmGuidancePart } from './gmSpeechGuidance';

/**
 * S4 lot 3 — what the Game Master leaves from one turn to the next (plan: docs/plan_etat_appel.md, lot 3).
 *
 * These values come from the Game Master's post-turn (asynchronous), from a resumed session's `gm_post_turn_log`,
 * and from the page's own resets; they cannot be folded from the conversation log, so they live in their own pure
 * reducer next to `callState.ts` rather than in it. `IndexPRD4.tsx` keeps one ref on this state and goes through
 * these events and selectors only. One event per write site of the five former refs, no behaviour change: the
 * asymmetries between sites are reproduced as they were (named in `gmCarryOver.test.ts`, submitted to Ulrich, not
 * fixed).
 *
 * Not here: the post-video context and the watched videos (video playback facts, not the Game Master's).
 */

export interface GmCarryOver {
  /** Advice of post-turn N, consumed by turn N + 1 (one-shot). */
  guidance: GmGuidancePart | null;
  /** Speech state proposed by post-turn N, consumed by turn N + 1 (one-shot). */
  speechState: string | null;
  /** Relationship emotion of the last executed post-turn, read by the voice. */
  emotionalState: string | null;
  /** Evolved state radar per character, from validated post-turns. */
  characterStates: Readonly<Record<string, StateLevels>>;
  /** Topics already covered (the 24 latest, first-seen order, case-insensitive). */
  topicsCovered: string[];
}

export const TOPICS_COVERED_LIMIT = 24;

export const EMPTY_GM_CARRY_OVER: GmCarryOver = {
  guidance: null,
  speechState: null,
  emotionalState: null,
  characterStates: {},
  topicsCovered: [],
};

export type GmCarryOverEvent =
  /** A session is resumed: its latest post-turn for the active character and the whole post-turn log. */
  | { type: 'session_resumed'; latestGm: PRD4PostTurnEvaluation | null | undefined; postTurnLog: unknown }
  /** A new session starts (first call). */
  | { type: 'session_started' }
  /** A turn starts: the one-shot advice and speech state are consumed (read them with the selectors before). */
  | { type: 'turn_started' }
  /** The Game Master's post-turn result; `current` is false when a more recent turn has started since. */
  | { type: 'gm_post_turn'; result: PRD4PostTurnEvaluation; current: boolean }
  /** A call to a character is opened from the grid, in the same session. */
  | { type: 'call_opened' }
  /** The session ends and the page is reset. */
  | { type: 'session_reset' };

/** Advice and speech state are only kept from an executed post-turn whose version did not turn speech guidance off. */
function guidanceAllowed(result: PRD4PostTurnEvaluation | null | undefined): boolean {
  return result?.execution_status === 'executed' && result.speech_guidance !== 'off';
}

function adviceOf(text: string | null | undefined): GmGuidancePart | null {
  const advice = text?.trim();
  return advice ? { kind: 'gm_advice', text: advice } : null;
}

/** Same loop as before: `known` is taken once, each new topic is appended then the list cut to the latest 24. */
function addTopics(current: string[], topics: readonly (string | null | undefined)[]): string[] {
  const known = new Set(current.map((t) => t.toLowerCase()));
  let next = current;
  for (const topic of topics) {
    const clean = topic?.trim();
    if (clean && !known.has(clean.toLowerCase())) {
      known.add(clean.toLowerCase());
      next = [...next, clean].slice(-TOPICS_COVERED_LIMIT);
    }
  }
  return next;
}

export function gmCarryOverReducer(state: GmCarryOver, event: GmCarryOverEvent): GmCarryOver {
  switch (event.type) {
    case 'session_resumed': {
      const allowed = guidanceAllowed(event.latestGm);
      return {
        guidance: allowed ? adviceOf(event.latestGm?.next_turn_guidance) : null,
        speechState: allowed ? event.latestGm?.next_speech_state ?? null : null,
        emotionalState: null,
        characterStates: rebuildCharacterStates(event.postTurnLog),
        topicsCovered: event.latestGm?.topics_covered ?? [],
      };
    }
    case 'session_started':
      // Asymmetry kept: the proposed speech state is not cleared here.
      return { ...state, guidance: null, emotionalState: null, characterStates: {}, topicsCovered: [] };
    case 'turn_started':
      return { ...state, guidance: null, speechState: null };
    case 'gm_post_turn': {
      if (!event.current) return state;
      const ev = event.result;
      const executed = ev.execution_status === 'executed';
      const allowed = guidanceAllowed(ev);
      return {
        guidance: allowed ? adviceOf(ev.next_turn_guidance) : null,
        speechState: allowed ? ev.next_speech_state ?? null : null,
        characterStates: ev.character_key && ev.character_state_after
          ? { ...state.characterStates, [ev.character_key]: ev.character_state_after }
          : state.characterStates,
        emotionalState: executed
          ? ev.memory_after?.relationship.emotionalState ?? state.emotionalState
          : state.emotionalState,
        topicsCovered: executed && ev.topics_covered?.length
          ? addTopics(state.topicsCovered, ev.topics_covered)
          : state.topicsCovered,
      };
    }
    case 'call_opened':
      // Asymmetry kept: the character states are not cleared here.
      return { ...state, guidance: null, speechState: null, emotionalState: null, topicsCovered: [] };
    case 'session_reset':
      // Asymmetry kept: neither the speech state, nor the topics, nor the character states are cleared here.
      return { ...state, guidance: null, emotionalState: null };
  }
}

/** The advice parts passed to the turn (read before `turn_started`). */
export function selectGmGuidanceParts(state: GmCarryOver): GmGuidancePart[] {
  return state.guidance ? [state.guidance] : [];
}

/** The speech state passed to the turn (read before `turn_started`). */
export function selectGmSpeechState(state: GmCarryOver): string | null {
  return state.speechState;
}

export function selectEmotionalState(state: GmCarryOver): string | null {
  return state.emotionalState;
}

export function selectTopicsCovered(state: GmCarryOver): string[] {
  return state.topicsCovered;
}

export function selectCharacterState(state: GmCarryOver, character: string): StateLevels | null {
  return state.characterStates[character] ?? null;
}
