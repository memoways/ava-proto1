/**
 * What each call of an experience did with its video, one `call_video` event per call.
 * The `sessions` columns only describe the latest video call: without these events, the
 * second call of an experience erases what happened in the first one.
 */
import { appendExperienceEvent } from "./experienceDirector";
import type { RuntimeCharacter } from "@/types";

export const CALL_VIDEO_EVENT = "call_video";

/** shown: first image received; voice: voice chosen by a rule; failed: no image; abandoned: hung up before it. */
export type CallVideoStatus = "shown" | "voice" | "failed" | "abandoned";

export interface CallVideoEvent {
  character: string | null;
  status: CallVideoStatus;
  provider: string | null;
  firstFrameMs: number | null;
  reason: string | null;
}

export interface CallVideoRecord {
  /** The first outcome of the call is kept; later ones are ignored. */
  settle(status: CallVideoStatus, detail?: { firstFrameMs?: number | null; reason?: string | null }): void;
}

export function startCallVideoRecord(
  input: { sessionId: string; character: RuntimeCharacter; provider: string | null },
  append: typeof appendExperienceEvent = appendExperienceEvent,
): CallVideoRecord {
  const eventKey = `call-video:${crypto.randomUUID()}`;
  let settled = false;
  return {
    settle(status, detail = {}) {
      if (settled) return;
      settled = true;
      void append({
        sessionId: input.sessionId,
        eventKey,
        eventType: CALL_VIDEO_EVENT,
        character: input.character,
        payload: {
          status,
          provider: input.provider,
          firstFrameMs: detail.firstFrameMs ?? null,
          reason: detail.reason?.slice(0, 500) ?? null,
        },
      });
    },
  };
}

const STATUSES: readonly CallVideoStatus[] = ["shown", "voice", "failed", "abandoned"];

/** A stored event row, or null when it is not readable. */
export function parseCallVideoEvent(row: { character_key?: unknown; payload?: unknown }): CallVideoEvent | null {
  const payload = row.payload && typeof row.payload === "object" ? row.payload as Record<string, unknown> : {};
  const status = STATUSES.find((value) => value === payload.status);
  if (!status) return null;
  return {
    character: typeof row.character_key === "string" ? row.character_key : null,
    status,
    provider: typeof payload.provider === "string" ? payload.provider : null,
    firstFrameMs: typeof payload.firstFrameMs === "number" ? payload.firstFrameMs : null,
    reason: typeof payload.reason === "string" ? payload.reason : null,
  };
}
