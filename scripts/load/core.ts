/**
 * Load test (audit lot A2): the pure part. Tiers, cost estimate and cap, environment guard,
 * request names and per-tier summary. No app import and no network, so it is unit-tested
 * (`src/services/loadTestCore.test.ts`).
 */

/** The only environment the load test may touch. Production shares the database: the guard is strict. */
export const LOAD_ENVIRONMENT = "sandbox-ulrich";
export const BUDGET_CAP_USD = 40;

export interface Tier {
  /** Total callers of the tier, human video calls included. */
  size: number;
  simulated: number;
  humanVideos: number;
  minutes: number;
  /** Played only when asked by name; absent from the default plan. */
  label?: string;
}

/**
 * One player alone lasts 8 minutes on purpose: at one summary every 4 turns, it is what can reach the
 * `summarize-session` quota (5 per 10 minutes and per player) without any other load.
 */
export const TIERS: readonly Tier[] = [
  { size: 1, simulated: 1, humanVideos: 0, minutes: 8 },
  { size: 5, simulated: 5, humanVideos: 0, minutes: 4 },
  { size: 10, simulated: 10, humanVideos: 0, minutes: 4 },
  { size: 20, simulated: 18, humanVideos: 2, minutes: 5 },
];

/** Same ten callers as the third tier, two of them real video calls (one per declared station). */
export const MIXED_TIER: Tier = { label: "10v", size: 10, simulated: 8, humanVideos: 2, minutes: 4 };

export const tierLabel = (tier: Tier) => tier.label ?? String(tier.size);

export function parseTiers(value: string | undefined): Tier[] {
  if (!value) return [...TIERS];
  return value.split(",").map((part) => {
    const tier = [...TIERS, MIXED_TIER].find((candidate) => tierLabel(candidate) === part.trim());
    if (!tier) throw new Error(`Palier inconnu : « ${part.trim()} » (choix : ${[...TIERS, MIXED_TIER].map(tierLabel).join(", ")})`);
    return tier;
  });
}

// ---- Cost ---------------------------------------------------------------------

/**
 * Dollars per call. LLM features: averages of `llm_usage` over ten days, read on 21 Dec 2026.
 * `summarize-session` and `query-rag` report no cost: rounded-up assumptions. Voice: 0.18 $ per
 * 1,000 credits, counted at one credit per character. Video: 0.35 $ per minute.
 */
export const UNIT_COSTS = {
  prd4_chat: 0.00462,
  prd4_gm_post_turn: 0.00238,
  prd4_overlay_video_selection: 0.00058,
  prd4_told_moment: 0.00134,
  otherLlm: 0.005,
  summary: 0.003,
  ragQuery: 0.0005,
  ttsCharacter: 0.18 / 1000,
  videoMinute: 0.35,
} as const;

/** Shape of a real turn, from the same ten days: 3 voice segments of 63 characters. */
export const TURN_PROFILE = { seconds: 22, voiceCharacters: 190, overlayShare: 0.6, toldShare: 0.25, summaryEvery: 4 } as const;
/** Displayed range: a turn may speak longer than the average. */
const HIGH_FACTOR = 1.5;

export function llmCost(feature: string | undefined): number {
  const known = UNIT_COSTS as Record<string, number>;
  return feature?.startsWith("prd4_") && known[feature] !== undefined ? known[feature] : UNIT_COSTS.otherLlm;
}

export function turnCost(): number {
  return UNIT_COSTS.prd4_chat + UNIT_COSTS.prd4_gm_post_turn
    + TURN_PROFILE.overlayShare * UNIT_COSTS.prd4_overlay_video_selection
    + TURN_PROFILE.toldShare * UNIT_COSTS.prd4_told_moment
    + UNIT_COSTS.summary / TURN_PROFILE.summaryEvery
    + UNIT_COSTS.ragQuery
    + TURN_PROFILE.voiceCharacters * UNIT_COSTS.ttsCharacter;
}

export interface TierEstimate { turns: number; expected: number; high: number }

export function estimateTier(tier: Tier): TierEstimate {
  const turns = Math.ceil((tier.minutes * 60) / TURN_PROFILE.seconds) * tier.simulated;
  const video = tier.humanVideos * tier.minutes * UNIT_COSTS.videoMinute;
  const voice = turns * turnCost();
  return { turns, expected: voice + video, high: voice * HIGH_FACTOR + video };
}

/** Running cost. A real cost, once known, replaces its estimate. */
export class CostMeter {
  private readonly entries = new Map<string, number>();
  private fixed = 0;

  constructor(readonly cap = BUDGET_CAP_USD) {}

  /** Money already spent before this run (previous tiers launched separately, human calls). */
  addFixed(usd: number): void {
    if (!Number.isFinite(usd) || usd < 0) throw new Error(`Coût invalide : ${usd}`);
    this.fixed += usd;
  }

  set(id: string, usd: number): void {
    if (Number.isFinite(usd) && usd >= 0) this.entries.set(id, usd);
  }

