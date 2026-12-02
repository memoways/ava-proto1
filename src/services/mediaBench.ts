/**
 * Replacement-model bench, lot 4 — video description / transcription and RAG
 * corpus synthesis (pure helpers; the scripts live in `scripts/eval-judge/`).
 *
 * Measure only: nothing here writes to Notion or to the database. The
 * questions it answers are the ones lot 3 left open: does a candidate
 * answer at all (empty text because reasoning ate `max_tokens`), how long
 * does it take, what does it cost, and does the text read well enough.
 */

export type MediaTask = "describe" | "transcribe";

export interface MediaCandidate {
  id: string;
  model: string;
  /** Public OpenRouter price, USD per million tokens (input, output), checked 2 December 2026. */
  price: [number, number];
  /** Extra request fields, to keep thinking from eating `max_tokens`. */
  options: Record<string, unknown>;
}

export const MEDIA_BENCH_CANDIDATES: readonly MediaCandidate[] = [
  // Production default, measured as shipped: `describe-video` and `transcribe-video` send no reasoning field.
  { id: "flash-lite-2.5", model: "google/gemini-2.5-flash-lite", price: [0.1, 0.4], options: {} },
  // Replacement candidate. Its reasoning is mandatory (400 "cannot be disabled", measured 2 December 2026): sent as shipped, tokens spent on thinking are billed.
  { id: "flash-lite-3.5", model: "google/gemini-3.5-flash-lite", price: [0.3, 2.5], options: {} },
];

/** Gemini bills about 258 tokens per second of video and 32 per second of audio. */
export function estimateMediaCostUsd(
  videos: ReadonlyArray<{ seconds: number }>,
  candidates: readonly MediaCandidate[],
  tasks: readonly MediaTask[],
  repeats = 1,
): number {
  let total = 0;
  for (const candidate of candidates) {
    for (const video of videos) {
      for (const task of tasks) {
        const inputTokens = task === "describe" ? video.seconds * 258 + 200 : video.seconds * 32 + 250;
        const outputTokens = task === "describe" ? 120 : 200;
        // Thinking candidates may spend up to the 1 200-token ceiling of the describe request.
        const thinking = candidate.id === "flash-lite-3.5" ? 1000 : 0;
        total += repeats * (inputTokens * candidate.price[0] + (outputTokens + thinking) * candidate.price[1]) / 1e6;
      }
    }
  }
  return total;
}

export interface MediaRecord {
  candidate: string;
  task: MediaTask;
  videoId: string;
  text: string;
  /** `finish_reason` of the first choice. */
  finishReason: string | null;
  /** Reasoning tokens the provider billed, when reported. */
  reasoningTokens: number | null;
  latencyMs: number;
  costUsd: number | null;
  error?: string;
}

/** Why a record carries no usable text. */
export type MediaOutcome = "ok" | "no_speech" | "empty_truncated" | "empty" | "error";

export const NO_SPEECH = "[AUCUNE PAROLE]";

