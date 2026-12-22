import { createMonotonicSpans } from "../_shared/monotonicSpans.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { enforceGameRequest } from "../_shared/gameRequestGuard.ts";
import { besideQuota } from "../_shared/quotaOverlap.ts";
import { createTtlCache, deadlineSignal, RAG_EMBEDDING_DEADLINE_MS, RAG_PROFILE_CACHE_MS, RAG_RERANK_DEADLINE_MS } from "../_shared/ragServerTiming.ts";
import {
  getRagEmbeddingProfile,
  isRagEmbeddingProfileId,
  type RagEmbeddingProfile,
} from "../_shared/ragProfiles.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";
import { boundedInteger, RAG_MAX_MATCH_COUNT, RAG_MAX_RETRIEVE_K, RAG_QUERY_MAX_CHARS } from "../_shared/inputBounds.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const OPENAI_API_URL = "https://api.openai.com/v1";
const VOYAGE_API_URL = "https://api.voyageai.com/v1";

interface RAGRequest {
  query?: string;
  user_message?: string;
  recent_context?: string;
  match_count?: number;
  match_threshold?: number;
  character_id?: string;
  character_context?: Record<string, unknown>;
  rerank?: boolean;
  retrieve_k?: number;
  rerank_model?: "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite";
  rerank_truncation?: boolean;
  include_retrieval_matches?: boolean;
}

interface RagDatabaseMatch {
  id: string;
  source_table: string;
  source_id: string;
  content: string;
  similarity: number;
  character_id: string | null;
  /** Set only after Voyage reranking; type-only addition, runtime unchanged. */
  rerank_score?: number;
}

async function embedOpenAI(text: string, apiKey: string, profile: RagEmbeddingProfile, signal?: AbortSignal): Promise<number[]> {
  const r = await fetch(`${OPENAI_API_URL}/embeddings`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: profile.queryModel, input: text }),
  });
  if (!r.ok) throw new Error(`OpenAI embeddings ${r.status}: ${await r.text()}`);
  const d = await r.json();
  return d.data[0].embedding;
}

async function embedVoyageQuery(text: string, apiKey: string, profile: RagEmbeddingProfile, signal?: AbortSignal): Promise<number[]> {
  const r = await fetch(`${VOYAGE_API_URL}/${profile.endpoint}`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(profile.endpoint === "contextualizedembeddings"
      ? {
          model: profile.queryModel,
          inputs: [text],
          input_type: "query",
          output_dimension: profile.dimension,
          output_dtype: profile.dtype,
        }
      : {
          model: profile.queryModel,
          input: [text],
          input_type: "query",
          output_dimension: profile.dimension,
          output_dtype: profile.dtype,
        }),
  });
  if (!r.ok) throw new Error(`Voyage embeddings ${r.status}: ${await r.text()}`);
  const d = await r.json();
  const embedding = profile.endpoint === "contextualizedembeddings"
    ? d.data?.[0]?.data?.[0]?.embedding
    : d.data?.[0]?.embedding;
  if (!Array.isArray(embedding)) throw new Error(`Voyage ${profile.queryModel} returned no query embedding`);
  return embedding;
}

const AVA_RERANK_INSTRUCTION = "Priorise les passages qui contiennent des faits narratifs explicites sur le personnage actif et qui répondent directement à la question. Écarte les ressemblances de vocabulaire sans réponse factuelle.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function buildRerankQuery(searchInput: string): string {
  return `${AVA_RERANK_INSTRUCTION}\n\nQuestion et contexte de conversation :\n${searchInput}`;
}

async function rerankVoyage(
  query: string,
  documents: string[],
  apiKey: string,
  topK: number,
  model: "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite",
  truncation: boolean,
  signal?: AbortSignal,
): Promise<Array<{ index: number; relevance_score: number }>> {
  const r = await fetch(`${VOYAGE_API_URL}/rerank`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, query, documents, top_k: topK, truncation }),
  });
  if (!r.ok) throw new Error(`Voyage rerank ${r.status}: ${await r.text()}`);
  const d = await r.json();
  return d.data || [];
}

type MatchEmbeddingsFunction = {
  Args: {
    query_embedding: string;
    match_count?: number;
    match_threshold?: number;
    p_character_id?: string;
    p_embedding_profile?: string;
  };
  Returns: RagDatabaseMatch[];
};

