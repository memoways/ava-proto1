import { useId } from "react";
import { Link } from "react-router-dom";
import type { CompareSideState, EvalRunMode, LeverToggles } from "@/components/admin/evalJudge/evalJudgeTypes";
import { Segments } from "@/components/adminV2/Segments";
import { SelectInput } from "@/components/adminV2/SettingField";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { EVAL_PROMPT_VARIANTS, type EvalLiveSnapshot, type EvalPromptVariant } from "@/services/evalJudgePipeline";
import type { EvalCharacterFilter } from "@/services/evalJudgeRunner";
import { decimal, plain, type Judge } from "./scoringWords";

const USED: Array<[string, (live: EvalLiveSnapshot, model: string) => string, "llm" | "rag"]> = [
  ["Modèle du personnage", (_live, model) => model, "llm"],
  ["Température", (live) => String(live.temperature).replace(".", ","), "llm"],
  ["Top-p", (live) => String(live.topP).replace(".", ","), "llm"],
  ["Tokens max", (live) => String(live.maxTokens), "llm"],
  ["Variante de prompt", (live) => live.promptVariant, "rag"],
  ["Souvenirs retenus (k)", (live) => String(live.ragTopK), "rag"],
  ["Seuil de ressemblance", (live) => String(live.ragThreshold).replace(".", ","), "rag"],
  ["Tri des souvenirs", (live) => (live.ragRerank ? `activé (${live.ragRerankModel})` : "désactivé"), "rag"],
];
const PLACE = { llm: "Modèles", rag: "Mémoire" };
const VARIANTS: Array<[keyof LeverToggles, string, string]> = [
  ["tempZero", "Température 0", "Des réponses plus stables sont-elles mieux notées ?"],
  ["tempHigh", "Température 0,8", "Plus de liberté rend-elle la voix du personnage plus juste ?"],
  ["ragConservative", "RAG conservateur (moins de souvenirs)", "Moins de contexte réduit-il les hors-sujet ?"],
  ["ragGenerous", "RAG généreux (plus de souvenirs)", "Plus de contexte améliore-t-il les questions sur l’histoire ?"],
];

function Side({ title, help, live, value, onChange }: { title: string; help: string; live: EvalPromptVariant; value: CompareSideState; onChange: (next: CompareSideState) => void }) {
  const id = useId();
  return (
    <fieldset className="adm2-trace-side">
      <legend>{title}</legend>
      <p className="adm2-help">{help}</p>
      <label htmlFor={`${id}-variant`}>Variante de prompt</label>
      <SelectInput id={`${id}-variant`} value={value.variant} options={EVAL_PROMPT_VARIANTS.map((variant) => ({ value: variant, label: `${variant}${variant === live ? " (actuelle)" : ""}` }))} onChange={(variant) => onChange({ ...value, variant: variant as EvalPromptVariant })} />
      <label htmlFor={`${id}-json`}>Instantané de réglages (JSON, facultatif)</label>
      <textarea id={`${id}-json`} className="adm2-input adm2-input-full adm2-mono" rows={3} placeholder={'{"temperature": 0.7, "ragTopK": 6}'} value={value.snapshotJson} onChange={(event) => onChange({ ...value, snapshotJson: event.target.value })} />
    </fieldset>
  );
}

