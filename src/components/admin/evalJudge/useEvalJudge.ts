import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { Confirm, SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { listLlmConfigModels, loadGameplaySettingsFromDB, loadLLMSettingsFromDB } from "@/services/settingsService";
import {
  EVAL_DEFAULT_JUDGE_MODEL,
  EVAL_REPEATS,
  buildOfatConfigs,
  defaultOfatSelection,
  evalCharacterKey,
  estimateEvalRun,
  judgeIsolatedEvalTurn,
  listEvalJudgeModels,
  listEvalMaxModels,
  listEvalWorkItems,
  resultWorkKey,
  runIsolatedEvalTurn,
  snapshotLiveSettings,
  type EvalItem,
  type EvalLiveSnapshot,
  type EvalPromptVariant,
  type EvalResult,
  type EvalRun,
  type EvalTurnConfig,
  type OfatSelection,
} from "@/services/evalJudgePipeline";
import {
  DEFAULT_SCORE_WEIGHTS,
  analyseEvalResults,
  auditEvalCorpus,
  compareReferenceCandidate,
  loadScoreWeights,
  saveScoreWeights,
  type EvalScoreWeights,
} from "@/services/evalJudgeScoring";
import {
  createEvalRun,
  fetchEvalItems,
  fetchEvalResults,
  fetchEvalRuns,
  insertEvalResult,
  loadEvalNotionDatabaseId,
  patchEvalRun,
  saveEvalNotionDatabaseId,
  syncEvalItemsFromNotion,
} from "@/services/evalJudgeStore";
import { buildCompareConfigs, executeEvalRun, selectRunnableEvalItems, type EvalCharacterFilter } from "@/services/evalJudgeRunner";
import type { CompareSideState, EvalRunMode, LeverToggles } from "./evalJudgeTypes";

export interface StoredRunConfig {
  configs?: EvalTurnConfig[];
  mode?: EvalRunMode;
  characterFilter?: EvalCharacterFilter;
}
export interface NotionIdDraft { id: string }

/** A read without a limit stops at this many rows. */
export const EVAL_RESULTS_READ_MAX = 1000;

/** What the new admin adds. All together: they rely on each other. */
export interface GuardedEvalJudge {
  saveId: SaveDraft<NotionIdDraft>;
  saveWeights: SaveDraft<EvalScoreWeights>;
  /** Asked before an import, a test and a resumed test. */
  confirm: Confirm;
  /** Fails when the database does not answer: the loaders of the settings would fall back on this browser's copy. */
  check: () => Promise<unknown>;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
const withoutDashes = (id: string) => id.trim().replace(/-/g, "");
const dollars = (value: number) => `${value.toLocaleString("fr-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;

export function defaultCandidateVariant(live: EvalPromptVariant): EvalPromptVariant {
  return live === "rich_v2" ? "optimized_v3" : "rich_v2";
}

/** The four steps of the LLM judge. Without `guarded`, exactly what the current screen always did. */
export function useEvalJudge(guarded?: GuardedEvalJudge) {
  const strict = Boolean(guarded);
  const guards = useRef(guarded);
  guards.current = guarded;

  const [notionId, setNotionId] = useState("");
  const [items, setItems] = useState<EvalItem[]>([]);
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [results, setResults] = useState<EvalResult[]>([]);
  const [activeRun, setActiveRun] = useState<EvalRun | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [resultsState, setResultsState] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null });
  const [syncing, setSyncing] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [running, setRunning] = useState(false);
  const [savingWeights, setSavingWeights] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [judgeModel, setJudgeModel] = useState(EVAL_DEFAULT_JUDGE_MODEL);
  const [extraModels, setExtraModels] = useState<string[]>([]);
  const extraModelsReady = useRef(false);
  const [weights, setWeights] = useState<EvalScoreWeights>({ ...DEFAULT_SCORE_WEIGHTS });
  const [savedWeights, setSavedWeights] = useState(weights);
  const [savedNotionId, setSavedNotionId] = useState("");
  const savedWeightsRef = useRef(JSON.stringify(weights));
  const savedNotionIdRef = useRef("");
  const [toggles, setToggles] = useState<LeverToggles>({
    tempZero: true,
    tempHigh: true,
    ragConservative: true,
    ragGenerous: true,
  });
  const [drillLabel, setDrillLabel] = useState<string | null>(null);
  const [mode, setMode] = useState<EvalRunMode>("compare");
  const [characterFilter, setCharacterFilter] = useState<EvalCharacterFilter>("all");
  const abortRef = useRef<AbortController | null>(null);
  const pauseRef = useRef(false);
  const reloadTurn = useRef(0);
  const resultsTurn = useRef(0);
  const busy = useRef(false);

  const [live, setLive] = useState<EvalLiveSnapshot>(snapshotLiveSettings);
  const catalog = useMemo(() => listLlmConfigModels(), []);
  const judgeModels = useMemo(() => listEvalJudgeModels(), []);
  const evalMaxModels = useMemo(() => listEvalMaxModels(live.model), [live.model]);
  const liveCatalogModel = catalog.find((model) => model.id === live.model);
  const ofatDefaults = useMemo(() => defaultOfatSelection(live), [live]);
  // Untouched, both sides follow the settings when they are read again.
  const [chosenReference, setReference] = useState<CompareSideState | null>(null);
  const [chosenCandidate, setCandidate] = useState<CompareSideState | null>(null);
  const reference = useMemo(() => chosenReference ?? { variant: live.promptVariant, snapshotJson: "" }, [chosenReference, live.promptVariant]);
  const candidate = useMemo(() => chosenCandidate ?? { variant: defaultCandidateVariant(live.promptVariant), snapshotJson: "" }, [chosenCandidate, live.promptVariant]);
  const compare = useMemo(() => buildCompareConfigs(live, reference, candidate), [candidate, live, reference]);

  useEffect(() => {
    if (extraModelsReady.current || (strict && !ready)) return;
    if (ofatDefaults.extraModels.length === 0) return;
    setExtraModels(ofatDefaults.extraModels);
    extraModelsReady.current = true;
  }, [ofatDefaults.extraModels, ready, strict]);

  const selection: OfatSelection = useMemo(() => ({
    extraModels,
    samplingTemps: [
      ...(toggles.tempZero ? [0] : []),
      ...(toggles.tempHigh ? [0.8] : []),
    ],
    ragVariants: [
      ...(toggles.ragConservative ? ofatDefaults.ragVariants.filter((variant) => variant.key === "conservative") : []),
      ...(toggles.ragGenerous ? ofatDefaults.ragVariants.filter((variant) => variant.key === "generous") : []),
    ],
  }), [extraModels, ofatDefaults.ragVariants, toggles]);

  const configs = useMemo(
    () => (mode === "compare" ? compare.configs : buildOfatConfigs(live, selection)),
    [compare.configs, live, mode, selection],
  );
  const filteredItems = useMemo(
    () => items.filter((item) => characterFilter === "all" || evalCharacterKey(item.character_name) === characterFilter),
    [characterFilter, items],
  );
  const audit = useMemo(() => auditEvalCorpus(filteredItems), [filteredItems]);
  const usableItemsFor = useCallback(
    (filter: EvalCharacterFilter) => selectRunnableEvalItems(items, filter),
    [items],
  );
  const activeItems = useMemo(() => usableItemsFor(characterFilter), [characterFilter, usableItemsFor]);
  const compareBlocked = mode === "compare" && compare.errors.length > 0;
  const estimate = useMemo(
    () => estimateEvalRun(activeItems.length, configs, EVAL_REPEATS, judgeModel),
    [activeItems.length, configs, judgeModel],
  );
  const runConfigs = useMemo(() => {
    const stored = (activeRun?.ofat_config as StoredRunConfig | null)?.configs;
    return stored?.length ? stored : configs;
  }, [activeRun, configs]);
  const analysis = useMemo(
    () => analyseEvalResults({ results, items, configs: runConfigs, weights }),
    [items, results, runConfigs, weights],
  );
  const comparison = useMemo(
    () => compareReferenceCandidate({ results, items, weights }),
    [items, results, weights],
  );
  const lastSyncAt = useMemo(
    () => items.reduce<string | null>((latest, item) => (
      !latest || item.synced_at > latest ? item.synced_at : latest
    ), null),
    [items],
  );

  const reload = useCallback(async () => {
    const turn = ++reloadTurn.current;
    setLoading(true);
    try {
      if (strict) {
        await guards.current?.check();
        await Promise.all([loadLLMSettingsFromDB({ readOnly: true }), loadGameplaySettingsFromDB()]);
      }
      const [id, nextItems, nextRuns, storedWeights] = await Promise.all([
        loadEvalNotionDatabaseId(),
        fetchEvalItems(),
        fetchEvalRuns(),
        loadScoreWeights(),
      ]);
      if (strict && turn !== reloadTurn.current) return;
      // A reload (import, end of run) keeps what is being edited.
      const previousId = savedNotionIdRef.current;
      setNotionId((current) => current === previousId ? id : current);
      savedNotionIdRef.current = id;
      setSavedNotionId(id);
      setItems(nextItems);
      setRuns(nextRuns);
      const previousWeights = savedWeightsRef.current;
      if (strict) {
        // Only the edited weights stay: the others follow what a colleague saved.
        const before = JSON.parse(previousWeights) as EvalScoreWeights;
        setWeights((current) => {
          const next = { ...storedWeights };
          for (const key of Object.keys(next) as Array<keyof EvalScoreWeights>) if (current[key] !== before[key]) next[key] = current[key];
          return next;
        });
        setLive(snapshotLiveSettings());
        setReadError(null);
        setReady(true);
      } else {
        setWeights((current) => JSON.stringify(current) === previousWeights ? storedWeights : current);
      }
      savedWeightsRef.current = JSON.stringify(storedWeights);
      setSavedWeights(storedWeights);
    } catch (error) {
      if (!strict) toast.error(messageOf(error));
      else if (turn === reloadTurn.current) setReadError(messageOf(error));
    } finally {
      if (!strict || turn === reloadTurn.current) setLoading(false);
    }
  }, [strict]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // The guarded page never leaves paid calls running behind another page.
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      if (!strict) return;
      left.current = true;
      pauseRef.current = true;
      abortRef.current?.abort();
    };
  }, [strict]);

  async function handleSaveNotionId() {
    try {
      if (guards.current) {
        await guards.current.saveId({ id: withoutDashes(notionId) }, { id: savedNotionId });
        const kept = await loadEvalNotionDatabaseId();
        savedNotionIdRef.current = kept;
        setSavedNotionId(kept);
        setNotionId((current) => current === notionId ? kept : current);
      } else {
        await saveEvalNotionDatabaseId(notionId);
        savedNotionIdRef.current = notionId;
        setSavedNotionId(notionId);
      }
      toast.success("ID Notion enregistré pour cet environnement");
    } catch (error) {
      return toastSaveError(error);
    }
  }

  async function handleSaveWeights() {
    setSavingWeights(true);
    try {
      let kept = weights;
      if (guards.current) {
        kept = { ...weights, ...await guards.current.saveWeights(weights, savedWeights) };
        setWeights((current) => ({ ...kept, ...Object.fromEntries(Object.entries(current).filter(([key, value]) => value !== weights[key as keyof EvalScoreWeights])) }));
      } else {
        await saveScoreWeights(weights);
      }
      savedWeightsRef.current = JSON.stringify(kept);
      setSavedWeights(kept);
      toast.success("Poids enregistrés pour cet environnement");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSavingWeights(false);
    }
  }

  const settled = strict ? ready : !loading;
  const notionIdDirty = settled && (strict ? withoutDashes(notionId) : notionId) !== savedNotionId;
  const notionIdBlocked = strict && notionId.trim() && !/^[0-9a-f]{32}$/i.test(withoutDashes(notionId))
    ? "un identifiant Notion a 32 caractères (chiffres et lettres de a à f)" : null;
  const weightsDirty = settled && JSON.stringify(weights) !== JSON.stringify(savedWeights);
  useUnsavedChanges({
    dirty: notionIdDirty, label: "ID de la base Notion du juge", save: handleSaveNotionId,
    ...(strict ? { blocked: notionIdBlocked, discard: () => setNotionId(savedNotionId) } : {}),
  });
  useUnsavedChanges({
    dirty: weightsDirty, label: "Poids de la grille de notation", saving: savingWeights, save: handleSaveWeights,
    ...(strict ? { discard: () => setWeights(savedWeights) } : {}),
  });

  async function handleSync() {
    if (!notionId.trim()) {
      toast.error("Colle l’ID de la base Notion avant d’importer");
      return;
    }
    if (guards.current) return guardedSync(guards.current);
    setSyncing(true);
    try {
      await saveEvalNotionDatabaseId(notionId);
      savedNotionIdRef.current = notionId;
      setSavedNotionId(notionId);
      const report = await syncEvalItemsFromNotion(notionId);
      toast.success(`${report.items_upserted} question(s) importée(s)`);
      await reload();
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setSyncing(false);
    }
  }

  async function guardedSync({ confirm }: GuardedEvalJudge) {
    if (notionIdBlocked || busy.current) return;
    const agreed = await confirm({
      title: "Importer les questions depuis Notion ?",
      text: `${notionIdDirty ? "L’ID saisi est d’abord enregistré. " : ""}Les questions sont communes à tous les environnements, production comprise : leur texte est remplacé partout. Celles qui ne sont plus dans la base deviennent inactives. Les tests déjà faits gardent leurs notes.`,
      action: "Importer",
    });
    if (!agreed || busy.current) return;
    busy.current = true;
    setSyncing(true);
    let saved = false;
    try {
      if (notionIdDirty) {
        if (await handleSaveNotionId() === false) return;
        saved = true;
      }
      const report = await syncEvalItemsFromNotion(withoutDashes(notionId));
      const skipped = report.skipped_empty_title;
      toast.success(`${report.items_upserted} question(s) importée(s)${skipped ? `, ${skipped} ligne(s) sans question ignorée(s)` : ""}`);
      await reload();
    } catch (error) {
      toast.error(`${saved ? "ID enregistré, mais import impossible" : "Import impossible"} : ${messageOf(error)}`);
    } finally {
      busy.current = false;
      setSyncing(false);
    }
  }

  const loadRun = useCallback(async (run: EvalRun) => {
    const turn = ++resultsTurn.current;
    setActiveRun(run);
    if (strict) {
      setResults([]);
      setDrillLabel(null);
      setResultsState({ loading: true, error: null });
    }
    try {
      const rows = await fetchEvalResults(run.id);
      if (strict && turn !== resultsTurn.current) return;
      setResults(rows);
      if (strict) setResultsState({ loading: false, error: null });
    } catch (error) {
      if (!strict) toast.error(messageOf(error));
      else if (turn === resultsTurn.current) setResultsState({ loading: false, error: messageOf(error) });
    }
  }, [strict]);

  // The guarded page opens on the last finished test.
  const opened = useRef(false);
  useEffect(() => {
    if (!strict || !ready || opened.current) return;
    opened.current = true;
    const last = runs.find((run) => run.status === "done") ?? runs[0];
    if (last) void loadRun(last);
  }, [loadRun, ready, runs, strict]);

  async function executeRun(
    run: EvalRun,
    nextConfigs: EvalTurnConfig[],
    existing: EvalResult[],
    runItems: EvalItem[],
  ) {
    if (left.current) {
      // Left while the run was being created: nothing is played, and it can be resumed.
      if (run.status === "queued") await patchEvalRun(run.id, { status: "paused" });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    pauseRef.current = false;
    setRunning(true);
    try {
      const outcome = await executeEvalRun({
        run,
        configs: nextConfigs,
        items: runItems,
        existing,
        deps: {
          runTurn: (item, config, signal) => runIsolatedEvalTurn(item, config, { signal }),
          judge: (item, maxResponse, model, signal, canonReference) => judgeIsolatedEvalTurn(item, maxResponse, model, {
            signal,
            canonReference,
          }),
          saveResult: insertEvalResult,
          patchRun: patchEvalRun,
        },
        hooks: {
          signal: controller.signal,
          shouldPause: () => pauseRef.current,
          onProgress: ({ label }) => setProgressLabel(label),
          onResult: (_row, all) => setResults(all),
        },
      });
      if (outcome.status === "done") {
        setActiveRun({ ...run, status: "done", current_index: outcome.completed });
        toast.success("Test terminé");
        await reload();
      } else if (outcome.status === "failed") {
        setActiveRun({ ...run, status: "failed", error_message: outcome.error });
        toast.error(outcome.error);
        if (strict) await reload();
      } else {
        setActiveRun({ ...run, status: "paused", current_index: outcome.completed });
        toast.message("Test en pause");
        if (strict) await reload();
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
      setProgressLabel("");
    }
  }

  async function handleStart() {
    if (guards.current) return guardedStart(guards.current);
    if (!audit.readyToRun || activeItems.length === 0) {
      toast.error(audit.blockers[0] ?? "Corpus insuffisant");
      return;
    }
    if (compareBlocked) {
      toast.error(compare.errors[0]);
      return;
    }
    const currentLive = snapshotLiveSettings();
    const currentConfigs = mode === "compare"
      ? buildCompareConfigs(currentLive, reference, candidate).configs
      : buildOfatConfigs(currentLive, selection);
    const currentEstimate = estimateEvalRun(activeItems.length, currentConfigs, EVAL_REPEATS, judgeModel);
    if (!window.confirm(`Lancer ${currentEstimate.turns} tours (~${currentEstimate.llmCalls} appels LLM, ~$${currentEstimate.estimatedCostUsd.toFixed(3)}) ?`)) {
      return;
    }
    try {
      await launch({ ...currentLive, scoreWeights: weights } as typeof currentLive, currentConfigs, activeItems, currentEstimate);
    } catch (error) {
      toast.error(messageOf(error));
    }
  }

  async function launch(baseline: EvalLiveSnapshot, nextConfigs: EvalTurnConfig[], runItems: EvalItem[], cost: typeof estimate) {
    const run = await createEvalRun({
      baseline,
      configs: nextConfigs,
      mode,
      characterFilter,
      judgeModel,
      repeats: EVAL_REPEATS,
      estimatedTurns: cost.turns,
      estimatedCostUsd: cost.estimatedCostUsd,
    });
    resultsTurn.current += 1;
    setActiveRun(run);
    setResults([]);
    if (strict) {
      setDrillLabel(null);
      setResultsState({ loading: false, error: null });
    }
    await executeRun(run, nextConfigs, [], runItems);
  }

  /** What is announced is what is played: settings and questions are read again before the question. */
  async function guardedStart({ check, confirm }: GuardedEvalJudge) {
    if (busy.current) return;
    busy.current = true;
    setPreparing(true);
    try {
      await check();
      const [nextItems] = await Promise.all([fetchEvalItems(), loadLLMSettingsFromDB({ readOnly: true }), loadGameplaySettingsFromDB()]);
      const currentLive = snapshotLiveSettings();
      setItems(nextItems);
      setLive(currentLive);
      const currentAudit = auditEvalCorpus(nextItems.filter((item) => characterFilter === "all" || evalCharacterKey(item.character_name) === characterFilter));
      const runItems = selectRunnableEvalItems(nextItems, characterFilter);
      const currentCompare = buildCompareConfigs(currentLive, chosenReference ?? { variant: currentLive.promptVariant }, chosenCandidate ?? { variant: defaultCandidateVariant(currentLive.promptVariant) });
      const problem = currentAudit.blockers[0] ?? (mode === "compare" ? currentCompare.errors[0] : undefined);
      if (problem || !runItems.length) {
        toast.error(problem ?? "Pas assez de questions complètes");
        return;
      }
      const currentConfigs = mode === "compare" ? currentCompare.configs : buildOfatConfigs(currentLive, selection);
      const cost = estimateEvalRun(runItems.length, currentConfigs, EVAL_REPEATS, judgeModel);
      const agreed = await confirm({
        title: `Lancer ${cost.turns} tours ?`,
        text: `Environ ${cost.llmCalls} appels à des modèles payants, environ ${dollars(cost.estimatedCostUsd)}. ${cost.configs} configurations, ${cost.items} questions, ${cost.repeats} passages, juge ${judgeModel}.`,
        action: "Lancer le test",
      });
      if (!agreed) return;
      const corpus = { databaseId: savedNotionId, items: runItems.length, syncedAt: runItems.reduce((latest, item) => (item.synced_at > latest ? item.synced_at : latest), "") };
      setPreparing(false);
      await launch({ ...currentLive, scoreWeights: weights, corpus } as EvalLiveSnapshot, currentConfigs, runItems, cost);
    } catch (error) {
      toast.error(`Test impossible : ${messageOf(error)}`);
    } finally {
      busy.current = false;
      setPreparing(false);
    }
  }

  async function handleResume(run: EvalRun) {
    if (guards.current) return guardedResume(run, guards.current);
    const stored = run.ofat_config as StoredRunConfig | null;
    const nextConfigs = stored?.configs?.length ? stored.configs : configs;
    const existing = await fetchEvalResults(run.id);
    setResults(existing);
    setActiveRun(run);
    await executeRun(run, nextConfigs, existing, usableItemsFor(stored?.characterFilter ?? "all"));
  }

  async function guardedResume(listed: EvalRun, { confirm }: GuardedEvalJudge) {
    if (busy.current) return;
    busy.current = true;
    setPreparing(true);
    try {
      const [nextRuns, nextItems, existing] = await Promise.all([fetchEvalRuns(), fetchEvalItems(), fetchEvalResults(listed.id)]);
      setRuns(nextRuns);
      setItems(nextItems);
      const run = nextRuns.find(({ id }) => id === listed.id) ?? listed;
      const stored = run.ofat_config as StoredRunConfig | null;
      const problem = run.status !== "paused" && run.status !== "failed" ? "ce test a déjà repris ou s’est terminé ailleurs"
        : !stored?.configs?.length ? "ses configurations n’ont pas été enregistrées"
          : existing.length >= EVAL_RESULTS_READ_MAX ? "il a trop de résultats pour savoir ce qui reste à jouer" : null;
      if (problem || !stored?.configs) {
        toast.error(`Reprise impossible : ${problem}.`);
        return;
      }
      const runItems = selectRunnableEvalItems(nextItems, stored.characterFilter ?? "all");
      const queue = listEvalWorkItems(stored.configs, runItems, run.repeats, new Set(existing.map(resultWorkKey)));
      const cost = stored.configs.reduce((sum, config) => {
        const left = queue.filter((work) => work.config === config).length;
        const part = estimateEvalRun(left, [config], 1, run.judge_model);
        return { calls: sum.calls + part.llmCalls, usd: sum.usd + part.estimatedCostUsd };
      }, { calls: 0, usd: 0 });
      const agreed = await confirm({
        title: `Reprendre le test : encore ${queue.length} tour${queue.length > 1 ? "s" : ""} ?`,
        text: `Environ ${cost.calls} appels à des modèles payants, environ ${dollars(cost.usd)}. Les ${existing.length} réponses déjà notées sont gardées. Juge ${run.judge_model}.`,
        action: "Reprendre",
      });
      if (!agreed) return;
      resultsTurn.current += 1;
      setResults(existing);
      setActiveRun(run);
      setDrillLabel(null);
      setResultsState({ loading: false, error: null });
      setPreparing(false);
      await executeRun(run, stored.configs, existing, runItems);
    } catch (error) {
      toast.error(`Reprise impossible : ${messageOf(error)}`);
    } finally {
      busy.current = false;
      setPreparing(false);
    }
  }

  function handlePause() {
    pauseRef.current = true;
    abortRef.current?.abort();
  }

  function exportRun() {
    const blob = new Blob([JSON.stringify({ run: activeRun, weights, results, analysis, comparison }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `eval-judge-${activeRun?.id ?? "run"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const progress = activeRun && activeRun.total_turns > 0
    ? Math.round((results.length / activeRun.total_turns) * 100)
    : 0;

  return {
    ready, loading, readError, reload,
    notionId, setNotionId, savedNotionId, notionIdDirty, notionIdBlocked, handleSaveNotionId,
    items, audit, lastSyncAt, syncing, handleSync,
    mode, setMode, characterFilter, setCharacterFilter,
    live, liveModelLabel: liveCatalogModel?.label ?? live.model, judgeModels, evalMaxModels,
    reference, setReference, candidate, setCandidate, compareErrors: compare.errors, compareBlocked,
    extraModels, setExtraModels, toggles, setToggles, judgeModel, setJudgeModel, estimate,
    preparing, running, progress, progressLabel, handleStart, handlePause, handleResume,
    weights, setWeights, savedWeights, weightsDirty, savingWeights, handleSaveWeights,
    runs, activeRun, loadRun, results, resultsState, analysis, comparison, drillLabel, setDrillLabel, exportRun,
  };
}
