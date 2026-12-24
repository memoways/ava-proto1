import type { PosthogLatencyStats, PosthogPeriod } from "@/services/posthogLatencyStats";

export const POSTHOG_DASHBOARD_URL = "https://eu.posthog.com/project/137897/dashboard";

/** Each filter, and where a reading lists the values seen for it. */
export const FILTER_PROVIDERS = {
  character: "characters", model: "models", stt: "stt", tts: "tts", video: "video", browser: "browsers", device: "devices",
} as const;

export type FilterKey = keyof typeof FILTER_PROVIDERS;
export type ProviderKey = (typeof FILTER_PROVIDERS)[FilterKey];
export type FilterState = Record<FilterKey, string>;
export type FilterOptions = Record<FilterKey, string[]>;

export const EMPTY_FILTERS: FilterState = { character: "", model: "", stt: "", tts: "", video: "", browser: "", device: "" };
export const EMPTY_FILTER_OPTIONS: FilterOptions = { character: [], model: [], stt: [], tts: [], video: [], browser: [], device: [] };

/** What a reading was asked with. */
export interface TelemetryChoices {
  period: PosthogPeriod;
  from: string;
  to: string;
  filters: FilterState;
  includeSandbox: boolean;
}

export const DEFAULT_CHOICES: TelemetryChoices = { period: "24h", from: "", to: "", filters: EMPTY_FILTERS, includeSandbox: false };

/** Last choices applied in this tab: the two latency pages of the new admin start from the same ones. */
const shared: { choices: TelemetryChoices; options: FilterOptions } = { choices: DEFAULT_CHOICES, options: EMPTY_FILTER_OPTIONS };
export const sharedTelemetry = {
  get: () => ({ ...shared }),
  keepChoices: (choices: TelemetryChoices) => { shared.choices = choices; },
  keepOptions: (options: FilterOptions) => { shared.options = options; },
  reset: () => { shared.choices = DEFAULT_CHOICES; shared.options = EMPTY_FILTER_OPTIONS; },
};

export function localPeriodRange(period: PosthogPeriod, from: string, to: string): PosthogLatencyStats["period"] | null {
  const end = period === "custom" ? new Date(to) : new Date();
  const start = period === "custom" ? new Date(from) : new Date(end);
  if (!Number.isFinite(end.getTime()) || !Number.isFinite(start.getTime())) return null;
  if (period === "24h") start.setHours(start.getHours() - 24);
  if (period === "7d") start.setDate(start.getDate() - 7);
  if (period === "30d") start.setDate(start.getDate() - 30);
  if (start >= end) return null;
  return { key: period, from: start.toISOString(), to: end.toISOString() };
}

export function mergeFilterOptions(
  current: FilterOptions,
  providers: PosthogLatencyStats["providers"],
): FilterOptions {
  const next = { ...current };
  for (const key of Object.keys(FILTER_PROVIDERS) as FilterKey[]) {
    const incoming = (providers[FILTER_PROVIDERS[key]] ?? []).map((item) => item.key);
    next[key] = [...new Set([...current[key], ...incoming])].sort((left, right) => left.localeCompare(right));
  }
  return next;
}
