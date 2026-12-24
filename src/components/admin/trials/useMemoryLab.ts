import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { maxRagFormatOptionsForVariant } from "@/services/maxRagVariant";
import { supabase } from "@/integrations/supabase/client";
import {
  buildKnowledgeContextFromRAG,
  formatMaxRAGContext,
  MAX_MAX_RAG_ITEMS,
  queryRAGDetailed,
  rewriteRAGQuery,
  type RAGMatch,
  type RAGQueryDetailed,
} from "@/services/ragService";
import { getGameplaySettings, type GameplaySettings } from "@/services/settingsService";
import { fetchRAGQuestionCorpus, type RAGQuestionCorpusResult } from "@/services/ragQuestionCorpus";
import { clampNumber, percentileMs, PRESETS, type CharacterOption, type RerankModel } from "./memoryLab";

/** The memory search of a character, tried apart from the game: the logic of both admins. `live`: settings just read from the database. */
export function useMemoryLab({ live: given }: { live?: GameplaySettings } = {}) {
  const [live] = useState<GameplaySettings>(() => given ?? getGameplaySettings());
  const [characters, setCharacters] = useState<CharacterOption[]>([]);
  const [charactersError, setCharactersError] = useState<string | null>(null);
  const [characterId, setCharacterId] = useState("");
  const [query, setQuery] = useState(PRESETS[0].query);
  const [recentContext, setRecentContext] = useState("");
  const [matchCount, setMatchCount] = useState(live.RAG_TOP_K);
  const [retrieveK, setRetrieveK] = useState(live.RAG_RETRIEVE_K);
  const [threshold, setThreshold] = useState(0.3);
  const [rerank, setRerank] = useState(live.RAG_RERANK_ENABLED);
  const [rerankModel, setRerankModel] = useState<RerankModel>(live.RAG_RERANK_MODEL);
  const [rerankTruncation, setRerankTruncation] = useState(true);
  const [rewrite, setRewrite] = useState(false);
  const [running, setRunning] = useState(false);
  const [rewriteLatencyMs, setRewriteLatencyMs] = useState<number | null>(null);
  const [rewrittenQuery, setRewrittenQuery] = useState<string | null>(null);
  const [result, setResult] = useState<RAGQueryDetailed | null>(null);
  const [comparisonResult, setComparisonResult] = useState<Record<string, unknown> | null>(null);
  const [comparisonRunning, setComparisonRunning] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  /** Why the last launch gave nothing; the toast is gone by the time one looks for it. */
  const [failure, setFailure] = useState<string | null>(null);
  const [questionCorpus, setQuestionCorpus] = useState<RAGQuestionCorpusResult | null>(null);
  const [questionCorpusLoading, setQuestionCorpusLoading] = useState(false);
  const [questionCorpusError, setQuestionCorpusError] = useState<string | null>(null);
  const [selectedFrequentQuestionId, setSelectedFrequentQuestionId] = useState("");
  const questionCorpusRequestInFlight = useRef(false);
  const experimentAbort = useRef<AbortController | null>(null);
  const experimentSequence = useRef(0);

  useEffect(() => () => {
    experimentAbort.current?.abort("RAG laboratory unmounted");
  }, []);

  useEffect(() => {
    void supabase
      .from("characters")
      .select("id, name")
      .order("name")
      .then(({ data, error }) => {
        if (error) {
          setCharactersError(error.message);
          toast.error(`Personnages indisponibles : ${error.message}`);
          return;
        }
        const options = (data || []) as CharacterOption[];
        setCharacters(options);
        const preferred = options.find((character) => character.name.toLowerCase() === "max") || options[0];
        if (preferred) setCharacterId(preferred.id);
      });
  }, []);

  const loadQuestionCorpus = useCallback(async (forceRefresh = false, notify = false) => {
    if (questionCorpusRequestInFlight.current) return;
    questionCorpusRequestInFlight.current = true;
    setQuestionCorpusLoading(true);
    try {
      const corpus = await fetchRAGQuestionCorpus(forceRefresh);
      setQuestionCorpus(corpus);
      setQuestionCorpusError(corpus.error);
      if (notify) {
        if (corpus.processing) toast.success("Analyse complète lancée en arrière-plan");
        else toast.success(`${corpus.questions.length} questions types actualisées`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setQuestionCorpusError(message);
      if (notify) toast.error(`Questions passées indisponibles : ${message}`);
    } finally {
      questionCorpusRequestInFlight.current = false;
      setQuestionCorpusLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestionCorpus(false);
    const refreshInterval = window.setInterval(() => void loadQuestionCorpus(false), 5 * 60_000);
    return () => window.clearInterval(refreshInterval);
  }, [loadQuestionCorpus]);

  useEffect(() => {
    if (!questionCorpus?.processing) return;
    const poll = window.setInterval(() => void loadQuestionCorpus(false), 3_000);
    return () => window.clearInterval(poll);
  }, [loadQuestionCorpus, questionCorpus?.processing]);

  const character = characters.find((option) => option.id === characterId);
  const finalRankById = useMemo(
    () => new Map((result?.matches || []).map((match, index) => [match.id, index + 1])),
    [result],
  );
  const candidateById = useMemo(
    () => new Map((result?.retrievalMatches || []).map((match) => [match.id, match])),
    [result],
  );
  const selectedMatches = useMemo(() => {
    if (!result) return [];
    return selectedIds
      .map((id) => result.matches.find((match) => match.id === id) || candidateById.get(id))
      .filter((match): match is RAGMatch => Boolean(match));
  }, [candidateById, result, selectedIds]);
  const formattedContext = useMemo(
    () => formatMaxRAGContext(selectedMatches, maxRagFormatOptionsForVariant(live.MAX_PROMPT_VARIANT)),
    [selectedMatches, live.MAX_PROMPT_VARIANT],
  );
  const knowledgeContext = useMemo(() => buildKnowledgeContextFromRAG(selectedMatches), [selectedMatches]);
  const selectedFrequentQuestion = questionCorpus?.questions.find((item) => item.id === selectedFrequentQuestionId);

  async function runExperiment() {
    if (!query.trim()) {
      toast.error("Saisissez une question à rechercher");
      return;
    }
    if (!characterId) {
      toast.error("Sélectionnez un personnage");
      return;
    }

    experimentAbort.current?.abort("RAG laboratory experiment superseded");
    const controller = new AbortController();
    experimentAbort.current = controller;
    const sequence = ++experimentSequence.current;
    const isCurrent = () => experimentSequence.current === sequence && !controller.signal.aborted;
    const safeMatchCount = clampNumber(matchCount, 1, 20);
    const safeRetrieveK = clampNumber(Math.max(retrieveK, safeMatchCount), safeMatchCount, 100);
    const safeThreshold = clampNumber(threshold, 0, 1);
    setMatchCount(safeMatchCount);
    setRetrieveK(safeRetrieveK);
    setThreshold(safeThreshold);
    setRunning(true);
    setFailure(null);
    setResult(null);
    setComparisonResult(null);
    setSelectedIds([]);
    setRewrittenQuery(null);
    setRewriteLatencyMs(null);

    try {
      let rewritten: string | null = null;
      if (rewrite) {
        const rewriteStartedAt = performance.now();
        rewritten = await rewriteRAGQuery(query.trim(), recentContext.trim(), character?.name, controller.signal);
        if (!isCurrent()) return;
        setRewriteLatencyMs(Math.round(performance.now() - rewriteStartedAt));
        setRewrittenQuery(rewritten);
      }

      const response = await queryRAGDetailed(
        query.trim(),
        recentContext.trim(),
        safeMatchCount,
        safeThreshold,
        {
          characterId,
          rerank,
          retrieveK: safeRetrieveK,
          rewrittenQuery: rewritten || undefined,
          rerankModel,
          rerankTruncation,
          includeRetrievalMatches: true,
          timeoutMs: 20_000,
          signal: controller.signal,
        },
      );
      if (!isCurrent()) return;
      setResult(response);
      setSelectedIds(response.matches.slice(0, MAX_MAX_RAG_ITEMS).map((match) => match.id));
      if (response.error) toast.error(response.error);
      else if (response.rerankError) toast.warning("Recherche terminée, mais le reranking a échoué");
      else toast.success(`${response.matches.length} résultat(s) final(aux)`);
    } catch (error) {
      if (controller.signal.aborted) return;
      setFailure(error instanceof Error ? error.message : String(error));
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      if (isCurrent()) setRunning(false);
    }
  }

  async function runComparison() {
    if (!query.trim() || !characterId) {
      toast.error("Sélectionnez un personnage et une question avant la comparaison");
      return;
    }
    experimentAbort.current?.abort("RAG comparison superseded");
    const controller = new AbortController();
    experimentAbort.current = controller;
    const sequence = ++experimentSequence.current;
    const isCurrent = () => experimentSequence.current === sequence && !controller.signal.aborted;
    const safeMatchCount = clampNumber(matchCount, 1, 20);
    const safeRetrieveK = clampNumber(Math.max(retrieveK, safeMatchCount), safeMatchCount, 100);
    const safeThreshold = clampNumber(threshold, 0, 1);
    setComparisonRunning(true);
    setFailure(null);
    const variants = [
      { id: "current", rerank, rerankModel, rerankTruncation },
      { id: "light", rerank: true, rerankModel: "rerank-2.5-lite" as RerankModel, rerankTruncation },
      { id: "none", rerank: false, rerankModel, rerankTruncation: false },
    ];
    const rows: Array<Record<string, unknown>> = [];
    try {
      // The rewritten question on screen may be the one of an earlier question.
      let rewritten = given ? null : rewrittenQuery;
      if (rewrite && !rewritten) rewritten = await rewriteRAGQuery(query.trim(), recentContext.trim(), character?.name, controller.signal);
      for (const variant of variants) {
        if (!isCurrent()) return;
        const response = await queryRAGDetailed(query.trim(), recentContext.trim(), safeMatchCount, safeThreshold, {
          characterId, rerank: variant.rerank, retrieveK: safeRetrieveK, rewrittenQuery: rewritten || undefined,
          rerankModel: variant.rerankModel, rerankTruncation: variant.rerankTruncation,
          includeRetrievalMatches: true, timeoutMs: 20_000, signal: controller.signal,
        });
        rows.push({
          variant: variant.id, variant_key: response.request.variantKey, experiment_id: response.request.experimentId,
          latency_ms: response.latencyMs, server_latency_ms: response.serverLatencyMs ?? null,
          retrieval_matches: response.retrievalMatches.length, final_matches: response.matches.length,
          rerank_used: response.rerankUsed ?? false, error: response.error ?? null, rerank_error: response.rerankError ?? null,
        });
      }
      if (!isCurrent()) return;
      setComparisonResult({
        generated_at: new Date().toISOString(), question: query.trim(), recent_context: recentContext.trim(),
        character_id: characterId, corpus: questionCorpus ? { sourceRevision: questionCorpus.sourceRevision, builtRevision: questionCorpus.builtRevision } : null,
        rows,
        summary: Object.fromEntries(variants.map((variant) => {
          const sample = rows.filter((row) => row.variant === variant.id);
          const durations = sample.map((row) => Number(row.latency_ms)).filter(Number.isFinite);
          return [variant.id, { samples: sample.length, p50_ms: percentileMs(durations, 0.5), p95_ms: percentileMs(durations, 0.95), errors: sample.filter((row) => row.error).length }];
        })),
      });
      toast.success("Comparaison RAG courant / léger / sans rerank terminée");
    } catch (error) {
      if (controller.signal.aborted) return;
      setFailure(error instanceof Error ? error.message : String(error));
      toast.error(error instanceof Error ? error.message : String(error));
    } finally {
      if (isCurrent()) setComparisonRunning(false);
    }
  }

  function toggleSelection(id: string, checked: boolean) {
    if (checked) {
      if (selectedIds.includes(id)) return;
      if (selectedIds.length >= MAX_MAX_RAG_ITEMS) {
        toast.info(`Le prompt Max injecte au maximum ${MAX_MAX_RAG_ITEMS} souvenirs`);
        return;
      }
      setSelectedIds((current) => [...current, id]);
      return;
    }
    setSelectedIds((current) => current.filter((selectedId) => selectedId !== id));
  }

  function copyContext() {
    void navigator.clipboard.writeText(formattedContext).then(() => toast.success("Contexte injecté copié"));
  }

  return {
    live, characters, characterId, setCharacterId, query, setQuery, recentContext, setRecentContext, matchCount, setMatchCount, retrieveK, setRetrieveK, threshold, setThreshold, rerank, setRerank, rerankModel, setRerankModel, rerankTruncation, setRerankTruncation, rewrite, setRewrite, running, rewriteLatencyMs, rewrittenQuery, result, comparisonResult, comparisonRunning, selectedIds, questionCorpus, questionCorpusLoading, questionCorpusError, selectedFrequentQuestionId, setSelectedFrequentQuestionId, loadQuestionCorpus, character, finalRankById, formattedContext, knowledgeContext, selectedFrequentQuestion, runExperiment, runComparison, toggleSelection, copyContext,
    charactersError, failure,
  };
}
export type MemoryLab = ReturnType<typeof useMemoryLab>;
