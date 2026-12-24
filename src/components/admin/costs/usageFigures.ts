/** Periods and figures of the three consumption screens, the same in the current admin and in the new one. */
export interface UsageRangeOption {
  id: string;
  label: string;
}

export const VOICE_VIDEO_RANGES: readonly UsageRangeOption[] = [
  { id: "24h", label: "24 heures" },
  { id: "7d", label: "7 jours" },
  { id: "30d", label: "30 jours" },
  { id: "all", label: "Tout" },
];

export const LLM_RANGES: readonly UsageRangeOption[] = [
  { id: "today", label: "Aujourd'hui" },
  { id: "7d", label: "7 jours" },
  { id: "30d", label: "30 jours" },
  { id: "all", label: "Tout" },
];

const DAY_MS = 86400000;

export function rangeStart(range: string, now = new Date()): Date {
  if (range === "today") return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === "24h") return new Date(now.getTime() - DAY_MS);
  if (range === "7d") return new Date(now.getTime() - 7 * DAY_MS);
  if (range === "30d") return new Date(now.getTime() - 30 * DAY_MS);
  return new Date(0);
}

export const fmtMs = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)} ms`);
export const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleString("fr-CH") : "—");
export const fmtMinutes = (s: number) => `${(s / 60).toFixed(1)} min`;
export const fmtCost = (v: number) => `$${v.toFixed(6)}`;
export const fmtTokens = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

/** The API answers at most this many rows, whatever limit is asked. */
export const API_ROWS = 1000;

/** A list this long was cut, by its own limit or by the API: there may be more. */
export const isCut = (length: number, limit: number) => length >= limit || length === API_ROWS;

/** What a screen really read, which the current admin does not say. */
export interface UsageReading {
  /** Sandbox choice the rows answer to; `null` = nothing read yet. */
  sandboxes: boolean | null;
  error: string | null;
  /** Oldest row, when the list was cut: a period that starts before it is a minimum. */
  cutAt: string | null;
}

export const NOTHING_READ: UsageReading = { sandboxes: null, error: null, cutAt: null };

/** True when rows of a period that starts at `start` may be missing. */
export const isMinimum = (reading: UsageReading, start: Date) => reading.cutAt !== null && new Date(reading.cutAt) > start;