export function classifyMedia(record: MediaRecord): MediaOutcome {
  if (record.error) return "error";
  const text = record.text.trim();
  if (text === NO_SPEECH) return "no_speech";
  if (text) return "ok";
  // `length` with reasoning tokens spent: thinking consumed the whole `max_tokens`.
  return record.finishReason === "length" || (record.reasoningTokens ?? 0) > 0 ? "empty_truncated" : "empty";
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export interface MediaSummary {
  candidate: string;
  task: MediaTask;
  calls: number;
  ok: number;
  noSpeech: number;
  /** Empty because reasoning used up `max_tokens`. */
  emptyTruncated: number;
  empty: number;
  errors: number;
  medianChars: number | null;
  medianLatencyMs: number | null;
  costUsd: number;
}

export function summarizeMedia(records: readonly MediaRecord[]): MediaSummary[] {
  const groups = new Map<string, MediaRecord[]>();
  for (const record of records) {
    const key = `${record.candidate}\u0000${record.task}`;
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  return [...groups.values()].map((list) => {
    const outcomes = list.map(classifyMedia);
    const count = (o: MediaOutcome) => outcomes.filter((x) => x === o).length;
    return {
      candidate: list[0].candidate,
      task: list[0].task,
      calls: list.length,
      ok: count("ok"),
      noSpeech: count("no_speech"),
      emptyTruncated: count("empty_truncated"),
      empty: count("empty"),
      errors: count("error"),
      medianChars: median(list.filter((_, i) => outcomes[i] === "ok").map((r) => r.text.trim().length)),
      medianLatencyMs: median(list.map((r) => r.latencyMs)),
      costUsd: Math.round(list.reduce((sum, r) => sum + (r.costUsd ?? 0), 0) * 1e5) / 1e5,
    };
  });
}

export function mediaSummaryMarkdown(summaries: readonly MediaSummary[]): string {
  const lines = [
    "| Modèle | Tâche | Appels | Texte | Pas de parole | Vide (réflexion) | Vide (autre) | Erreurs | Longueur méd. | Latence méd. | Coût |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const s of summaries) {
    lines.push(
      `| ${s.candidate} | ${s.task} | ${s.calls} | ${s.ok} | ${s.noSpeech} | ${s.emptyTruncated} | ${s.empty} | ${s.errors} | `
      + `${s.medianChars ?? "—"} | ${s.medianLatencyMs === null ? "—" : `${(s.medianLatencyMs / 1000).toFixed(1)} s`} | ${s.costUsd.toFixed(4)} $ |`,
    );
  }
  return lines.join("\n");
}

// ---- RAG corpus synthesis ----

export interface CorpusCandidate {
  id: string;
  model: string;
  price: [number, number];
  /** Request fields; the production default uses `modelRequestOptions`. */
  options: Record<string, unknown>;
}

export const CORPUS_BENCH_CANDIDATES: readonly CorpusCandidate[] = [
  { id: "gpt-5.6-luna", model: "openai/gpt-5.6-luna", price: [0.2, 1.2], options: { reasoning: { effort: "none", exclude: true } } },
  { id: "flash-lite-3.5", model: "google/gemini-3.5-flash-lite", price: [0.3, 2.5], options: { temperature: 0.05, reasoning: { effort: "low", exclude: true } } },
];

export interface CorpusRecord {
  candidate: string;
  /** Questions sent in the batch, decisions returned for known source ids, and kept ones. */
  sent: number;
  decided: number;
  kept: number;
  /** Attempts needed (the function retries once on invalid JSON). */
  attempts: number;
  latencyMs: number;
  costUsd: number | null;
  error?: string;
}

export interface CorpusSummary {
  candidate: string;
  batches: number;
  failures: number;
  /** Share of sent questions that got a decision. */
  coverage: number | null;
  /** Share of decided questions kept. */
  keepRate: number | null;
  retries: number;
  medianLatencyMs: number | null;
  costUsd: number;
}

export function summarizeCorpus(records: readonly CorpusRecord[]): CorpusSummary[] {
  const groups = new Map<string, CorpusRecord[]>();
  for (const record of records) groups.set(record.candidate, [...(groups.get(record.candidate) ?? []), record]);
  return [...groups.values()].map((list) => {
    const good = list.filter((r) => !r.error);
    const sent = good.reduce((s, r) => s + r.sent, 0);
    const decided = good.reduce((s, r) => s + r.decided, 0);
    const kept = good.reduce((s, r) => s + r.kept, 0);
    return {
      candidate: list[0].candidate,
      batches: list.length,
      failures: list.length - good.length,
      coverage: sent ? Math.round((decided / sent) * 1000) / 10 : null,
      keepRate: decided ? Math.round((kept / decided) * 1000) / 10 : null,
      retries: good.reduce((s, r) => s + Math.max(0, r.attempts - 1), 0),
      medianLatencyMs: median(list.map((r) => r.latencyMs)),
      costUsd: Math.round(list.reduce((s, r) => s + (r.costUsd ?? 0), 0) * 1e5) / 1e5,
    };
  });
}

export function corpusSummaryMarkdown(summaries: readonly CorpusSummary[]): string {
  const lines = [
    "| Modèle | Lots | Échecs | Couverture | Gardées | Relances JSON | Latence méd. | Coût |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const s of summaries) {
    lines.push(
      `| ${s.candidate} | ${s.batches} | ${s.failures} | ${s.coverage ?? "—"} % | ${s.keepRate ?? "—"} % | ${s.retries} | `
      + `${s.medianLatencyMs === null ? "—" : `${(s.medianLatencyMs / 1000).toFixed(1)} s`} | ${s.costUsd.toFixed(4)} $ |`,
    );
  }
  return lines.join("\n");
}

/** Rough cost of the analysis stage: the 60-question batches of the function, one repeat. */
export function estimateCorpusCostUsd(questionCount: number, promptChars: number, candidates: readonly CorpusCandidate[]): number {
  const batches = Math.ceil(questionCount / 60);
  const inputTokens = batches * (promptChars / 3.5) + questionCount * 40;
  const outputTokens = questionCount * 60;
  return candidates.reduce((sum, c) => sum + (inputTokens * c.price[0] + outputTokens * c.price[1]) / 1e6, 0);
}
