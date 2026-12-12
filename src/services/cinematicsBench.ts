/**
 * Cinematic replay bench (cinematics plan, lot 5): pure corpus building and measures for
 * `scripts/eval-judge/cinematicsReplay.ts`. Reads nothing, writes nothing, changes no selection.
 * Ratings follow the board's rules (`showingRatings`, `feedbackItems`): one score per session × video.
 */
import { feedbackItems, isBoardDecision, showingRatings, type FeedbackRecord } from "@/services/cinematicFeedbackBoard";

export const EXPECTED_MIN_SCORE = 4;
export const AVOID_MAX_SCORE = 1;

/** How a missed moment can be judged: a named video exists, any relevant one, or it has to be produced. */
export type MissedKind = "named" | "any" | "to_produce";

/** A human (or agent) reading of one missed comment, kept in the versioned corpus. */
export interface MissedAnnotation {
  missed: MissedKind;
  expectedVideoIds?: string[];
  why: string;
  labelledBy: string;
}

export interface BenchCase {
  id: string;
  sessionId: string;
  turn: number;
  character: "max" | "emma";
  /** Videos rated 4-5 on this turn. */
  expected: string[];
  /** Videos rated 0-1 on this turn. */
  avoid: string[];
  missed: (MissedAnnotation & { feedbackId: string }) | null;
  /** Excerpts already stored with the feedback; absent on turns without feedback (read at run time). */
  userExcerpt?: string;
  replyExcerpt?: string;
}

export interface BenchPlay { turn: number; videoId: string }

export interface BenchCorpus {
  version: 1;
  builtAt: string;
  feedback: { rows: number; ratings: number; comments: number; missed: number; validated: number };
  /** Cinematics already reserved in each session, to rebuild the guards turn by turn. */
  sessions: Array<{ id: string; environment: string; character: "max" | "emma"; plays: BenchPlay[] }>;
  cases: BenchCase[];
}

export interface BenchSessionInput {
  id: string;
  environment: string;
  character: "max" | "emma";
  turns: number;
  plays: BenchPlay[];
}

export const caseId = (sessionId: string, turn: number): string => `${sessionId.slice(0, 8)}:${turn}`;

/**
 * Pure: every turn of the sessions that received feedback, labelled where the tester said something.
 * A missed row without annotation counts as « any ».
 */
export function buildCinematicsCorpus(input: {
  rows: readonly FeedbackRecord[];
  sessions: readonly BenchSessionInput[];
  annotations?: Readonly<Record<string, MissedAnnotation>>;
  builtAt: string;
}): BenchCorpus {
  const ratings = [...showingRatings(input.rows).values()];
  const items = feedbackItems(input.rows);
  const sessionIds = new Set(input.sessions.map((session) => session.id));
  const turnOfRating = (sessionId: string, videoId: string) => [...input.rows].reverse()
    .find((row) => row.kind === "rating" && row.session_id === sessionId && row.video_id === videoId && row.turn_index != null)?.turn_index
    ?? null;
  const cases: BenchCase[] = [];
  for (const session of input.sessions) {
    const byTurn = new Map<number, BenchCase>();
    const ensure = (turn: number) => {
      let found = byTurn.get(turn);
      if (!found) {
        found = { id: caseId(session.id, turn), sessionId: session.id, turn, character: session.character, expected: [], avoid: [], missed: null };
        byTurn.set(turn, found);
      }
      return found;
    };
    const excerpts = (target: BenchCase, row: FeedbackRecord | undefined) => {
      if (row?.user_excerpt) target.userExcerpt = row.user_excerpt;
      if (row?.reply_excerpt) target.replyExcerpt = row.reply_excerpt;
    };
    for (let turn = 1; turn <= session.turns; turn += 1) ensure(turn);
    for (const rating of ratings.filter((entry) => entry.sessionId === session.id)) {
      const turn = turnOfRating(session.id, rating.videoId);
      if (turn == null) continue;
      const expected = rating.score >= EXPECTED_MIN_SCORE;
      if (!expected && rating.score > AVOID_MAX_SCORE) continue;
      const target = ensure(turn);
      (expected ? target.expected : target.avoid).push(rating.videoId);
      excerpts(target, input.rows.find((row) => row.kind === "rating" && row.session_id === session.id && row.video_id === rating.videoId));
    }
    for (const item of items.filter((entry) => entry.original.kind === "missed" && entry.original.session_id === session.id)) {
      const turn = item.original.turn_index;
      if (turn == null) continue;
      const target = ensure(turn);
      const annotation = input.annotations?.[item.original.id]
        ?? { missed: "any" as const, why: "aucune lecture ajoutée : n'importe quelle vidéo pertinente", labelledBy: "default" };
      target.missed = { ...annotation, feedbackId: item.original.id };
      excerpts(target, item.original);
    }
    cases.push(...[...byTurn.values()].sort((a, b) => a.turn - b.turn));
  }
  const inScope = input.rows.filter((row) => sessionIds.has(row.session_id) && !isBoardDecision(row));
  return {
    version: 1,
    builtAt: input.builtAt,
    feedback: {
      rows: inScope.length,
      ratings: inScope.filter((row) => row.kind === "rating").length,
      comments: inScope.filter((row) => row.kind === "comment").length,
      missed: inScope.filter((row) => row.kind === "missed").length,
      validated: items.filter((item) => item.version).length,
    },
    sessions: input.sessions.map(({ id, environment, character, plays }) => ({ id, environment, character, plays })),
    cases,
  };
}

