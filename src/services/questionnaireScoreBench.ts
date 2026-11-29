/**
 * Questionnaire v2 lot 2 — bench of the inferred score (pure helpers).
 *
 * Corpus: real `conversational-v1` answers whose score was given by the
 * participant (ground truth). Each candidate model reads the answer (and the
 * follow-up exchange) and returns `{score, confidence}`; the metrics say how
 * often the proposal would be shown and how often it matches the
 * participant's own score.
 */
import type { ConversationalDimensionKey, ConversationalScore } from "@/types";
import { normalizeScore } from "./conversationalQuestionnaire";
import { proposableScore, type ScoreInference } from "./conversationalQuestionnaireFlow";

export interface BenchItem {
  id: string;
  dimension: ConversationalDimensionKey;
  question: string;
  text: string;
  /** Score the participant gave (1–5). */
  truth: 1 | 2 | 3 | 4 | 5;
}

export interface BenchRecord {
  candidate: string;
  itemId: string;
  truth: number;
  result: ScoreInference | null;
  latencyMs: number;
  costUsd: number | null;
  error?: string;
}

export interface BenchCandidate {
  id: string;
  model: string;
  /** Rough USD per million tokens (input, output), only for the dry-run estimate. */
  price: [number, number];
}

export const SCORE_BENCH_CANDIDATES: readonly BenchCandidate[] = [
  { id: "gemini-flash-lite", model: "google/gemini-2.5-flash-lite", price: [0.1, 0.4] },
  { id: "gemini-flash", model: "google/gemini-2.5-flash", price: [0.3, 2.5] },
  { id: "gpt-4.1-mini", model: "openai/gpt-4.1-mini", price: [0.4, 1.6] },
  { id: "gpt-5.6-luna", model: "openai/gpt-5.6-luna", price: [0.5, 4] },
  { id: "mistral-small", model: "mistralai/mistral-small-2603", price: [0.1, 0.3] },
];

/** v1 dimension → closest v2 step (for the step label given to the model). */
const V1_TO_V2: Record<string, ConversationalDimensionKey> = {
  fluidity: "interface",
  character_credibility: "characters",
  emotional_engagement: "immersion",
  immersion: "immersion",
  interest: "wrap_up",
};

type V1Dimension = { question?: string; answer?: string; follow_up?: { question?: string; answer?: string } | null; score?: unknown };

/** Keeps only answers scored by the participant, with some text. */
export function corpusFromV1(rows: ReadonlyArray<{ id: string; questionnaire_responses: unknown }>): BenchItem[] {
  const items: BenchItem[] = [];
  for (const row of rows) {
    const q = row.questionnaire_responses as { version?: string; dimensions?: Record<string, V1Dimension> } | null;
    if (q?.version !== "conversational-v1" || !q.dimensions) continue;
    for (const [key, d] of Object.entries(q.dimensions)) {
      const truth = normalizeScore(typeof d.score === "string" ? Number(d.score) : d.score);
      const dimension = V1_TO_V2[key];
      const answer = d.answer?.trim() ?? "";
      if (truth === null || !dimension || !answer) continue;
      const parts = [answer];
      if (d.follow_up?.answer?.trim()) parts.push(`Relance — ${d.follow_up.question ?? ""}\n${d.follow_up.answer.trim()}`);
      items.push({ id: `${row.id.slice(0, 8)}:${key}`, dimension, question: d.question ?? "", text: parts.join("\n\n"), truth });
    }
  }
  return items;
}

export function estimateCostUsd(items: readonly BenchItem[], candidates: readonly BenchCandidate[], promptChars: number, repeats = 1): number {
  const inputTokens = items.reduce((sum, item) => sum + (promptChars + item.text.length + item.question.length + 200) / 3.5, 0);
  const outputTokens = items.length * 25;
  return candidates.reduce((sum, c) => sum + repeats * (inputTokens * c.price[0] + outputTokens * c.price[1]) / 1e6, 0);
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export interface CandidateSummary {
  candidate: string;
  calls: number;
  /** Malformed output or call error. */
  failures: number;
  /** Proposal shown (valid score, confidence ≥ threshold). */
  proposed: number;
  /** Among proposals: equal to the participant's score, or within one point. */
  exact: number;
  withinOne: number;
  /** Mean absolute error over every valid score (proposed or not). */
  mae: number | null;
  medianLatencyMs: number | null;
  costUsd: number;
}

export function summarize(records: readonly BenchRecord[]): CandidateSummary[] {
  const byCandidate = new Map<string, BenchRecord[]>();
  for (const record of records) byCandidate.set(record.candidate, [...(byCandidate.get(record.candidate) ?? []), record]);
  return [...byCandidate.entries()].map(([candidate, list]) => {
    let failures = 0, proposed = 0, exact = 0, withinOne = 0, errorSum = 0, scored = 0, costUsd = 0;
    for (const record of list) {
      costUsd += record.costUsd ?? 0;
      if (!record.result) { failures += 1; continue; }
      const score: ConversationalScore = normalizeScore(record.result.score);
      if (score !== null) { scored += 1; errorSum += Math.abs(score - record.truth); }
      const shown = proposableScore(record.result);
      if (shown === null) continue;
      proposed += 1;
      if (shown === record.truth) exact += 1;
      if (Math.abs(shown - record.truth) <= 1) withinOne += 1;
    }
    return {
      candidate,
      calls: list.length,
      failures,
      proposed,
      exact,
      withinOne,
      mae: scored ? Math.round((errorSum / scored) * 100) / 100 : null,
      medianLatencyMs: median(list.map((r) => r.latencyMs)),
      costUsd: Math.round(costUsd * 10000) / 10000,
    };
  });
}

export function summaryMarkdown(summaries: readonly CandidateSummary[], items: number): string {
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)} %` : "—");
  const lines = [
    `| Modèle | Appels | Échecs | Note proposée | Exacte (sur proposées) | ±1 (sur proposées) | Écart moyen | Latence médiane | Coût |`,
    `| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`,
  ];
  for (const s of summaries) {
    lines.push(`| ${s.candidate} | ${s.calls} | ${s.failures} | ${s.proposed}/${s.calls} (${pct(s.proposed, s.calls)}) | ${s.exact} (${pct(s.exact, s.proposed)}) | ${s.withinOne} (${pct(s.withinOne, s.proposed)}) | ${s.mae ?? "—"} | ${s.medianLatencyMs ?? "—"} ms | ${s.costUsd.toFixed(4)} $ |`);
  }
  return [`Corpus : ${items} réponses notées par les participants eux-mêmes.`, "", ...lines].join("\n");
}