// Edge Functions deploy without src/integrations/supabase/types.ts. Declare only
// the table and RPCs used here so supabase-js can check their arguments locally.
type QueryRagDatabase = {
  public: {
    Tables: {
      rag_index_state: {
        Row: { id: boolean; active_profile: unknown };
        Insert: { id: boolean; active_profile?: unknown };
        Update: { id?: boolean; active_profile?: unknown };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      match_embeddings_scoped: MatchEmbeddingsFunction;
      match_embeddings_voyage: MatchEmbeddingsFunction;
    };
  };
};

// Lot 3 (A4): one service client per warm worker, and the active profile kept a
// few minutes. A failed read is never cached, so the next request reads again.
let serviceClient: ReturnType<typeof createClient<QueryRagDatabase>> | null = null;
function getServiceClient() {
  serviceClient ??= createClient<QueryRagDatabase>(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return serviceClient;
}
const activeProfileCache = createTtlCache<{ data: { active_profile: unknown } | null; error: { message: string } | null }>(RAG_PROFILE_CACHE_MS);

serve(withHttpSurface("query-rag", async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  const requestStartedAt = performance.now();
  const spans = createMonotonicSpans();
  // The active-profile read is independent of the quota check, so it starts now.
  // A denied request simply discards it.
  const activeProfileRead = spans.run("rag_profile", () => activeProfileCache.get(async () => {
    const read = await getServiceClient().from("rag_index_state").select("active_profile").eq("id", true).maybeSingle();
    return { value: { data: read.data, error: read.error }, cacheable: !read.error && read.data !== null };
  }), (read) => Boolean(read.error));
  activeProfileRead.catch(() => undefined);
  // Lot 3 (A4): the quota check runs beside the query embedding below. Every
  // answer waits for it, and a refusal always wins (429, nothing returned).
  const quota = spans.run("control_quota", () => enforceGameRequest(req, "query-rag", corsHeaders), (response) => response !== null);
  quota.catch(() => undefined);
  const afterQuota = async (response: Response) => (await quota) ?? response;

  const startedAt = performance.now();
  try {
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const VOYAGE_API_KEY = Deno.env.get('VOYAGE_API_KEY');
    const supabase = getServiceClient();

    const body: RAGRequest = await req.json();
    const userQuery = (body.query || body.user_message || "").trim().slice(0, RAG_QUERY_MAX_CHARS);
    if (!userQuery) {
      return afterQuota(new Response(JSON.stringify({ error: 'Query is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }));
    }
    const characterId = typeof body.character_id === "string" && UUID.test(body.character_id)
      ? body.character_id
      : null;
    if (!characterId) {
      return afterQuota(new Response(JSON.stringify({ error: "A valid character_id is required" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }));
    }
    if (body.character_context && (
      body.character_context.characterId !== characterId
      || !body.character_context.notionPageId
      || !body.character_context.environmentId
      || !body.character_context.promptUpdatedAt
    )) {
      return afterQuota(new Response(JSON.stringify({ error: "character_context attribution mismatch" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }));
    }

    // Combine recent context for better semantic match (only when no rewritten query was supplied)
    const searchInput = body.recent_context && !body.query
      ? `${userQuery}\n\nContexte récent: ${String(body.recent_context).slice(0, RAG_QUERY_MAX_CHARS)}`
      : userQuery;

    const { data: indexState, error: indexStateError } = await activeProfileRead;
    if (indexStateError) {
      throw new Error(`Active RAG profile unavailable: ${indexStateError.message}`);
    }
    if (!isRagEmbeddingProfileId(indexState?.active_profile)) {
      throw new Error("Active RAG profile is missing or invalid");
    }
    const profile = getRagEmbeddingProfile(indexState.active_profile);
    const provider: "voyage" | "openai" = profile.provider;
    const matchCount = boundedInteger(body.match_count, 5, 1, RAG_MAX_MATCH_COUNT);
    const retrieveK = boundedInteger(body.retrieve_k, 15, matchCount, RAG_MAX_RETRIEVE_K);
    const matchThreshold = body.match_threshold ?? 0.3;
    const useRerank = body.rerank !== false && !!VOYAGE_API_KEY;
    const RERANK_MODELS = ["rerank-3", "rerank-3-lite", "rerank-2.5", "rerank-2.5-lite"] as const;
    const rerankModel = (RERANK_MODELS as readonly string[]).includes(body.rerank_model ?? "")
      ? body.rerank_model!
      : "rerank-2.5-lite";
    const rerankTruncation = body.rerank_truncation !== false;
    const rerankQuery = buildRerankQuery(searchInput);

    // 1. Embed query with chosen provider
    let matches: RagDatabaseMatch[] = [];
    const providerUsed = provider;
    // Past this point the client would have given up anyway: answer with the
    // same error as a failed embedding instead of waiting on Voyage.
    const embedOutcome = await besideQuota(quota, (signal) => {
      const deadline = deadlineSignal(signal, requestStartedAt + RAG_EMBEDDING_DEADLINE_MS - performance.now());
      const run = provider === "voyage"
        ? (VOYAGE_API_KEY
          ? spans.run("embedding", () => embedVoyageQuery(searchInput, VOYAGE_API_KEY, profile, deadline.signal))
          : Promise.reject(new Error("VOYAGE_API_KEY not configured")))
        : (OPENAI_API_KEY
          ? spans.run("embedding", () => embedOpenAI(searchInput, OPENAI_API_KEY, profile, deadline.signal))
          : Promise.reject(new Error("OPENAI_API_KEY not configured")));
      return run.finally(deadline.clear);
    }, { parentSignal: req.signal, label: "query-rag" });
    if (embedOutcome.denied) return embedOutcome.denied;
    const emb = embedOutcome.value;
    if (provider === "voyage") {
      const { data, error } = await spans.run("vector_search", () => supabase.rpc('match_embeddings_voyage', {
        query_embedding: JSON.stringify(emb),
        match_count: useRerank ? retrieveK : matchCount,
        match_threshold: matchThreshold,
        p_character_id: characterId,
        p_embedding_profile: profile.id,
      }));
      if (error) throw new Error(`pgvector(voyage) error: ${error.message}`);
      matches = data || [];
    } else {
      const { data, error } = await spans.run("vector_search", () => supabase.rpc('match_embeddings_scoped', {
        query_embedding: JSON.stringify(emb),
        match_count: useRerank ? retrieveK : matchCount,
        match_threshold: matchThreshold,
        p_character_id: characterId,
        p_embedding_profile: profile.id,
      }));
      if (error) throw new Error(`pgvector(openai) error: ${error.message}`);
      matches = data || [];
    }

    // Defense in depth: provenance is verified before reranking and therefore
    // before any text can be returned for prompt injection.
    const rejectedMatches = matches.filter((match) =>
      match.character_id !== characterId
      || match.source_table !== "characters"
      || match.source_id !== characterId
    );
    if (rejectedMatches.length) {
      console.error("[query-rag] rejected mismatched provenance", rejectedMatches.map((match) => ({
        id: match.id,
        source_table: match.source_table,
        source_id: match.source_id,
        character_id: match.character_id,
      })));
    }
    matches = matches.filter((match) =>
      match.character_id === characterId
      && match.source_table === "characters"
      && match.source_id === characterId
    );

    // 2. Optional rerank with Voyage rerank-2.5
    const retrievalMatches = matches.map((match, index) => ({
      ...match,
      retrieval_similarity: match.similarity,
      retrieval_rank: index + 1,
    }));
    let rerankUsed = false;
    let rerankError: string | null = null;
    if (useRerank && matches.length > 0) {
      try {
        const docs = matches.map((m) => m.content);
        // A rerank still running when the client would give up falls back to the
        // vector order, exactly like a failed rerank today.
        const deadline = deadlineSignal(req.signal, requestStartedAt + RAG_RERANK_DEADLINE_MS - performance.now());
        const reranked = await spans.run("rerank", () => rerankVoyage(rerankQuery, docs, VOYAGE_API_KEY!, matchCount, rerankModel, rerankTruncation, deadline.signal))
          .finally(deadline.clear);
        // Map indices back to matches and attach rerank_score
        matches = reranked.map((r) => ({
          ...matches[r.index],
          retrieval_similarity: matches[r.index].similarity,
          retrieval_rank: r.index + 1,
          rerank_score: r.relevance_score,
          similarity: r.relevance_score, // overwrite for downstream consumers that read .similarity
        }));
        rerankUsed = true;
        console.log(`[query-rag] Reranked ${docs.length}→${matches.length} (top score=${matches[0]?.rerank_score?.toFixed(3)})`);
      } catch (rerr) {
        console.error('[query-rag] Rerank failed, returning vector-only matches:', rerr);
        rerankError = rerr instanceof Error ? rerr.message : String(rerr);
        matches = retrievalMatches.slice(0, matchCount);
      }
    } else {
      matches = matches.slice(0, matchCount);
    }

    console.log(`[query-rag] Provider=${providerUsed} profile=${profile.id} rerank=${rerankUsed} matches=${matches.length} char=${characterId.slice(0, 8)}`);

    return new Response(JSON.stringify({
      matches,
      ...(body.include_retrieval_matches ? { retrieval_matches: retrievalMatches } : {}),
      query: userQuery,
      search_input: searchInput,
      embedding_provider: providerUsed,
      embedding_profile: profile.id,
      document_embedding_model: profile.documentModel,
      query_embedding_model: profile.queryModel,
      embedding_dimension: profile.dimension,
      embedding_dtype: profile.dtype,
      rerank_used: rerankUsed,
      rerank_model: useRerank ? rerankModel : null,
      rerank_query: useRerank ? rerankQuery : null,
      rerank_error: rerankError,
      character_id: characterId,
      latency_ms: Math.round(performance.now() - startedAt),
      _ava_observability: spans.snapshot(),
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error: unknown) {
    const denied = await quota.catch(() => null);
    if (denied) return denied;
    console.error('[query-rag] Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage, _ava_observability: spans.snapshot() }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}, { genericErrors: true, maxBodyBytes: 512 * 1024 }));
