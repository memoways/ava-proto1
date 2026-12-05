/**
 * Compares two candidate pools of the souvenir search (memories lot 5): same
 * question, same reranker, only `retrieve_k` differs. Pure, used by
 * `npm run eval:replay:pool`.
 */
import { souvenirHeadingRefs } from "./memoryReferences";

export interface PoolMatch {
  id: string;
  content: string;
  similarity: number;
  /** Rank in the vector pool, before reranking (1 = closest). */
  retrieval_rank?: number;
}

export interface PoolRun {
  matches: PoolMatch[];
  pool: PoolMatch[];
  serverMs: number | null;
  rerankMs: number | null;
  rerankUsed: boolean;
}

export interface PoolEntry {
  ref: string;
  title: string;
  score: number;
  vectorRank: number | null;
}

export interface PoolQuestionDiff {
  added: PoolEntry[];
  dropped: PoolEntry[];
  firstChanged: boolean;
}

/** Reference and title of a souvenir unit, from its « ### SOUVENIR » heading. */
export function souvenirLabel(content: string): { ref: string; title: string } {
  const heading = content.split("\n").map((line) => line.trim()).find((line) => /^###[ \t]+SOUVENIR\b/i.test(line));
  return {
    ref: souvenirHeadingRefs(content)[0] ?? "(sans référence)",
    title: heading?.split("—").slice(1).join("—").trim() || content.replace(/\s+/g, " ").trim().slice(0, 60),
  };
}

function entry(match: PoolMatch): PoolEntry {
  return { ...souvenirLabel(match.content), score: Math.round(match.similarity * 100) / 100, vectorRank: match.retrieval_rank ?? null };
}

export function diffPools(base: PoolRun, wide: PoolRun): PoolQuestionDiff {
  const baseIds = new Set(base.matches.map((match) => match.id));
  const wideIds = new Set(wide.matches.map((match) => match.id));
  return {
    added: wide.matches.filter((match) => !baseIds.has(match.id)).map(entry),
    dropped: base.matches.filter((match) => !wideIds.has(match.id)).map(entry),
    firstChanged: base.matches[0]?.id !== wide.matches[0]?.id,
  };
}

/** Nearest-rank percentile; null without any value. */
export function percentile(values: ReadonlyArray<number | null>, share: number): number | null {
  const sorted = values.filter((value): value is number => value !== null).sort((a, b) => a - b);
  return sorted.length ? Math.round(sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)]) : null;
}

/**
 * Estimated rerank tokens: the provider bills the query once per document plus
 * every document. About 3.5 characters per token in French; an estimate only.
 */
export function estimateRerankTokens(queryChars: number, pool: readonly PoolMatch[]): number {
  return Math.round(pool.reduce((total, match) => total + queryChars + match.content.length, 0) / 3.5);
}

/** Variants of the search text measured by `eval:replay:query` (memories lot 7). */
export const QUERY_VARIANTS = ["actuel", "question", "joueur"] as const;
export type QueryVariant = (typeof QUERY_VARIANTS)[number];

/**
 * « Recent context » sent with the question: as in live (the last two messages),
 * none (question alone), or only the player's previous sentence (question favoured).
 */
export function queryContext(variant: QueryVariant, recent: readonly { role: string; content: string }[]): string {
  if (variant === "question") return "";
  if (variant === "actuel") return recent.slice(-2).map((message) => message.content).join(" ");
  return [...recent].reverse().find((message) => message.role === "user")?.content ?? "";
}

/** Rank (1 = first) of the best expected souvenir among the results; null when absent. */
export function expectedRank(matches: readonly PoolMatch[], expected: readonly string[]): number | null {
  const index = matches.findIndex((match) => souvenirHeadingRefs(match.content).some((ref) => expected.includes(ref)));
  return index < 0 ? null : index + 1;
}
