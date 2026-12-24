import { useState } from "react";
import type { StoredRunConfig } from "@/components/admin/evalJudge/useEvalJudge";
import { useEvalJudge, type NotionIdDraft } from "@/components/admin/evalJudge/useEvalJudge";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { EVAL_NOTION_SETTING_KEY } from "@/services/evalJudgePipeline";
import { EVAL_SCORE_CRITERIA, EVAL_SCORE_WEIGHTS_KEY, type EvalScoreWeights } from "@/services/evalJudgeScoring";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { dateTime, many } from "../sessions/sessionWords";
import { ScoringGrid } from "./ScoringGrid";
import { ScoringQuestions } from "./ScoringQuestions";
import { ScoringResults } from "./ScoringResults";
import { ScoringSetup } from "./ScoringSetup";
import { canResume, runState } from "./scoringWords";
import { tagClass } from "./traceWords";

type Step = "questions" | "setup" | "grid" | "results";

/** A model rates the answers of the characters: are they getting better? */
export default function ScoringPage() {
  const { confirm, dialog } = useConfirm();
  const idNames = useFieldNames();
  const weightNames = useFieldNames();
  const [saveId] = useState(() => changedFieldsSaver<NotionIdDraft>(EVAL_NOTION_SETTING_KEY, idNames));
  const [saveWeights] = useState(() => changedFieldsSaver<EvalScoreWeights>(EVAL_SCORE_WEIGHTS_KEY, weightNames));
  const judge = useEvalJudge({ saveId, saveWeights, confirm, check: checkSettingsReadable });
  const { ready, loading, readError, runs, running, preparing, syncing, activeRun, results, audit, notionId, savedNotionId, weights, savedWeights } = judge;
  const idForm = useSettingForm<NotionIdDraft>({ value: { id: notionId }, saved: { id: savedNotionId }, names: idNames, setValue: (update) => judge.setNotionId((id) => String(update({ id }).id ?? "")) });
  const weightsForm = useSettingForm<EvalScoreWeights>({ value: weights, saved: savedWeights, names: weightNames, setValue: judge.setWeights });
  const [chosen, setStep] = useState<Step | null>(null);
  const step = chosen ?? (runs.length ? "results" : "questions");

  const steps: Array<[Step, string, string]> = [
    ["questions", "Vérifier les questions", `${audit.usable} testables sur ${audit.total}`],
    ["setup", "Choisir ce qui est testé", judge.mode === "compare" ? "Référence contre candidat" : "Un levier à la fois"],
    ["grid", "Régler la grille", `${EVAL_SCORE_CRITERIA.length} critères${judge.weightsDirty ? ", modifiée" : ""}`],
    ["results", "Lire les résultats", activeRun ? `Test du ${dateTime(activeRun.created_at)}` : "Aucun test"],
  ];

  return (
    <div className="adm2-stack" data-testid="scoring-page">
      {dialog}
      <ChangesInBar form={idForm} disabled={!ready} />
      <ChangesInBar form={weightsForm} disabled={!ready} />
      <div className="adm2-card-head">
        <h2>Les réponses sont-elles meilleures ?</h2>
        <HelpTip subject="Notation">Un modèle, le juge, note les réponses de Max et d’Emma à des questions écrites dans Notion. Il sert à comparer deux réglages avant de les adopter. Ce n’est pas l’avis d’un joueur.</HelpTip>
        <button type="button" className="adm2-button adm2-button-quiet adm2-push" disabled={loading || running} onClick={() => void judge.reload()}>{loading ? "Lecture…" : "Rafraîchir"}</button>
      </div>
      {readError ? <div className="adm2-notice adm2-notice-bad" role="alert"><strong>Lecture impossible</strong> {readError}. {ready ? "Ce qui est affiché date de la lecture précédente." : "Rien n’est affiché."} <button type="button" className="adm2-button" onClick={() => void judge.reload()}>Réessayer</button></div> : null}
      {!ready && !readError ? <p className="adm2-help" role="status">Lecture des questions, des tests et de la grille…</p> : null}

      {ready ? <>
        {running ? (
          <section className="adm2-card" aria-label="Test en cours">
            <div className="adm2-card-head"><h2>Test en cours</h2><strong>{results.length} sur {activeRun?.total_turns ?? 0}</strong><button type="button" className="adm2-button adm2-push" onClick={judge.handlePause}>Pause</button></div>
            <div className="adm2-track" role="progressbar" aria-label="Avancement du test" aria-valuemin={0} aria-valuemax={100} aria-valuenow={judge.progress}><i style={{ width: `${judge.progress}%`, background: "var(--adm2-s1)" }} /></div>
            <p className="adm2-help">{judge.progressLabel}</p>
            <p className="adm2-help">Le test tourne dans cette page : la quitter le met en pause. Avant de fermer le navigateur, cliquez sur Pause : sinon il ne pourra pas reprendre.</p>
          </section>
        ) : null}
        <nav className="adm2-steps" aria-label="Étapes">
          {steps.map(([id, name, state], index) => (
            <button key={id} type="button" className="adm2-block" aria-pressed={step === id} onClick={() => setStep(id)}><b>{index + 1}. {name}</b><small>{state}</small></button>
          ))}
        </nav>
        {step === "questions" ? <ScoringQuestions judge={judge} idForm={idForm} />
          : step === "setup" ? <ScoringSetup judge={judge} />
            : step === "grid" ? <ScoringGrid judge={judge} form={weightsForm} />
              : <ScoringResults judge={judge} toSetup={() => setStep("setup")} />}

        <section className="adm2-card" aria-labelledby="scoring-runs">
          <div className="adm2-card-head"><h2 id="scoring-runs">Tests précédents</h2><span className="adm2-help">les 20 derniers, tous environnements</span></div>
          {!runs.length ? <p className="adm2-help">Aucun test lancé pour l’instant.</p> : (
            <ul className="adm2-trace-memories">{runs.map((run) => {
              const shown = run.id === activeRun?.id;
              const here = shown && running;
              const state = runState(run);
              const mode = (run.ofat_config as StoredRunConfig | null)?.mode;
              return (
                <li key={run.id} className="adm2-trace-run">
                  <div>
                    <span className="adm2-with-tip"><strong>{dateTime(run.created_at)}</strong><span className={tagClass(state.tone)}>{state.text}</span></span>
                    <p className="adm2-help">{mode === "compare" ? "Référence contre candidat · " : mode === "ofat" ? "Un levier à la fois · " : ""}{many(run.total_turns, "tour prévu", "tours prévus")} · juge {run.judge_model}</p>
                    {run.status === "running" && !here ? <p className="adm2-help">Lancé dans une autre page, ou coupé. Dernière activité le {dateTime(run.updated_at)}.</p> : null}
                  </div>
                  <div className="adm2-actions">
                    {canResume(run) ? <button type="button" className="adm2-button" aria-label={`Reprendre le test du ${dateTime(run.created_at)}`} disabled={running || preparing || syncing} onClick={() => void judge.handleResume(run)}>Reprendre</button> : null}
                    <button type="button" className="adm2-button adm2-button-quiet" aria-label={`${shown ? "Affiché" : "Voir"} : test du ${dateTime(run.created_at)}`} disabled={running || (shown && step === "results")} onClick={() => { setStep("results"); if (!shown) void judge.loadRun(run); }}>{shown ? "Affiché" : "Voir"}</button>
                  </div>
                </li>
              );
            })}</ul>
          )}
        </section>
      </> : null}
    </div>
  );
}
