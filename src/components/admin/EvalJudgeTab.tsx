import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import EvalCorpusPanel from "./evalJudge/EvalCorpusPanel";
import EvalLeversPanel from "./evalJudge/EvalLeversPanel";
import EvalCompareSetup from "./evalJudge/EvalCompareSetup";
import EvalComparisonPanel from "./evalJudge/EvalComparisonPanel";
import EvalResultsPanel from "./evalJudge/EvalResultsPanel";
import EvalScoringPanel from "./evalJudge/EvalScoringPanel";
import { useEvalJudge } from "./evalJudge/useEvalJudge";

export default function EvalJudgeTab() {
  const {
    loading, reload,
    notionId, setNotionId, notionIdDirty, handleSaveNotionId, items, audit, lastSyncAt, syncing, handleSync,
    mode, setMode, characterFilter, setCharacterFilter, live, liveModelLabel, judgeModels, evalMaxModels,
    reference, setReference, candidate, setCandidate, compareErrors, compareBlocked,
    extraModels, setExtraModels, toggles, setToggles, judgeModel, setJudgeModel, estimate,
    running, progress, progressLabel, handleStart, handlePause, handleResume,
    weights, setWeights, weightsDirty, savingWeights, handleSaveWeights,
    runs, activeRun, loadRun, results, analysis, comparison, drillLabel, setDrillLabel, exportRun,
  } = useEvalJudge();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">LLM as judge — banc d’essai des réponses de Max et Emma</h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Quatre étapes : vérifier le corpus Notion, choisir ce qu’on compare, régler la grille de notation, lire les
            résultats. Question type : le prompt candidat fait-il mieux jouer Max et Emma que la référence ? Chaque
            question est jouée trois fois, sans mémoire entre les questions.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Rafraîchir
        </Button>
      </div>

      <EvalCorpusPanel
        notionId={notionId}
        onNotionIdChange={setNotionId}
        notionIdDirty={notionIdDirty}
        onSaveNotionId={() => void handleSaveNotionId()}
        onSync={() => void handleSync()}
        syncing={syncing}
        items={items}
        audit={audit}
        lastSyncAt={lastSyncAt}
      />

      <EvalLeversPanel
        mode={mode}
        onModeChange={setMode}
        compareSetup={(
          <EvalCompareSetup
            liveVariant={live.promptVariant}
            reference={reference}
            candidate={candidate}
            onReferenceChange={setReference}
            onCandidateChange={setCandidate}
            errors={compareErrors}
          />
        )}
        characterFilter={characterFilter}
        onCharacterFilterChange={setCharacterFilter}
        live={live}
        liveModelLabel={liveModelLabel}
        catalog={judgeModels}
        evalModels={evalMaxModels}
        extraModels={extraModels}
        onExtraModelsChange={setExtraModels}
        judgeModel={judgeModel}
        onJudgeModelChange={setJudgeModel}
        toggles={toggles}
        onTogglesChange={setToggles}
        estimate={estimate}
        onStart={() => void handleStart()}
        onPause={handlePause}
        onResume={() => activeRun && void handleResume(activeRun)}
        running={running}
        canResume={Boolean(activeRun && (activeRun.status === "paused" || activeRun.status === "failed"))}
        blocked={!audit.readyToRun || compareBlocked}
        blockedReason={audit.blockers[0] ?? (compareBlocked ? compareErrors[0] : null)}
        progress={progress}
        progressLabel={progressLabel || `${results.length}/${activeRun?.total_turns ?? 0}`}
      />

      {comparison ? <EvalComparisonPanel comparison={comparison} /> : null}

      <EvalScoringPanel
        characterName={characterFilter === "all" ? null : characterFilter === "max" ? "Max" : "Emma"}
        weights={weights}
        onChange={setWeights}
        onSave={() => void handleSaveWeights()}
        saving={savingWeights}
        dirty={weightsDirty}
      />

      <EvalResultsPanel
        analysis={analysis}
        results={results}
        items={items}
        onExport={exportRun}
        canExport={Boolean(activeRun)}
        drillLabel={drillLabel}
        onDrill={setDrillLabel}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tests précédents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {runs.map((run) => (
            <div key={run.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm">
              <button className="text-left" onClick={() => void loadRun(run)}>
                {new Date(run.created_at).toLocaleString("fr-CH")} · {run.status} · juge {run.judge_model}
              </button>
              {run.status === "paused" || run.status === "failed" ? (
                <Button size="sm" variant="outline" onClick={() => void handleResume(run)} disabled={running}>
                  Reprendre
                </Button>
              ) : null}
            </div>
          ))}
          {runs.length === 0 ? <p className="text-sm text-muted-foreground">Aucun test lancé pour l’instant.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