  get total(): number {
    let sum = this.fixed;
    for (const value of this.entries.values()) sum += value;
    return sum;
  }

  /** Stop early enough for the turns already in flight to finish under the cap. */
  mustStop(playersInFlight: number): boolean {
    return this.total + playersInFlight * turnCost() * HIGH_FACTOR >= this.cap;
  }

  canStart(estimate: TierEstimate): boolean {
    return this.total + estimate.high <= this.cap;
  }
}

// ---- Guard --------------------------------------------------------------------

/** Throws unless every value read is the sandbox of the test. */
export function assertLoadEnvironment(...values: unknown[]): void {
  if (!values.length) throw new Error("Environnement non lu : arrêt.");
  for (const value of values) {
    if (value !== LOAD_ENVIRONMENT) throw new Error(`Environnement « ${String(value)} » au lieu de « ${LOAD_ENVIRONMENT} » : arrêt.`);
  }
}

// ---- Requests -----------------------------------------------------------------

/** Short stable name of a request: `query-rag`, `proxy-llm:cost`, `PATCH sessions`, `rpc:acquire_conversation_seat`. */
export function requestName(method: string, rawUrl: string, body?: unknown): string {
  const url = new URL(rawUrl);
  const fn = url.pathname.match(/\/functions\/v1\/([^/]+)/)?.[1];
  if (fn) {
    const isCost = fn === "proxy-llm" && typeof body === "string" && body.includes('"_action":"get_generation_cost"');
    return isCost ? "proxy-llm:cost" : fn;
  }
  const rpc = url.pathname.match(/\/rest\/v1\/rpc\/([^/]+)/)?.[1];
  if (rpc) return `rpc:${rpc}`;
  const table = url.pathname.match(/\/rest\/v1\/([^/]+)/)?.[1];
  if (table) return `${method.toUpperCase()} ${table}`;
  if (url.pathname.startsWith("/auth/v1/")) return `auth:${url.pathname.slice("/auth/v1/".length)}`;
  return url.hostname;
}

// ---- Events -------------------------------------------------------------------

export type LoadEvent = { player: number; at: number } & (
  | { kind: "request"; name: string; status: number; ms: number; error?: string }
  | { kind: "turn"; turn: number; ok: boolean; firstSoundMs: number | null; firstSegmentMs: number | null; ragMs: number | null;
      llmMs: number | null; gmMs: number | null; ragMatches: number | null; fallback: string | null; error: string | null }
  | { kind: "tts"; ok: boolean; firstByteMs: number | null; characters: number; error: string | null }
  | { kind: "seat"; witness: boolean; granted: "video" | "voice" | null; reason: string; occupancy: unknown }
  | { kind: "session"; sessionId: string }
  | { kind: "cost"; id: string; usd: number; measured: boolean }
  | { kind: "player_error"; stage: string; error: string }
);

export type ToPlayer =
  | { type: "init"; player: number; invitationId: string; code: string }
  | { type: "start"; tier: number; minutes: number; delayMs: number; witness: boolean }
  | { type: "stop" }
  | { type: "exit" };

export type FromPlayer =
  | { type: "loaded" }
  | { type: "ready"; environment: string }
  | { type: "init_failed"; error: string }
  /** Wrong environment or places off: the whole test stops. */
  | { type: "fatal"; error: string }
  | { type: "done"; tier: number }
  | { type: "event"; event: LoadEvent };

/** Linear interpolation on sorted values, as `get-voice-latencies`. `null` without any value. */
export function percentile(values: readonly number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * p;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return Math.round(sorted[low] + (sorted[high] - sorted[low]) * (position - low));
}

export interface RequestStats { name: string; count: number; errors: number; rateLimited: number; medianMs: number | null; p95Ms: number | null; maxMs: number | null }

export interface TierSummary {
  turns: number;
  turnsFailed: number;
  fallbacks: number;
  firstSound: { count: number; medianMs: number | null; p95Ms: number | null };
  llm: { medianMs: number | null; p95Ms: number | null };
  rag: { medianMs: number | null; p95Ms: number | null };
  gm: { medianMs: number | null; p95Ms: number | null };
  ttsFailed: number;
  requests: RequestStats[];
  requestErrors: number;
  rateLimited: number;
  seats: { granted: number; refused: number; witnessRefused: boolean | null };
  playerErrors: string[];
  costUsd: number;
}

const numbers = (values: ReadonlyArray<number | null>): number[] => values.filter((value): value is number => value !== null);
const spread = (values: readonly number[]) => ({ medianMs: percentile(values, 0.5), p95Ms: percentile(values, 0.95) });

