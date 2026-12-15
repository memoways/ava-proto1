/**
 * Simultaneous conversation seats and video stations (Soleure, lot 1).
 * Plan: docs/plan_soleure_places_stations.md.
 *
 * The server decides (`acquire_conversation_seat`, atomic per environment): video only
 * for a declared station with a video place left, else voice while a voice place is left,
 * else the character is busy. The browser keeps its seat alive with a heartbeat and
 * releases it when the call ends; a seat nobody confirms expires after its lease.
 *
 * Limits are off by default: nothing is taken, nothing changes. A failed or missing
 * server function never blocks a call: the call goes on as before.
 */
import { supabase } from "@/integrations/supabase/client";
import { loadEnvironmentSetting, saveEnvironmentSetting } from "./environmentContext";
import type { OutputMode } from "./streamingAvatar/types";

/** admin_settings key; without the `ava_` prefix only admins can read it (station code hashes). */
export const CONCURRENCY_LIMITS_KEY = "concurrency_limits";

export interface StationEntry {
  id: string;
  label: string;
  /** SHA-256 (hex) of the station code; the code itself is never stored. */
  codeHash: string;
}

export interface ConcurrencyLimits {
  enabled: boolean;
  videoMax: number;
  voiceMax: number;
  /** A seat without heartbeat for this long is freed (closed tab, lost network). */
  leaseSeconds: number;
  /** Video starts per 10 minutes for a station (players keep 3). */
  stationStartsPer10Min: number;
  stations: StationEntry[];
}

export const concurrencyLimitsDefaults: ConcurrencyLimits = {
  enabled: false,
  videoMax: 2,
  voiceMax: 10,
  leaseSeconds: 90,
  stationStartsPer10Min: 30,
  stations: [],
};

/** Same bounds as `private.conversation_limits`. */
const BOUNDS = {
  videoMax: [0, 50],
  voiceMax: [0, 200],
  leaseSeconds: [30, 600],
  stationStartsPer10Min: [3, 120],
} as const;

function bounded(value: unknown, [min, max]: readonly [number, number], fallback: number): number {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
}

function normalizeStations(value: unknown): StationEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((entry) => {
    const raw = entry && typeof entry === "object" ? entry as Record<string, unknown> : {};
    const id = typeof raw.id === "string" ? raw.id.trim().slice(0, 40) : "";
    const codeHash = typeof raw.codeHash === "string" && /^[0-9a-f]{64}$/.test(raw.codeHash) ? raw.codeHash : "";
    if (!id || !codeHash || seen.has(id)) return [];
    seen.add(id);
    const label = typeof raw.label === "string" && raw.label.trim() ? raw.label.trim().slice(0, 60) : id;
    return [{ id, label, codeHash }];
  });
}

export function normalizeConcurrencyLimits(value: unknown): ConcurrencyLimits {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const d = concurrencyLimitsDefaults;
  return {
    enabled: raw.enabled === true,
    videoMax: bounded(raw.videoMax, BOUNDS.videoMax, d.videoMax),
    voiceMax: bounded(raw.voiceMax, BOUNDS.voiceMax, d.voiceMax),
    leaseSeconds: bounded(raw.leaseSeconds, BOUNDS.leaseSeconds, d.leaseSeconds),
    stationStartsPer10Min: bounded(raw.stationStartsPer10Min, BOUNDS.stationStartsPer10Min, d.stationStartsPer10Min),
    stations: normalizeStations(raw.stations),
  };
}

export async function loadConcurrencyLimits(): Promise<ConcurrencyLimits> {
  return normalizeConcurrencyLimits(await loadEnvironmentSetting<unknown>(CONCURRENCY_LIMITS_KEY, {}, (_defaults, stored) => stored));
}

/** Saves, then rereads: a different readback is reported, never assumed saved. */
export async function saveConcurrencyLimits(value: ConcurrencyLimits): Promise<ConcurrencyLimits> {
  const normalized = normalizeConcurrencyLimits(value);
  await saveEnvironmentSetting(CONCURRENCY_LIMITS_KEY, normalized);
  const confirmed = await loadConcurrencyLimits();
  if (JSON.stringify(confirmed) !== JSON.stringify(normalized)) {
    throw new Error("Relecture différente : limites non confirmées. Rechargez la page.");
  }
  return confirmed;
}

// ---- Station code (kept by the tablet) --------------------------------------

export const STATION_PARAM = "station";
const STATION_STORAGE_KEY = "ava_station_code";
const STATION_CODE_PATTERN = /^[A-Za-z0-9_-]{16,200}$/;

