/**
 * Reading the post-turn GM output (one JSON object per call).
 *
 * Pure functions: extraction of the JSON object and a bounded description of
 * an unreadable output (shape, stop reason, sizes), never its text.
 */

import { REQUIRED_GM_JSON_FIELDS } from "@/services/gameMasterContract";

/** Why an output could not be read, without any of its content. */
export type GmOutputShape =
  /** Nothing usable came back (empty content). */
  | "empty"
  /** The object starts but never closes: cut by the token budget. */
  | "truncated"
  /** No JSON object at all (prose only). */
  | "no_object"
  /** A closed object that JSON.parse refuses (syntax). */
  | "syntax";

export interface GmOutputDiagnostic {
  output_shape: GmOutputShape;
  finish_reason: string | null;
  output_chars: number;
  completion_tokens: number | null;
}

function stripFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
}

interface ObjectScan {
  /** Balanced top-level objects, in order. */
  objects: string[];
  /** An object was opened and never closed (or a string never ended). */
  unterminated: boolean;
}

function scanObjects(text: string): ObjectScan {
  const objects: string[] = [];
  let start = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      if (depth > 0) inString = true;
    } else if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) objects.push(text.slice(start, i + 1));
    }
  }
  return { objects, unterminated: depth > 0 };
}

/**
 * Returns the parsed GM object, or `undefined` when no object can be read.
 * Accepts a fenced block and text around a single object.
 */
export function extractGmJson(text: string): unknown {
  const trimmed = stripFences(text);
  try { return JSON.parse(trimmed); } catch { /* scan below */ }

  for (const candidate of scanObjects(trimmed).objects) {
    try { return JSON.parse(candidate); } catch { /* try next balanced object */ }
  }
  return undefined;
}

/** Every key the contract allows in memory_delta (`EXPERIENCE_DIRECTOR_SYSTEM_PROMPT`). */
const MEMORY_DELTA_KEYS = new Set([
  "interlocutor", "userFacts", "maxDisclosures", "commitments", "openThreads", "resolvedThreadIds", "topics", "relationship", "lastExchange",
]);
/** Optional root fields the model writes after memory_delta: found inside it when its brace is the missing one. */
const ROOT_FIELDS_AFTER_MEMORY = ["next_speech_state", "character_state_delta"] as const;
/** A text value closed, then a key opened by mistake and dropped at once: `"…fin.","}` for `"…fin."}`. */
const STRAY_KEY_OPENING = '","}';

/** Fields that only belong to the root or to memory_delta: seen deeper, a neighbour swallowed them for want of its own brace. */
const TOP_FIELDS = new Set<string>([...REQUIRED_GM_JSON_FIELDS, ...ROOT_FIELDS_AFTER_MEMORY, ...MEMORY_DELTA_KEYS]);
/** `labels` has its own `topics`. */
const LABELS_OWN_FIELD = "topics";

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** True when a nested object holds a field of an outer one: its brace is the missing one, and the field would be lost. */
function swallowsAField(name: string, value: unknown): boolean {
  if (Array.isArray(value)) return value.some((item) => swallowsAField(name, item));
  if (!isRecord(value)) return false;
  const entries = Object.entries(value);
  // Free keys, closed values: a foreign field shows by its value.
  if (name === "topicOpenness") return entries.some(([, state]) => state !== "closed" && state !== "partial" && state !== "open");
  if (name === "changes") return entries.some(([, step]) => typeof step !== "number");
  return entries.some(([key, child]) =>
    (TOP_FIELDS.has(key) && !(name === "labels" && key === LABELS_OWN_FIELD)) || swallowsAField(key, child));
}

function parseObject(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : undefined;
  } catch { return undefined; }
}

/**
 * Reads an output the model ended itself with one slip of punctuation (10 of the 11 unreadable outputs captured
 * on 31 December 2026, gpt-5.6-luna, `finish_reason` "stop"): one brace missing at the end of the object, or at the end of
 * memory_delta before an optional root field, which then goes back to the root; or one stray `,"` before a brace.
 * Adds one brace or drops that `,"`, never a field or a value: a required field missing at the root, or any doubt on
 * memory_delta (unknown key, no last exchange) or on a nested object (field of an outer one), leaves the output unreadable.
 */
export function restoreSlippedGmJson(text: string, finishReason: string | null | undefined): Record<string, unknown> | undefined {
  const trimmed = stripFences(text);
  if (finishReason !== "stop" || !trimmed.startsWith("{") || !trimmed.endsWith("}")) return undefined;
  const around = trimmed.split(STRAY_KEY_OPENING);
  const root = parseObject(`${trimmed}}`) ?? (around.length === 2 ? parseObject(around.join('"}')) : undefined);
  if (!root || REQUIRED_GM_JSON_FIELDS.some((field) => !Object.prototype.hasOwnProperty.call(root, field))) return undefined;
  const memory = root.memory_delta;
  const restored: Record<string, unknown> = { ...root };
  if (memory !== null) {
    if (!isRecord(memory)) return undefined;
    const memoryDelta = { ...memory };
    for (const field of ROOT_FIELDS_AFTER_MEMORY) {
      if (!Object.prototype.hasOwnProperty.call(memoryDelta, field)) continue;
      // Said twice: nothing tells which one holds.
      if (Object.prototype.hasOwnProperty.call(root, field)) return undefined;
      restored[field] = memoryDelta[field];
      delete memoryDelta[field];
    }
    if (typeof memoryDelta.lastExchange !== "string" || Object.keys(memoryDelta).some((key) => !MEMORY_DELTA_KEYS.has(key))) return undefined;
    restored.memory_delta = memoryDelta;
  }
  const lost = Object.entries(restored).some(([key, value]) => key === "memory_delta" && isRecord(value)
    ? Object.entries(value).some(([name, child]) => swallowsAField(name, child))
    : swallowsAField(key, value));
  return lost ? undefined : restored;
}

/** Bounded description of an output that `extractGmJson` could not read. */
export function describeUnreadableGmOutput(
  text: string,
  finishReason: string | null | undefined,
  completionTokens: number | null | undefined,
): GmOutputDiagnostic {
  const trimmed = stripFences(text);
  const scan = scanObjects(trimmed);
  const shape: GmOutputShape = !trimmed
    ? "empty"
    : finishReason === "length" || (scan.unterminated && !scan.objects.length)
      ? "truncated"
      : !scan.objects.length
        ? "no_object"
        : "syntax";
  return {
    output_shape: shape,
    finish_reason: finishReason ?? null,
    output_chars: text.length,
    completion_tokens: typeof completionTokens === "number" ? completionTokens : null,
  };
}
