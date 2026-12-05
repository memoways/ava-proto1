import { debugLogger } from "./debugLogger";
import { supabase } from "@/integrations/supabase/client";
import type { MaxTurnKnowledgeContext } from "@/types";
import { authenticatedFunctionFetch } from "./gameAuth";
import { createTimeoutSignal } from "./asyncUtils";
import { recordVoiceError } from "./voiceTelemetry";
import type { CharacterExecutionContext } from "@/services/characterIdentityGuard";
import { getActiveEnvironment } from "@/services/environmentContext";

import { getCachedSession } from "@/services/gameAuth";
import { MAX_MAX_RAG_CONTEXT_CHARS, MAX_MAX_RAG_ITEM_CHARS, MAX_MAX_RAG_ITEMS } from "@/services/ragBudget";

export { MAX_MAX_RAG_CONTEXT_CHARS, MAX_MAX_RAG_ITEM_CHARS, MAX_MAX_RAG_ITEMS };

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const RAG_SERVER_DEFAULT_RETRIEVE_K = 15;

export interface RAGMatch {
  id: string;
  source_table: string;
  source_id: string;
  content: string;
  similarity: number;
  /** Cosine similarity from the vector retrieval (kept for traceability when rerank reorders). */
  retrieval_similarity?: number;
  /** Score returned by Voyage rerank-2.5 if reranking was applied. */
  rerank_score?: number;
  /** 1-based position returned by pgvector before reranking. */
  retrieval_rank?: number;
  /** Owning character (null for shared sources like storyworld). */
  character_id?: string | null;
}

