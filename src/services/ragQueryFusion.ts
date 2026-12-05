/**
 * Fused souvenir search (memories lot 7): the question alone and the question with its recent context are
 * searched in parallel, and the two lists are alternated, question first. Off by default (`RAG_QUERY_FUSION`).
 */
import { queryRAGDetailed, type RAGQueryDetailed, type RAGQueryOptions } from "@/services/ragService";

/** Each search gives up slightly before the turn deadline, so that a slow one does not lose the other. */
const SEARCH_MARGIN_MS = 100;

/** Alternates two ranked lists, `first` leading, without repeating an id. */
export function interleaveMatches<T extends { id: string }>(first: readonly T[], second: readonly T[], limit: number): T[] {
  const out: T[] = [];
  const seen = new Set<string>();
  for (let index = 0; out.length < limit && index < Math.max(first.length, second.length); index += 1) {
    for (const match of [first[index], second[index]]) {
      if (!match || out.length >= limit || seen.has(match.id)) continue;
      seen.add(match.id);
      out.push(match);
    }
  }
  return out;
}

export interface RagFusionTrace {
  questionMatchIds: string[];
  contextMatchIds: string[];
  questionError: string | null;
  contextError: string | null;
  questionServerMs: number | null;
}

export type FusedRAGQueryDetailed = RAGQueryDetailed & { fusion?: RagFusionTrace };

export interface SouvenirSearch {
  question: string;
  recentContext: string;
  matchCount: number;
  matchThreshold: number | undefined;
  options: Omit<RAGQueryOptions, "recentContext" | "matchCount" | "matchThreshold">;
  /** The setting; the second search only happens when there is a recent context to differ from. */
  fusion: boolean;
}

/**
 * One search, or the two fused. A follow-up of an account must be passed with `fusion: false`: the question
 * alone (« et puis après ») names no subject. When one of the two searches fails, the other serves alone.
 */
export async function searchSouvenirs(search: SouvenirSearch): Promise<FusedRAGQueryDetailed> {
  const run = (recentContext: string, options: SouvenirSearch["options"]) =>
    queryRAGDetailed(search.question, recentContext, search.matchCount, search.matchThreshold, options);
  if (!search.fusion || !search.recentContext.trim()) return run(search.recentContext, search.options);

  const options = search.options.timeoutMs
    ? { ...search.options, timeoutMs: Math.max(1, search.options.timeoutMs - SEARCH_MARGIN_MS) }
    : search.options;
  const [context, question] = await Promise.all([run(search.recentContext, options), run("", options)]);
  // The context search stays the reference of the trace unless it is the one that failed.
  const base = context.error && !question.error ? question : context;
  return {
    ...base,
    matches: interleaveMatches(question.error ? [] : question.matches, context.error ? [] : context.matches, search.matchCount),
    latencyMs: Math.max(context.latencyMs, question.latencyMs),
    error: context.error && question.error ? context.error : undefined,
    fusion: {
      questionMatchIds: question.matches.map((match) => match.id),
      contextMatchIds: context.matches.map((match) => match.id),
      questionError: question.error ?? null,
      contextError: context.error ?? null,
      questionServerMs: question.serverLatencyMs ?? null,
    },
  };
}