// ── Conversation log ───────────────────────────────────────────────────────

export interface LogEntry {
  role: string;
  content: string;
  delivery?: { generated?: string | null } | null;
  /** Light trace of the turn: the souvenirs sent to the character (`prompt.souvenirRefs`, souvenirs lot 1). */
  pipeline?: { prompt?: { souvenirRefs?: string[] | null } | null } | null;
}

export interface BenchExchange {
  userText: string;
  /** The whole generated reply, as the selector received it in the call. */
  replyText: string;
  /** Log lines up to and including this exchange. */
  history: Array<{ role: string; content: string }>;
  /** Souvenirs sent to the character for this reply, as the call logged them (empty on older sessions). */
  souvenirRefs: string[];
}

const flat = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();
const excerptHead = (text: string) => flat(text).replace(/…$/, "").slice(0, 60);

/** Pure: the n-th player line and the reply that follows; the stored excerpt wins when the count does not match. */
export function locateExchange(log: readonly LogEntry[], turn: number, replyExcerpt?: string): BenchExchange | null {
  const exchanges: BenchExchange[] = [];
  log.forEach((entry, index) => {
    if (entry.role !== "user") return;
    const replies: LogEntry[] = [];
    for (let next = index + 1; next < log.length && log[next].role !== "user"; next += 1) replies.push(log[next]);
    const replyText = replies.map((reply) => reply.delivery?.generated || reply.content || "").join(" ").trim();
    const souvenirRefs = [...new Set(replies.flatMap((reply) => reply.pipeline?.prompt?.souvenirRefs ?? []))];
    exchanges.push({ userText: entry.content ?? "", replyText, history: log.slice(0, index + 1 + replies.length).map(({ role, content }) => ({ role, content })), souvenirRefs });
  });
  const byTurn = exchanges[turn - 1] ?? null;
  if (!replyExcerpt) return byTurn?.replyText ? byTurn : null;
  const head = excerptHead(replyExcerpt);
  const matches = (exchange: BenchExchange | null) => Boolean(exchange && flat(exchange.replyText).startsWith(head));
  return matches(byTurn) ? byTurn : exchanges.find(matches) ?? null;
}

// ── Measures ───────────────────────────────────────────────────────────────

export type BenchLayer = "pipeline" | "selector";

export interface BenchRow {
  caseId: string;
  layer: BenchLayer;
  run: number;
  /** « selected », a selector refusal, or the guard that stopped the turn before any call. */
  status: string;
  picked: string | null;
  latencyMs: number | null;
  /** Why the selector refused, when it did. */
  detail?: string;
  /** Set when the choice is an ambiance link (lot 7) or, with the lot 3 switch, a souvenir or an illustration. */
  link?: "ambiance" | "souvenir" | "illustration";
}