/** Step 2: what is played, against what, and what it costs. */
export function ScoringSetup({ judge }: { judge: Judge }) {
  const { mode, live, estimate, audit, compareErrors, compareBlocked, running, preparing, syncing, extraModels, activeRun } = judge;
  const characters = useId();
  const judgeId = useId();
  const minutes = Math.max(1, Math.round((estimate.turns * 12) / 60));
  const blocked = audit.blockers[0] ? plain(audit.blockers[0]) : compareBlocked ? `Instantané invalide : ${compareErrors.join(" ; ")}` : null;
  return (
    <div className="adm2-stack" data-testid="scoring-setup">
      <section className="adm2-card adm2-stack" aria-labelledby="scoring-what">
        <div>
          <h2 id="scoring-what">Ce qui est comparé</h2>
          <p className="adm2-help">Le test rejoue la vraie chaîne en texte, sans voix : souvenirs, personnage, Game Master. Chaque question est jouée {estimate.repeats} fois, sans mémoire entre les questions.</p>
        </div>
        <Segments<EvalRunMode> label="Comparaison" value={mode} onChange={judge.setMode} options={[{ value: "compare", label: "Référence contre candidat" }, { value: "ofat", label: "Un levier à la fois" }]} />
        <div>
          <label htmlFor={characters}>Personnages testés</label>
          <div><SelectInput id={characters} value={judge.characterFilter} options={[{ value: "all", label: "Max et Emma" }, { value: "max", label: "Max seulement" }, { value: "emma", label: "Emma seulement" }]} onChange={(value) => judge.setCharacterFilter(value as EvalCharacterFilter)} /></div>
        </div>
        {mode === "compare" ? (
          <div>
            <div className="adm2-trace-pair">
              <Side title="Référence" help="Ce qui joue aujourd’hui." live={live.promptVariant} value={judge.reference} onChange={judge.setReference} />
              <Side title="Candidat" help="Ce qu’on veut essayer." live={live.promptVariant} value={judge.candidate} onChange={judge.setCandidate} />
            </div>
            <p className="adm2-help">Pour ce test seulement : rien n’est écrit dans les réglages. Clés acceptées dans le JSON : model, temperature, topP, maxTokens, ragTopK, ragRetrieveK, ragRerank, ragThreshold, promptVariant.</p>
          </div>
        ) : (
          <div className="adm2-trace-pair">
            <fieldset className="adm2-trace-side">
              <legend>Modèles du personnage à comparer</legend>
              <label className="adm2-check"><input type="checkbox" checked disabled />{judge.liveModelLabel} (référence actuelle)</label>
              {judge.evalMaxModels.map((model) => (
                <label key={model.id} className="adm2-check">
                  <input type="checkbox" checked={extraModels.includes(model.id)} onChange={(event) => judge.setExtraModels(event.target.checked ? [...extraModels, model.id] : extraModels.filter((id) => id !== model.id))} />
                  <span>{model.label} <span className="adm2-help adm2-mono">{model.id}</span></span>
                </label>
              ))}
            </fieldset>
            <fieldset className="adm2-trace-side">
              <legend>Autres variantes à comparer</legend>
              {VARIANTS.map(([key, name, why]) => (
                <label key={key} className="adm2-check">
                  <input type="checkbox" checked={judge.toggles[key]} onChange={(event) => judge.setToggles({ ...judge.toggles, [key]: event.target.checked })} />
                  <span>{name}<span className="adm2-help adm2-trace-why">{why}</span></span>
                </label>
              ))}
            </fieldset>
          </div>
        )}
      </section>

      <div className="adm2-split">
        <section className="adm2-card" aria-labelledby="scoring-used">
          <h2 id="scoring-used">Réglages utilisés par le test</h2>
          <p className="adm2-help">Ceux de cet environnement, relus au lancement.</p>
          <dl className="adm2-quest-facts">{USED.map(([name, value, tab]) => (
            <div key={name}><dt>{name}</dt><dd className="adm2-line"><span>{value(live, judge.liveModelLabel)}</span><Link className="adm2-goto" aria-label={`Modifier : ${name}, dans ${PLACE[tab]}`} to={adminV2TabPath(tab)}>{PLACE[tab]}</Link></dd></div>
          ))}</dl>
        </section>
        <section className="adm2-card adm2-stack" aria-labelledby="scoring-start">
          <h2 id="scoring-start">Lancer</h2>
          <div>
            <label htmlFor={judgeId}>Modèle juge (température 0)</label>
            <div className="adm2-trace-select"><SelectInput id={judgeId} value={judge.judgeModel} options={judge.judgeModels.map(({ id, label }) => ({ value: id, label }))} onChange={(id) => judge.setJudgeModel(String(id))} /></div>
            <p className="adm2-help">Il ne joue pas : il note la réponse contre la réponse visée et la fiche.</p>
          </div>
          <div>
            <p className="adm2-headline">{estimate.turns} tours, environ {decimal(estimate.estimatedCostUsd)} $</p>
            <p className="adm2-help">{estimate.configs} configurations × {estimate.items} questions × {estimate.repeats} passages. Environ {estimate.llmCalls} appels à des modèles payants, environ {minutes} min.</p>
          </div>
          {blocked ? <p className="adm2-notice" role="status">{blocked}</p> : null}
          <div className="adm2-actions">
            <button type="button" className="adm2-button adm2-button-main" disabled={running || preparing || syncing || Boolean(blocked) || !estimate.turns} onClick={() => void judge.handleStart()}>{preparing ? "Préparation…" : "Lancer le test"}</button>
            {activeRun && !running && (activeRun.status === "paused" || activeRun.status === "failed") ? <button type="button" className="adm2-button" disabled={preparing || syncing} onClick={() => void judge.handleResume(activeRun)}>Reprendre le test affiché</button> : null}
          </div>
          <p className="adm2-help">Une confirmation rappelle le nombre d’appels et le coût avant le départ.</p>
        </section>
      </div>
    </div>
  );
}