export interface RAGQueryOptions {
  recentContext?: string;
  matchCount?: number;
  matchThreshold?: number;
  /** Required owner of every retrieved chunk. */
  characterId: string;
  characterContext?: CharacterExecutionContext;
  /** Disable rerank explicitly. */
  rerank?: boolean;
  /** Override retrieve_k (top fetched before rerank). */
  retrieveK?: number;
  /** Voyage reranker override used by the isolated RAG laboratory. */
  rerankModel?: "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite";
  /** Whether Voyage may truncate over-long reranker inputs. */
  rerankTruncation?: boolean;
  /** Return the full pre-rerank pool. Reserved for diagnostics to keep live payloads small. */
  includeRetrievalMatches?: boolean;
  /** Pre-rewritten search query — when provided, used as-is instead of userMessage+context. */
  rewrittenQuery?: string;
  /** Cancels an obsolete conversation turn. */
  signal?: AbortSignal;
  /** Hard client deadline; callers should fall back to an empty RAG result. */
  timeoutMs?: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireCharacterId(characterId: string | null | undefined): string {
  if (!characterId || !UUID.test(characterId)) {
    throw new Error("RAG characterId is required and must be a UUID");
  }
  return characterId;
}

function keepOwnedCharacterMatches(matches: RAGMatch[], characterId: string): RAGMatch[] {
  return matches.filter((match) =>
    match.character_id === characterId
    && match.source_table === "characters"
    && match.source_id === characterId
  );
}

async function callQueryRag(
  payload: Record<string, unknown>,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<{
  _ava_observability?: import("./voiceTurnTelemetryV2").ServerObservation;
  matches: RAGMatch[];
  retrieval_matches?: RAGMatch[];
  query?: string;
  search_input?: string;
  embedding_provider?: string;
  embedding_profile?: string;
  document_embedding_model?: string;
  query_embedding_model?: string;
  embedding_dimension?: number;
  embedding_dtype?: string;
  rerank_used?: boolean;
  rerank_model?: string;
  rerank_query?: string;
  rerank_error?: string;
  latency_ms?: number;
  error?: string;
  status?: number;
}> {
  const timeout = createTimeoutSignal(options?.timeoutMs ?? 5000, options?.signal);
  const response = await authenticatedFunctionFetch(`${SUPABASE_URL}/functions/v1/query-rag`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: timeout.signal,
  }).finally(timeout.cancel);
  if (!response.ok) {
    const err = await response.text();
    let observation: import("./voiceTurnTelemetryV2").ServerObservation | undefined;
    try { observation = JSON.parse(err)?._ava_observability; } catch { /* Non-JSON error body. */ }
    return { matches: [], error: `HTTP ${response.status}: ${err.slice(0, 300)}`, status: response.status, _ava_observability: observation };
  }
  const data = await response.json();
  return {
    _ava_observability: data._ava_observability,
    matches: data.matches || [],
    retrieval_matches: data.retrieval_matches || [],
    query: data.query,
    search_input: data.search_input,
    embedding_provider: data.embedding_provider,
    embedding_profile: data.embedding_profile,
    document_embedding_model: data.document_embedding_model,
    query_embedding_model: data.query_embedding_model,
    embedding_dimension: data.embedding_dimension,
    embedding_dtype: data.embedding_dtype,
    rerank_used: data.rerank_used,
    rerank_model: data.rerank_model,
    rerank_query: data.rerank_query,
    rerank_error: data.rerank_error,
    latency_ms: data.latency_ms,
  };
}

/**
 * Query RAG to find relevant narrative context for a conversation turn.
 * Combines user message + recent conversation for better semantic matching.
 */
export async function queryRAG(
  userMessage: string,
  recentContext: string | undefined,
  matchCount: number,
  matchThreshold: number | undefined,
  options: Omit<RAGQueryOptions, "recentContext" | "matchCount" | "matchThreshold">,
): Promise<RAGMatch[]> {
  const characterId = requireCharacterId(options.characterId);
  const startTime = Date.now();
  const debugId = debugLogger.logFetch("rag", `RAG query (top ${matchCount}${options.characterId ? `, char=${options.characterId.slice(0, 8)}` : ""})`, `${SUPABASE_URL}/functions/v1/query-rag`, { user_message: userMessage.slice(0, 200) });

  try {
    const res = await callQueryRag({
      query: options.rewrittenQuery || undefined,
      user_message: userMessage,
      recent_context: recentContext,
      match_count: matchCount,
      match_threshold: matchThreshold,
      character_id: characterId,
      character_context: options.characterContext,
      rerank: options.rerank,
      retrieve_k: options.retrieveK,
      rerank_model: options.rerankModel,
      rerank_truncation: options.rerankTruncation,
      include_retrieval_matches: options.includeRetrievalMatches,
    }, { signal: options.signal, timeoutMs: options.timeoutMs });
    if (res.error) {
      debugLogger.logResponse(debugId, "rag", "RAG query", res.status || 500, startTime, res.error);
      return [];
    }
    debugLogger.logResponse(debugId, "rag", `RAG → ${res.matches.length} matches (${res.embedding_provider}${res.rerank_used ? "+rerank" : ""})`, 200, startTime, res.matches.map((m) => `${m.source_table}: ${m.content.slice(0, 80)}… (sim ${m.similarity.toFixed(2)})`).join("\n"));
    return keepOwnedCharacterMatches(res.matches, characterId);
  } catch (error) {
    debugLogger.logError("rag", "RAG query failed", error);
    return [];
  }
}

export interface RAGQueryDetailed {
  serverObservation?: import("./voiceTurnTelemetryV2").ServerObservation;
  matches: RAGMatch[];
  /** Full vector candidate pool, in cosine-similarity order, before reranking. */
  retrievalMatches: RAGMatch[];
  latencyMs: number;
  embeddingProvider?: string;
  embeddingProfile?: string;
  documentEmbeddingModel?: string;
  queryEmbeddingModel?: string;
  embeddingDimension?: number;
  embeddingDtype?: string;
  rerankUsed?: boolean;
  rerankModel?: string;
  rerankQuery?: string;
  rerankError?: string;
  serverLatencyMs?: number;
  searchInput: string;
  request: {
    /** Stable snapshot label so exports can be compared without relying on UI state. */
    variantKey?: string;
    experimentId?: string;
    environmentId?: string;
    userMessage: string;
    recentContext: string;
    rewrittenQuery: string | null;
    matchCount: number;
    matchThreshold: number;
    characterId: string;
    rerankRequested: boolean;
    retrieveK: number;
    rerankModel: "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite" | "none";
    rerankTruncation: boolean;
  };
  error?: string;
}

export function buildRAGVariantKey(input: {
  rerank?: boolean;
  retrieveK?: number;
  matchCount: number;
  matchThreshold?: number;
  rerankModel?: RAGQueryOptions["rerankModel"];
  rerankTruncation?: boolean;
  rewrittenQuery?: string;
}): string {
  const rerank = input.rerank !== false;
  const model = rerank ? (input.rerankModel ?? "rerank-2.5-lite") : "none";
  const rewrite = input.rewrittenQuery ? "rewrite" : "raw";
  return [
    `rerank=${model}`,
    `retrieve=${input.retrieveK ?? Math.max(input.matchCount, RAG_SERVER_DEFAULT_RETRIEVE_K)}`,
    `top=${input.matchCount}`,
    `threshold=${input.matchThreshold ?? 0.3}`,
    `truncate=${input.rerankTruncation !== false}`,
    rewrite,
  ].join("|");
}

/** Detailed RAG query for diagnostics: returns latency + provider + error if any. */
export async function queryRAGDetailed(
  userMessage: string,
  recentContext: string | undefined,
  matchCount: number,
  matchThreshold: number | undefined,
  options: Omit<RAGQueryOptions, "recentContext" | "matchCount" | "matchThreshold">,
): Promise<RAGQueryDetailed> {
  const characterId = requireCharacterId(options.characterId);
  const startedAt = performance.now();
  const experimentId = crypto.randomUUID();
  try {
    const res = await callQueryRag({
      query: options.rewrittenQuery || undefined,
      user_message: userMessage,
      recent_context: recentContext,
      match_count: matchCount,
      match_threshold: matchThreshold,
      character_id: characterId,
      character_context: options.characterContext,
      rerank: options.rerank,
      retrieve_k: options.retrieveK,
      rerank_model: options.rerankModel,
      rerank_truncation: options.rerankTruncation,
      include_retrieval_matches: options.includeRetrievalMatches,
    }, { signal: options.signal, timeoutMs: options.timeoutMs });
    const matches = keepOwnedCharacterMatches(res.matches, characterId);
    const rawRetrievalMatches = res.retrieval_matches?.length ? res.retrieval_matches : res.matches;
    const retrievalMatches = keepOwnedCharacterMatches(rawRetrievalMatches, characterId);
    return {
      matches,
      retrievalMatches,
      latencyMs: Math.round(performance.now() - startedAt),
      embeddingProvider: res.embedding_provider,
      embeddingProfile: res.embedding_profile,
      documentEmbeddingModel: res.document_embedding_model,
      queryEmbeddingModel: res.query_embedding_model,
      embeddingDimension: res.embedding_dimension,
      embeddingDtype: res.embedding_dtype,
      rerankUsed: res.rerank_used,
      rerankModel: res.rerank_model,
      rerankQuery: res.rerank_query,
      rerankError: res.rerank_error,
      serverLatencyMs: res.latency_ms,
      serverObservation: res._ava_observability,
      searchInput: res.search_input || options.rewrittenQuery || [userMessage, recentContext ? `Contexte récent: ${recentContext}` : ""].filter(Boolean).join("\n\n"),
      request: {
        variantKey: buildRAGVariantKey({ ...options, matchCount, matchThreshold }),
        experimentId,
        environmentId: getActiveEnvironment(),
        userMessage,
        recentContext: recentContext || "",
        rewrittenQuery: options.rewrittenQuery || null,
        matchCount,
        matchThreshold: matchThreshold ?? 0.3,
        characterId,
        rerankRequested: options.rerank !== false,
        retrieveK: options.retrieveK ?? Math.max(matchCount, RAG_SERVER_DEFAULT_RETRIEVE_K),
        rerankModel: options.rerank === false ? "none" : options.rerankModel ?? "rerank-2.5-lite",
        rerankTruncation: options.rerankTruncation !== false,
      },
      error: res.error,
    };
  } catch (err) {
    return {
      matches: [],
      retrievalMatches: [],
      latencyMs: Math.round(performance.now() - startedAt),
      searchInput: options.rewrittenQuery || [userMessage, recentContext ? `Contexte récent: ${recentContext}` : ""].filter(Boolean).join("\n\n"),
      request: {
        variantKey: buildRAGVariantKey({ ...options, matchCount, matchThreshold }),
        experimentId,
        environmentId: getActiveEnvironment(),
        userMessage,
        recentContext: recentContext || "",
        rewrittenQuery: options.rewrittenQuery || null,
        matchCount,
        matchThreshold: matchThreshold ?? 0.3,
        characterId,
        rerankRequested: options.rerank !== false,
        retrieveK: options.retrieveK ?? Math.max(matchCount, RAG_SERVER_DEFAULT_RETRIEVE_K),
        rerankModel: options.rerank === false ? "none" : options.rerankModel ?? "rerank-2.5-lite",
        rerankTruncation: options.rerankTruncation !== false,
      },
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// Generous limits: les chunks RAG sont déjà ~1000 chars. Tronquer à 300 coupait
// au milieu de phrases (ex: "…habites à Lausanne" perdu).
const MAX_RAG_CONTEXT_CHARS = 1200;
const MAX_KNOWLEDGE_ITEM_CHARS = 900;
const RAG_OVERLAP_WINDOW_CHARS = 120;

function compactText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trim()}…`;
}

function cleanMaxMemoryContent(content: string): string {
  return content
    // Chunk header from sync-notion: archive metadata, not something the character remembers.
    .replace(/^\s*Personnage\s*:[^|\n]*(?:\|\s*Archétype\s*:[^|\n]*)?(?:\|\s*Partie\s+\d+\s*\/\s*\d+\s*)?/gim, "")
    .replace(/\bPartie\s+\d+\s*\/\s*\d+\b\s*[:—-]?/gi, "")
    .replace(/^\s*\[[^\]]+\]\s*/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function narrativeForDedup(content: string): string {
  return content
    .replace(/\bPartie\s+\d+\s*\/\s*\d+\b\s*[:—-]?/gi, "")
    .replace(/^(?:#{1,3}\s+.*|Point de vue\s*:.*|Quand\s*:.*|Lieu\s*:.*|Personnage\s*:.*)$/gim, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sharesConsecutiveWindow(a: string, b: string, windowChars = RAG_OVERLAP_WINDOW_CHARS): boolean {
  const left = a.toLocaleLowerCase("fr");
  const right = b.toLocaleLowerCase("fr");
  if (left.length < windowChars || right.length < windowChars) return false;
  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;
  for (let index = 0; index <= shorter.length - windowChars; index += 1) {
    if (longer.includes(shorter.slice(index, index + windowChars))) return true;
  }
  return false;
}

/**
 * Format RAG matches into a context string for injection into the LLM prompt.
 */
export function formatRAGContext(matches: RAGMatch[]): string {
  if (!matches.length) return "";
  return matches
    .slice(0, 5)
    .map((m, i) => `[${i + 1}] (${m.source_table}, score: ${m.similarity.toFixed(2)})\n${compactText(m.content, MAX_RAG_CONTEXT_CHARS)}`)
    .join("\n\n");
}

/**
 * PRD4 live formatter: metadata stays in the trace, while Max receives only
 * deduplicated narrative memories within the declared prompt budget.
 */
export interface MaxRAGFormatOptions {
  /** Caractères max par souvenir entier (2 000). */
  itemChars?: number;
  /** Budget total du bloc RAG (6 100, soit trois souvenirs au plafond). */
  totalChars?: number;
  maxItems?: number;
}

/**
 * Keeps only leading "Souvenir N" blocks that fit entirely.
 * A souvenir that would be cut is omitted instead.
 */
export function trimRagContextToWholeSouvenirs(context: string, maxChars: number): string {
  const clean = context.trim();
  if (!clean || maxChars <= 0) return "";
  if (clean.length <= maxChars) return clean;
  const parts = clean.split(/\n\n(?=Souvenir \d+\n)/);
  let output = "";
  for (const part of parts) {
    const next = output ? `${output}\n\n${part}` : part;
    if (next.length > maxChars) break;
    output = next;
  }
  return output;
}

export function formatMaxRAGContext(matches: RAGMatch[], options: MaxRAGFormatOptions = {}): string {
  const itemChars = options.itemChars ?? MAX_MAX_RAG_ITEM_CHARS;
  const totalChars = options.totalChars ?? MAX_MAX_RAG_CONTEXT_CHARS;
  const maxItems = options.maxItems ?? MAX_MAX_RAG_ITEMS;
  const selected: Array<{ clean: string; narrative: string }> = [];
  for (const match of matches) {
    if (selected.length >= maxItems) break;
    const clean = cleanMaxMemoryContent(match.content);
    const narrative = narrativeForDedup(match.content);
    if (!clean || clean.length > itemChars) continue;
    if (selected.some((existing) => sharesConsecutiveWindow(existing.narrative, narrative))) continue;
    const prefix = selected.length ? `\n\nSouvenir ${selected.length + 1}\n` : `Souvenir ${selected.length + 1}\n`;
    const used = selected.reduce((sum, item, index) => {
      const label = index === 0 ? `Souvenir 1\n` : `\n\nSouvenir ${index + 1}\n`;
      return sum + label.length + item.clean.length;
    }, 0);
    if (used + prefix.length + clean.length > totalChars) continue;
    selected.push({ clean, narrative });
  }

  return selected
    .map((item, index) => `Souvenir ${index + 1}\n${item.clean}`)
    .join("\n\n");
}

/** Convenience: query RAG and return formatted context string. */
export async function getRAGContext(
  userMessage: string,
  recentContext: string | undefined,
  matchCount: number,
  options: Omit<RAGQueryOptions, "recentContext" | "matchCount" | "matchThreshold">,
): Promise<string> {
  const matches = await queryRAG(userMessage, recentContext, matchCount, undefined, options);
  return formatRAGContext(matches);
}

export function buildKnowledgeContextFromRAG(matches: RAGMatch[], options: { keepOrder?: boolean } = {}): MaxTurnKnowledgeContext {
  if (!matches.length) {
    return {
      allowedFacts: [],
      activeMemories: [],
      hypotheses: [],
      forbiddenTopics: [],
      blockedAssertions: [],
    };
  }

  // Fused searches come with scores of two different rerank queries: their order is already decided.
  const sorted = options.keepOrder ? matches : [...matches].sort((a, b) => b.similarity - a.similarity);
  const allowedFacts = sorted.slice(0, 5).map((match, index) => `[F${index + 1}] ${compactText(match.content, MAX_KNOWLEDGE_ITEM_CHARS)}`);
  const activeMemories = sorted.slice(0, 2).map((match, index) => `[M${index + 1}] ${compactText(match.content, MAX_KNOWLEDGE_ITEM_CHARS)}`);

  // PAS d'hypothèses : tout chunk remonté par le RAG est considéré comme fait
  // canonique du récit. Étiqueter en "hypothèse" pousse Max à esquiver des
  // informations correctes (ex. son lieu d'habitation).
  return {
    allowedFacts,
    activeMemories,
    hypotheses: [],
    forbiddenTopics: [],
    blockedAssertions: [
      "Ne jamais inventer un personnage, un événement ou une relation absent du contexte narratif",
    ],
  };
}

// Default Notion database IDs for AVA project.
// - characters: Base Caractères AVA (personnages éditoriaux + RAG)
// - videos: Base "🎬 Vidéos AVA" (triggers vidéo joués par le Game Master)
export const AVA_NOTION_DATABASES = {
  characters: '30362322e59580bbb7b8dd49d516b341',
  videos: '478685a5b31e45b5bc534bcf905b9124',
  /** Base Notion des items LLM-as-judge (Storygami Home). */
  eval_items: '746db7ce482d410ca45bb35f316c89a9',
};

/**
 * Trigger a Notion → Supabase sync (manual, for admin use).
 */
export async function syncNotion(databases: Record<string, string> = AVA_NOTION_DATABASES): Promise<unknown> {
  const startTime = Date.now();
  const debugId = debugLogger.logFetch("notion", "Sync Notion → Supabase", `${SUPABASE_URL}/functions/v1/sync-notion`, databases);

  const cachedAuthSession = await getCachedSession();
  const token = cachedAuthSession?.access_token;
  const response = await authenticatedFunctionFetch(`${SUPABASE_URL}/functions/v1/sync-notion`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ databases }),
  });

  if (!response.ok) {
    const err = await response.text();
    debugLogger.logResponse(debugId, "notion", "Sync Notion", response.status, startTime, err);
    throw new Error(`Sync error: ${response.status} - ${err}`);
  }

  const data = await response.json();
  debugLogger.logResponse(debugId, "notion", "Sync Notion complete", response.status, startTime, JSON.stringify(data).slice(0, 500));
  return data;
}

/** Lightweight LLM-based query rewriter — turns "et toi ?" into a self-contained search query. */
export async function rewriteRAGQuery(userMessage: string, recentContext?: string, characterName?: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const response = await authenticatedFunctionFetch(`${SUPABASE_URL}/functions/v1/rewrite-query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_message: userMessage, recent_context: recentContext, character_name: characterName }),
      signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    // rewrite-query fails open (HTTP 200, original message) and reports the model error here.
    if (typeof data?.error === "string") {
      recordVoiceError({ component: "rag", provider: "openrouter", error_type: "rewrite_query_failed", error_message: data.error,
        recoverable: true, fallback_used: "original_query" });
    }
    const q = (data?.query || "").toString().trim();
    return q.length > 0 ? q : null;
  } catch {
    return null;
  }
}