export function summarizeTier(events: readonly LoadEvent[]): TierSummary {
  const of = <K extends LoadEvent["kind"]>(kind: K) => events.filter((event): event is Extract<LoadEvent, { kind: K }> => event.kind === kind);
  const turns = of("turn");
  const requests = of("request");
  const seats = of("seat");
  const byName = new Map<string, typeof requests>();
  for (const request of requests) byName.set(request.name, [...(byName.get(request.name) ?? []), request]);
  const failed = (request: { status: number }) => request.status === 0 || request.status >= 400;
  const costs = new Map<string, number>();
  for (const cost of of("cost")) costs.set(cost.id, cost.usd);
  const firstSounds = numbers(turns.map((turn) => turn.firstSoundMs));
  const witness = seats.find((seat) => seat.witness);
  return {
    turns: turns.length,
    turnsFailed: turns.filter((turn) => !turn.ok).length,
    fallbacks: turns.filter((turn) => turn.fallback !== null).length,
    firstSound: { count: firstSounds.length, ...spread(firstSounds) },
    llm: spread(numbers(turns.map((turn) => turn.llmMs))),
    rag: spread(numbers(turns.map((turn) => turn.ragMs))),
    gm: spread(numbers(turns.map((turn) => turn.gmMs))),
    ttsFailed: of("tts").filter((tts) => !tts.ok).length,
    requests: [...byName].map(([name, list]) => ({
      name, count: list.length, errors: list.filter(failed).length, rateLimited: list.filter((request) => request.status === 429).length,
      ...spread(list.map((request) => request.ms)), maxMs: percentile(list.map((request) => request.ms), 1),
    })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    requestErrors: requests.filter(failed).length,
    rateLimited: requests.filter((request) => request.status === 429).length,
    seats: {
      granted: seats.filter((seat) => !seat.witness && seat.granted !== null).length,
      refused: seats.filter((seat) => !seat.witness && seat.granted === null).length,
      witnessRefused: witness ? witness.granted === null : null,
    },
    playerErrors: of("player_error").map((entry) => `joueur ${entry.player}, ${entry.stage} : ${entry.error}`),
    costUsd: [...costs.values()].reduce((sum, value) => sum + value, 0),
  };
}

export const usd = (value: number): string => `${value.toFixed(2)} $`;
const ms = (value: number | null): string => value === null ? "—" : `${value} ms`;

export function planLines(tiers: readonly Tier[]): string[] {
  const estimates = tiers.map((tier) => ({ tier, estimate: estimateTier(tier) }));
  const total = estimates.reduce((sum, entry) => ({ expected: sum.expected + entry.estimate.expected, high: sum.high + entry.estimate.high }), { expected: 0, high: 0 });
  return [
    ...estimates.map(({ tier, estimate }) => `Palier ${tierLabel(tier)} : ${tier.simulated} joueur(s) simulé(s)${tier.humanVideos ? ` + ${tier.humanVideos} vidéos humaines` : ""}, ${tier.minutes} min, environ ${estimate.turns} tours, ${usd(estimate.expected)} attendus (haut : ${usd(estimate.high)})`),
    `Total : ${usd(total.expected)} attendus (haut : ${usd(total.high)}), arrêt automatique à ${usd(BUDGET_CAP_USD)}`,
  ];
}

export function reportMarkdown(rows: ReadonlyArray<{ tier: Tier; summary: TierSummary; stopped: string | null }>): string {
  const lines = [
    "| Palier | Tours | Tours en échec | Replis | Premier son médiane | Premier son p95 | Personnage p95 | Souvenirs p95 | GM p95 | Voix en échec | Erreurs | 429 | Places refusées | Coût simulé |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map(({ tier, summary }) => `| ${tierLabel(tier)} | ${summary.turns} | ${summary.turnsFailed} | ${summary.fallbacks} | ${ms(summary.firstSound.medianMs)} | ${ms(summary.firstSound.p95Ms)} | ${ms(summary.llm.p95Ms)} | ${ms(summary.rag.p95Ms)} | ${ms(summary.gm.p95Ms)} | ${summary.ttsFailed} | ${summary.requestErrors} | ${summary.rateLimited} | ${summary.seats.refused} | ${usd(summary.costUsd)} |`),
  ];
  for (const { tier, summary, stopped } of rows) {
    lines.push("", `### Palier ${tierLabel(tier)}`, "");
    if (stopped) lines.push(`Arrêté avant la fin : ${stopped}`, "");
    if (summary.seats.witnessRefused !== null) lines.push(`Joueur en trop : ${summary.seats.witnessRefused ? "refusé, comme prévu" : "accepté, anormal"}.`, "");
    lines.push("| Appel | Nombre | Erreurs | 429 | Médiane | p95 | Max |", "|---|---|---|---|---|---|---|",
      ...summary.requests.map((request) => `| ${request.name} | ${request.count} | ${request.errors} | ${request.rateLimited} | ${ms(request.medianMs)} | ${ms(request.p95Ms)} | ${ms(request.maxMs)} |`));
    if (summary.playerErrors.length) lines.push("", ...summary.playerErrors.map((error) => `- ${error}`));
  }
  return `${lines.join("\n")}\n`;
}

/** Deterministic pseudo-random numbers in [0, 1): two runs of a tier have the same rhythm. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