const ratio = (hits: number, total: number) => ({ hits, total, rate: total ? hits / total : null });

export function percentile(values: readonly number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
}

export function variety(picks: readonly string[]) {
  const counts = new Map<string, number>();
  for (const id of picks) counts.set(id, (counts.get(id) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  return { picks: picks.length, distinct: counts.size, top3: top, top3Share: picks.length ? top.reduce((sum, [, n]) => sum + n, 0) / picks.length : null };
}

/** Pure: measures of one layer, over every run. */
/**
 * `coverable`: per case, the cinematics of the character that carry a souvenir sent on that turn (cinematics-souvenirs
 * lot 3). A covered turn shows one of them.
 */
export function cinematicsMeasures(corpus: BenchCorpus, rows: readonly BenchRow[], layer: BenchLayer,
  coverable: ReadonlyMap<string, readonly string[]> = new Map()) {
  const cases = new Map(corpus.cases.map((item) => [item.id, item]));
  const own = rows.filter((row) => row.layer === layer);
  const where = (keep: (item: BenchCase) => boolean) => own.filter((row) => { const item = cases.get(row.caseId); return item ? keep(item) : false; });
  const picksExpected = (row: BenchRow, ids: readonly string[]) => row.picked != null && ids.includes(row.picked);
  const expected = where((item) => item.expected.length > 0);
  const avoid = where((item) => item.avoid.length > 0);
  const named = where((item) => item.missed?.missed === "named");
  const any = where((item) => item.missed?.missed === "any");
  const toProduce = where((item) => item.missed?.missed === "to_produce");
  const withSouvenir = own.filter((row) => (coverable.get(row.caseId) ?? []).length > 0);
  const latencies = own.flatMap((row) => row.latencyMs == null ? [] : [row.latencyMs]);
  const byStatus: Record<string, number> = {};
  for (const row of own) byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
  return {
    turns: own.length,
    byStatus,
    shown: ratio(own.filter((row) => row.picked).length, own.length),
    ambiance: own.filter((row) => row.link === "ambiance").length,
    souvenirLinks: own.filter((row) => row.link === "souvenir").length,
    souvenirCovered: ratio(withSouvenir.filter((row) => picksExpected(row, coverable.get(row.caseId)!)).length, withSouvenir.length),
    accuracy: ratio(expected.filter((row) => picksExpected(row, cases.get(row.caseId)!.expected)).length, expected.length),
    falsePositive: ratio(avoid.filter((row) => picksExpected(row, cases.get(row.caseId)!.avoid)).length, avoid.length),
    missedNamedExact: ratio(named.filter((row) => picksExpected(row, cases.get(row.caseId)!.missed!.expectedVideoIds ?? [])).length, named.length),
    missedNamedAny: ratio(named.filter((row) => row.picked).length, named.length),
    missedAny: ratio(any.filter((row) => row.picked).length, any.length),
    toProduceFilled: ratio(toProduce.filter((row) => row.picked).length, toProduce.length),
    variety: variety(own.flatMap((row) => row.picked ? [row.picked] : [])),
    latencyMs: { p50: percentile(latencies, 0.5), p90: percentile(latencies, 0.9), max: latencies.length ? Math.max(...latencies) : null },
  };
}

export type CinematicsMeasures = ReturnType<typeof cinematicsMeasures>;

/** Where an expected video stops, in the order the call applies its filters. */
export function targetStage(input: {
  forCharacter: boolean;
  alreadyPlayed: boolean;
  guardReason: string | null;
  inPrompt: boolean;
}): "not_for_character" | "already_played" | "guard" | "outside_prompt" | "selector" {
  if (!input.forCharacter) return "not_for_character";
  if (input.alreadyPlayed) return "already_played";
  if (input.guardReason) return "guard";
  if (!input.inPrompt) return "outside_prompt";
  return "selector";
}

export function estimateBenchCostUsd(promptChars: readonly number[], runs: number, price: { input: number; output: number }, outputTokens: number): number {
  const inputTokens = promptChars.reduce((sum, chars) => sum + Math.ceil(chars / 4), 0);
  return runs * (inputTokens * price.input + promptChars.length * outputTokens * price.output) / 1e6;
}
