/**
 * Admin › Alertes by session language (multilingual plan, lot M10): which
 * language a voice error, a turn, a latency or a model call belongs to, read
 * from fields already recorded — no new column, no migration.
 *
 * Order: the `locale` written in the row's metadata when it happened (lot M1
 * telemetry: `voice_error`, `voice_turn_*`), then the language of its session
 * (`sessions.locale`), else « unknown » (rows before lot M1, sessions older than
 * the window, or no session). A row is never guessed into French.
 */
import { LOCALES, UNKNOWN_LOCALE, sessionLocaleKey, type Locale } from "@/services/locale/locales";

export type AlertLocale = Locale | typeof UNKNOWN_LOCALE;
export const ALL_ALERT_LOCALES = "all";
export type AlertLocaleFilter = AlertLocale | typeof ALL_ALERT_LOCALES;

export interface LocaleTaggedRow {
  session_id?: string | null;
  metadata_json?: unknown;
}

export function alertRowLocale(row: LocaleTaggedRow, sessionLocales: ReadonlyMap<string, AlertLocale>): AlertLocale {
  const metadata = row.metadata_json;
  if (metadata && typeof metadata === "object") {
    const recorded = sessionLocaleKey(metadata as { locale?: unknown });
    if (recorded !== UNKNOWN_LOCALE) return recorded;
  }
  if (row.session_id) return sessionLocales.get(row.session_id) ?? UNKNOWN_LOCALE;
  return UNKNOWN_LOCALE;
}

/** Session id → language, from `sessions` rows (`locale` unreadable → « unknown »). */
export function sessionLocaleMap(sessions: ReadonlyArray<{ id: string; locale?: unknown }>): Map<string, AlertLocale> {
  return new Map(sessions.map((session) => [session.id, sessionLocaleKey(session)]));
}

export function filterRowsByLocale<Row extends LocaleTaggedRow>(
  rows: ReadonlyArray<Row>,
  filter: AlertLocaleFilter,
  sessionLocales: ReadonlyMap<string, AlertLocale>,
): Row[] {
  if (filter === ALL_ALERT_LOCALES) return [...rows];
  return rows.filter((row) => alertRowLocale(row, sessionLocales) === filter);
}

export interface AlertSignalRows {
  sessions: ReadonlyArray<{ id: string; locale?: unknown }>;
  voiceErrors: ReadonlyArray<LocaleTaggedRow & { error_type: string; provider?: string | null }>;
  turns: ReadonlyArray<LocaleTaggedRow & { severity?: string | null; metadata_json?: unknown }>;
  latencies: ReadonlyArray<LocaleTaggedRow & { t_turn_total_ms?: number | null }>;
  llmFailures: ReadonlyArray<LocaleTaggedRow>;
}

export interface LocaleAlertSummary {
  locale: AlertLocale;
  sessions: number;
  voiceErrors: number;
  /** Provider → number of voice errors, most frequent first (« sans fournisseur » when empty). */
  providers: Array<{ provider: string; count: number }>;
  fallbacks: number;
  criticalTurns: number;
  p95Ms: number | null;
  llmFailures: number;
}

export function p95(values: ReadonlyArray<number | null | undefined>): number | null {
  const sorted = values.filter((value): value is number => typeof value === "number").sort((left, right) => left - right);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : null;
}

/**
 * One line per language seen in the window, in the order of the known
 * languages, « unknown » last. Errors whose type starts with `excludedErrorPrefix`
 * (questionnaire score proposals) are not voice errors, as on the main cards.
 */
export function summarizeAlertsByLocale(rows: AlertSignalRows, excludedErrorPrefix?: string): LocaleAlertSummary[] {
  const sessionLocales = sessionLocaleMap(rows.sessions);
  const order: AlertLocale[] = [...LOCALES, UNKNOWN_LOCALE];
  const summaries = new Map<AlertLocale, LocaleAlertSummary>();
  const summaryFor = (locale: AlertLocale) => {
    let summary = summaries.get(locale);
    if (!summary) {
      summary = { locale, sessions: 0, voiceErrors: 0, providers: [], fallbacks: 0, criticalTurns: 0, p95Ms: null, llmFailures: 0 };
      summaries.set(locale, summary);
    }
    return summary;
  };
  for (const session of rows.sessions) summaryFor(sessionLocales.get(session.id) ?? UNKNOWN_LOCALE).sessions += 1;
  const providerCounts = new Map<AlertLocale, Map<string, number>>();
  for (const error of rows.voiceErrors) {
    if (excludedErrorPrefix && error.error_type.startsWith(excludedErrorPrefix)) continue;
    const locale = alertRowLocale(error, sessionLocales);
    summaryFor(locale).voiceErrors += 1;
    const counts = providerCounts.get(locale) ?? new Map<string, number>();
    const provider = error.provider?.trim() || "sans fournisseur";
    counts.set(provider, (counts.get(provider) ?? 0) + 1);
    providerCounts.set(locale, counts);
  }
  for (const turn of rows.turns) {
    const summary = summaryFor(alertRowLocale(turn, sessionLocales));
    const metadata = (turn.metadata_json ?? {}) as { had_fallback?: unknown };
    if (metadata.had_fallback === true) summary.fallbacks += 1;
    if (turn.severity === "critical" || turn.severity === "failed") summary.criticalTurns += 1;
  }
  const latencies = new Map<AlertLocale, Array<number | null | undefined>>();
  for (const latency of rows.latencies) {
    const locale = alertRowLocale(latency, sessionLocales);
    summaryFor(locale);
    latencies.set(locale, [...(latencies.get(locale) ?? []), latency.t_turn_total_ms]);
  }
  for (const failure of rows.llmFailures) summaryFor(alertRowLocale(failure, sessionLocales)).llmFailures += 1;
  for (const [locale, values] of latencies) summaryFor(locale).p95Ms = p95(values);
  for (const [locale, counts] of providerCounts) {
    summaryFor(locale).providers = [...counts].map(([provider, count]) => ({ provider, count }))
      .sort((left, right) => right.count - left.count || left.provider.localeCompare(right.provider));
  }
  return order.filter((locale) => summaries.has(locale)).map((locale) => summaries.get(locale)!);
}