/**
 * Reads `?station=CODE` once and keeps it on this device (localStorage, survives reloads
 * and new visitors); `?station=off` forgets it. Without the parameter, the kept code.
 */
export function readStationCode(search: string = globalThis.location?.search ?? ""): string | null {
  const fromUrl = new URLSearchParams(search).get(STATION_PARAM)?.trim() ?? null;
  try {
    if (fromUrl === "off") {
      globalThis.localStorage?.removeItem(STATION_STORAGE_KEY);
      return null;
    }
    if (fromUrl && STATION_CODE_PATTERN.test(fromUrl)) {
      globalThis.localStorage?.setItem(STATION_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const kept = globalThis.localStorage?.getItem(STATION_STORAGE_KEY) ?? null;
    return kept && STATION_CODE_PATTERN.test(kept) ? kept : null;
  } catch {
    return fromUrl && STATION_CODE_PATTERN.test(fromUrl) ? fromUrl : null;
  }
}

/** 32 random hex characters (128 bits): its hash can be stored readable by admins. */
export function generateStationCode(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashStationCode(code: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function stationLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/?${STATION_PARAM}=${encodeURIComponent(code)}`;
}

// ---- Decision ---------------------------------------------------------------

export type SeatReason =
  | "limits_off" | "station" | "not_station" | "video_full" | "voice" | "voice_full"
  | "already_seated" | "unavailable"
  // Festival guard (lot 2): video closed by the switch, the daily cap or the envelope.
  | "voice_everywhere" | "video_daily_cap" | "budget_reached";

export interface SeatDecision {
  /** False when limits are off or the server could not be asked: nothing was taken. */
  enforced: boolean;
  /** False when no seat was taken: limits off, or video closed by the festival guard while they are off. */
  seated: boolean;
  granted: "video" | "voice" | null;
  reason: SeatReason;
  leaseSeconds: number;
  stationId: string | null;
  /** When refused: estimated wait in seconds (an upper bound), else 0. */
  retryAfterSeconds: number;
  occupancy: { video: number; voice: number; videoMax: number; voiceMax: number } | null;
}

const RETRY_BOUNDS = [0, 3600] as const;

export function parseSeatDecision(raw: unknown, wantsVideo: boolean): SeatDecision {
  const value = raw && typeof raw === "object" ? raw as Record<string, unknown> : null;
  const granted = value?.granted === "video" || value?.granted === "voice" ? value.granted : null;
  if (!value || (value.enforced !== true && value.enforced !== false)) {
    return { enforced: false, seated: false, granted: wantsVideo ? "video" : "voice", reason: "unavailable",
      leaseSeconds: concurrencyLimitsDefaults.leaseSeconds, stationId: null, retryAfterSeconds: 0, occupancy: null };
  }
  const occupancy = value.occupancy && typeof value.occupancy === "object"
    ? value.occupancy as SeatDecision["occupancy"]
    : null;
  return {
    enforced: value.enforced === true,
    seated: value.enforced === true && granted !== null && value.seated !== false,
    granted: value.enforced === true ? granted : (wantsVideo ? "video" : "voice"),
    reason: (typeof value.reason === "string" ? value.reason : "unavailable") as SeatReason,
    leaseSeconds: bounded(value.leaseSeconds, BOUNDS.leaseSeconds, concurrencyLimitsDefaults.leaseSeconds),
    stationId: typeof value.stationId === "string" ? value.stationId : null,
    retryAfterSeconds: bounded(value.retryAfter, RETRY_BOUNDS, 0),
    occupancy,
  };
}

/**
 * Call mode after the seat: limits off → as resolved; video granted → as resolved (a
 * voice-only character stays voice); voice granted → voice; nothing granted → busy.
 */
export function seatCallMode(decision: SeatDecision, wanted: OutputMode): { mode: OutputMode; busy: boolean } {
  if (!decision.enforced) return { mode: wanted, busy: false };
  if (decision.granted === null) return { mode: "tts", busy: true };
  return { mode: decision.granted === "voice" ? "tts" : wanted, busy: false };
}

/** Thrown by the call setup when every voice place is taken. */
export class SeatsFullError extends Error {
  constructor(readonly character: string, readonly sessionId: string, readonly retryAfterSeconds: number) {
    super("conversation seats full");
    this.name = "SeatsFullError";
  }
}

// ---- Held seat ----------------------------------------------------------------

interface SeatRpc {
  (name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

const defaultRpc: SeatRpc = (name, args) => supabase.rpc(name as never, args as never) as never;

let held: { sessionId: string; timer: ReturnType<typeof setInterval> | null } | null = null;

let releasing: Promise<void> | null = null;

/** Heartbeat period: a third of the lease, at most 20 s. */
export function heartbeatPeriodMs(leaseSeconds: number): number {
  return Math.min(20_000, Math.max(5_000, Math.floor((leaseSeconds * 1000) / 3)));
}

/**
 * Asks a seat for the session. Releases the seat held by a previous call first.
 * Never throws: a server failure returns an unenforced decision (call as before).
 */
export async function acquireConversationSeat(
  sessionId: string,
  wantsVideo: boolean,
  options: { stationCode?: string | null; rpc?: SeatRpc } = {},
): Promise<SeatDecision> {
  const rpc = options.rpc ?? defaultRpc;
  // A hang-up releases without waiting: its release must land before the next call of the same session asks.
  await releasing;
  if (held && held.sessionId !== sessionId) await releaseConversationSeat("next_call", { rpc });
  const stationCode = options.stationCode === undefined ? readStationCode() : options.stationCode;
  let decision: SeatDecision;
  try {
    const { data, error } = await rpc("acquire_conversation_seat", {
      p_session_id: sessionId,
      p_wants_video: wantsVideo,
      p_station_code: stationCode,
    });
    if (error) throw new Error(error.message);
    decision = parseSeatDecision(data, wantsVideo);
  } catch (error) {
    console.warn("[seats] seat check unavailable, call goes on as before", error);
    decision = parseSeatDecision(null, wantsVideo);
  }
  if (decision.seated) {
    const timer = setInterval(() => {
      void Promise.resolve(rpc("heartbeat_conversation_seat", { p_session_id: sessionId }))
        .then(({ data }) => {
          if ((data as { active?: boolean } | null)?.active === false) {
            console.warn("[seats] seat expired during the call; the conversation goes on");
          }
        })
        .catch(() => { /* next beat retries */ });
    }, heartbeatPeriodMs(decision.leaseSeconds));
    held = { sessionId, timer };
  }
  return decision;
}

/** Frees the held seat now (hang-up, end of the experience). Never throws. */
export async function releaseConversationSeat(reason = "ended", options: { rpc?: SeatRpc } = {}): Promise<void> {
  const current = held;
  held = null;
  if (!current) return;
  if (current.timer) clearInterval(current.timer);
  const release = (async () => {
    try {
      await (options.rpc ?? defaultRpc)("release_conversation_seat", { p_session_id: current.sessionId, p_reason: reason });
    } catch (error) {
      console.warn("[seats] release failed; the seat expires with its lease", error);
    }
  })();
  releasing = release;
  await release;
  if (releasing === release) releasing = null;
}

export interface LineStatus {
  free: boolean;
  /** Estimated wait while busy (an upper bound: a conversation can end earlier). */
  retryAfterSeconds: number;
}

/** Is a line free again? Reserves nothing. `null` when the server could not say. */
export async function checkConversationLine(
  sessionId: string,
  options: { stationCode?: string | null; rpc?: SeatRpc } = {},
): Promise<LineStatus | null> {
  try {
    const { data, error } = await (options.rpc ?? defaultRpc)("conversation_line_status", {
      p_session_id: sessionId,
      p_station_code: options.stationCode === undefined ? readStationCode() : options.stationCode,
    });
    const value = data as { free?: unknown; retryAfter?: unknown } | null;
    if (error || typeof value?.free !== "boolean") return null;
    return { free: value.free, retryAfterSeconds: bounded(value.retryAfter, RETRY_BOUNDS, 0) };
  } catch {
    return null;
  }
}

/** Session whose seat this page holds, if any. */
export function heldSeatSessionId(): string | null {
  return held?.sessionId ?? null;
}

// ---- Admin ------------------------------------------------------------------

export interface SeatOccupancy {
  limits: Omit<ConcurrencyLimits, "stations">;
  seats: Array<{ sessionId: string; kind: "video" | "voice"; stationId: string | null; acquiredAt: string; heartbeatAt: string; stale: boolean }>;
  /** Today's decisions by reason (`voice_full` = refusals). */
  today: Partial<Record<SeatReason, number>>;
}

export async function loadSeatOccupancy(environmentId: string): Promise<SeatOccupancy> {
  const { data, error } = await supabase.rpc("admin_conversation_occupancy" as never, { p_environment_id: environmentId } as never);
  if (error) throw new Error(error.message);
  const value = (data ?? {}) as Partial<SeatOccupancy>;
  return {
    limits: normalizeConcurrencyLimits(value.limits),
    seats: Array.isArray(value.seats) ? value.seats : [],
    today: value.today && typeof value.today === "object" ? value.today : {},
  };
}
