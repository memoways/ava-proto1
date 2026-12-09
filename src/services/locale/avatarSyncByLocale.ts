/**
 * Lip sync measures (`avatar_av_sync` rows, Anam) grouped by session language
 * (multilingual plan, lot M7). Each row already carries `locale` and
 * `device_class` since lot M1; rows written before have no language and stay
 * apart (`unknown`). Pure: the admin reads the rows, this sums them up.
 */
import { LOCALES, UNKNOWN_LOCALE, sessionLocaleKey, type Locale } from "./locales";

export interface AvatarSyncRow {
  locale?: unknown;
  session_id?: string | null;
  device_class?: unknown;
  voiced_samples?: number;
  offset_median_ms?: number | null;
  offset_spread_ms?: number | null;
  corrections?: number;
}

export interface AvatarSyncLocaleSummary {
  locale: Locale | typeof UNKNOWN_LOCALE;
  sessions: number;
  lines: number;
  /** Lines with the voice audible while measured. */
  measuredLines: number;
  /** Median of the per-line median offsets: + image ahead, − voice ahead. */
  offsetMedianMs: number | null;
  /** Median of the per-line spreads (floating inside a line). */
  spreadMedianMs: number | null;
  /** Share of measured lines whose offset stays within ±`toleranceMs`. */
  withinTolerance: number | null;
  corrections: number;
  /** Lines per device class (`desktop`, `tablet`, …). */
  devices: Record<string, number>;
}

/** Indicative tolerance for comparing languages (not a perception threshold). */
export const AVATAR_SYNC_TOLERANCE_MS = 80;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2);
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** One summary per language found, in the order of `LOCALES`, rows without language last. */
export function summarizeAvatarSyncByLocale(
  rows: readonly AvatarSyncRow[],
  toleranceMs = AVATAR_SYNC_TOLERANCE_MS,
): AvatarSyncLocaleSummary[] {
  const groups = new Map<string, AvatarSyncRow[]>();
  for (const row of rows) {
    const key = sessionLocaleKey(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const order: string[] = [...LOCALES, UNKNOWN_LOCALE];
  return [...groups.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([locale, group]) => {
      const measured = group.filter((row) => (row.voiced_samples ?? 0) > 0 && finite(row.offset_median_ms));
      const offsets = measured.map((row) => row.offset_median_ms as number);
      const spreads = measured.map((row) => row.offset_spread_ms).filter(finite);
      const devices: Record<string, number> = {};
      for (const row of group) {
        const device = typeof row.device_class === "string" ? row.device_class : "inconnu";
        devices[device] = (devices[device] ?? 0) + 1;
      }
      return {
        locale: locale as AvatarSyncLocaleSummary["locale"],
        sessions: new Set(group.map((row) => row.session_id).filter(Boolean)).size,
        lines: group.length,
        measuredLines: measured.length,
        offsetMedianMs: median(offsets),
        spreadMedianMs: median(spreads),
        withinTolerance: offsets.length
          ? offsets.filter((offset) => Math.abs(offset) <= toleranceMs).length / offsets.length
          : null,
        corrections: group.reduce((sum, row) => sum + (finite(row.corrections) ? row.corrections : 0), 0),
        devices,
      };
    });
}
