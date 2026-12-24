import { useMemo } from "react";
import { Link } from "react-router-dom";
import { EVAL_RESULTS_READ_MAX, type StoredRunConfig } from "@/components/admin/evalJudge/useEvalJudge";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Stat } from "@/components/adminV2/Stat";
import { adminV2TabPath } from "@/services/adminV2Menu";
import type { EvalResult } from "@/services/evalJudgePipeline";
import { EVAL_SCORE_CRITERIA, scoreOfResult, type EvalScoreWeights } from "@/services/evalJudgeScoring";
import { dateTime, many } from "../sessions/sessionWords";
import { FACTORS, PLACES, categoryName, criterionCounts, decimal, plain, runState, scored, signed, type Judge } from "./scoringWords";
import { tagClass, type Tag } from "./traceWords";

const CRITERION = new Map(EVAL_SCORE_CRITERIA.map(({ key, label }) => [key, label]));
const LEVELS: Record<string, Tag> = { good: { text: "Mieux", tone: "ok" }, warn: { text: "À regarder", tone: "watch" }, neutral: { text: "Sans suite" } };
const deltaTone = (delta: number | null, from: number): Tag["tone"] => (delta === null || Math.abs(delta) < from ? undefined : delta > 0 ? "ok" : "bad");
const Delta = ({ value, from }: { value: number | null; from: number }) => <span className={tagClass(deltaTone(value, from))}>{signed(value)}</span>;

/** Step 4: is the change better, and what to do about it. */
export function ScoringResults({ judge, toSetup }: { judge: Judge; toSetup: () => void }) {
  const { activeRun, results, resultsState, analysis, comparison, weights, items } = judge;
  const missing = useMemo(() => new Set(results.filter((row) => !items.some(({ id }) => id === row.item_id)).map((row) => row.item_id)).size, [items, results]);
  if (!activeRun) {
    return <section className="adm2-card" data-testid="scoring-results"><h2>Résultats</h2><p>Pas encore de résultats. <button type="button" className="adm2-button" onClick={toSetup}>Préparer un test</button></p></section>;
  }
  const notes = scored(results, weights);
  const state = runState(activeRun);
  const baseline = activeRun.baseline as { scoreWeights?: EvalScoreWeights } | null;
  const gridThen = baseline?.scoreWeights;
  const gridChanged = gridThen && EVAL_SCORE_CRITERIA.some(({ key }) => gridThen[key] !== undefined && gridThen[key] !== weights[key]);
  return (
    <div className="adm2-stack" data-testid="scoring-results">
      <section className="adm2-card adm2-stack adm2-trace-narrow" aria-labelledby="scoring-run">
        <div className="adm2-card-head">
          <h2 id="scoring-run">Test du {dateTime(activeRun.created_at)}</h2>
          <span className={tagClass(state.tone)}>{state.text}</span>
          <button type="button" className="adm2-button adm2-push" disabled={resultsState.loading || Boolean(resultsState.error)} onClick={judge.exportRun}>Export JSON</button>
        </div>
        {resultsState.loading ? <p className="adm2-help" role="status">Lecture des résultats…</p>
          : resultsState.error ? <div className="adm2-notice adm2-notice-bad" role="alert"><strong>Résultats illisibles</strong> {resultsState.error} <button type="button" className="adm2-button" onClick={() => void judge.loadRun(activeRun)}>Réessayer</button></div>
            : <>
              <p>{many(notes, "réponse notée", "réponses notées")} sur {many(activeRun.total_turns, "tour prévu", "tours prévus")}, juge <span className="adm2-mono">{activeRun.judge_model}</span>.
                {results.length > notes ? ` ${many(results.length - notes, "réponse sans note", "réponses sans note")}, hors des moyennes.` : ""}</p>
              {activeRun.error_message && (activeRun.status === "failed" || activeRun.status === "paused") ? <p className="adm2-notice">{activeRun.error_message}</p> : null}
              {results.length >= EVAL_RESULTS_READ_MAX ? <p className="adm2-notice">Au moins {EVAL_RESULTS_READ_MAX} résultats : seuls les premiers sont lus, les moyennes portent sur eux.</p> : null}
              {missing ? <p className="adm2-help">{many(missing, "question n’est plus dans la base : son", "questions ne sont plus dans la base : leur")} identifiant est affiché.</p> : null}
              {gridChanged || judge.weightsDirty ? <p className="adm2-notice">{judge.weightsDirty ? "Notes calculées avec la grille en cours de modification, pas encore enregistrée." : "La grille a changé depuis ce test : les notes sont recalculées avec la grille actuelle."}</p> : null}
              <RunSettings judge={judge} />
            </>}
      </section>
      {resultsState.loading || resultsState.error ? null : !analysis.ranked.length ? <p className="adm2-card">Aucune réponse notée dans ce test.</p> : <>
        {comparison ? <Comparison judge={judge} comparison={comparison} /> : null}
        <section className="adm2-card" aria-labelledby="scoring-advice">
          <h2 id="scoring-advice">Recommandations</h2>
          <ul className="adm2-trace-memories">{analysis.recommendations.map(({ level, text, where }) => {
            const tag = LEVELS[level];
            const place = where ? PLACES[where] : null;
            return (
              <li key={text}>
                <span><span className={tagClass(tag.tone)}>{tag.text}</span> {plain(text)}</span>
                {place ? <span className="adm2-help">Où appliquer : <Link className="adm2-goto" to={adminV2TabPath(place.tab)}>{place.name}</Link>{place.more}</span> : where ? <span className="adm2-help">Où appliquer : {where}</span> : null}
              </li>
            );
          })}</ul>
        </section>
        <Ranking judge={judge} />
        <div className="adm2-trace-pair">
          <Weak title="Points faibles par critère" out={5} low={3.5} rows={[...analysis.byCriterion].sort((a, b) => a.mean - b.mean).map((row) => ({ name: row.label, mean: row.mean, n: row.n }))} />
          <Weak title="Points faibles par catégorie" out={10} low={6} rows={analysis.byCategory.map((row) => ({ name: categoryName(row.category), mean: row.mean, n: row.n }))} />
        </div>
      </>}
    </div>
  );
}

/** What the test was computed with, as it was kept with it. */
function RunSettings({ judge }: { judge: Judge }) {
  const run = judge.activeRun!;
  const { configs = [], mode, characterFilter } = (run.ofat_config ?? {}) as StoredRunConfig;
  const corpus = (run.baseline as { corpus?: { databaseId?: string; items?: number; syncedAt?: string } } | null)?.corpus;
  return (
    <Fold title="Réglages et questions de ce test" note={many(configs.length, "configuration")}>
      <p className="adm2-help">
        {mode === "compare" ? "Référence contre candidat" : "Un levier à la fois"}, {characterFilter === "max" ? "Max seulement" : characterFilter === "emma" ? "Emma seulement" : "Max et Emma"}, {many(run.repeats, "passage")} par question. {corpus
          ? <>{many(corpus.items ?? 0, "question")} de la base <span className="adm2-mono">{corpus.databaseId || "inconnue"}</span>, importées le {dateTime(corpus.syncedAt || null)}.</>
          : "La base de questions n’a pas été notée avec ce test."}
        {judge.lastSyncAt && judge.lastSyncAt > run.created_at ? " Questions importées de nouveau depuis : leur texte a pu changer." : ""}
      </p>
      {configs.length ? (
        <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Configurations de ce test">
          <table className="adm2-table">
            <thead><tr><th>Configuration</th><th>Modèle</th><th className="adm2-number">Température</th><th className="adm2-number">Souvenirs (k)</th><th>Variante de prompt</th></tr></thead>
            <tbody>{configs.map((config) => <tr key={config.label}><td>{config.label}</td><td className="adm2-mono">{config.model}</td><td className="adm2-number">{decimal(config.temperature, 1)}</td><td className="adm2-number">{config.ragTopK}</td><td>{config.promptVariant}</td></tr>)}</tbody>
          </table>
        </div>
      ) : <p>Les configurations de ce test n’ont pas été gardées.</p>}
    </Fold>
  );
}

function Comparison({ judge, comparison }: { judge: Judge; comparison: NonNullable<Judge["comparison"]> }) {
  const { results, weights } = judge;
  const { overall, verdict } = comparison;
  const reference = results.filter((row) => row.factor === "baseline");
  const candidate = results.filter((row) => row.factor === "candidate");
  const before = criterionCounts(reference);
  const after = criterionCounts(candidate);
  const onItem = (rows: EvalResult[], id: string) => scored(rows.filter((row) => row.item_id === id), weights);
  const itemsOf = new Map(comparison.byItem.map((row) => [row.itemId, row.character]));
  const onCharacter = (rows: EvalResult[], name: string) => scored(rows.filter((row) => itemsOf.get(row.item_id) === name), weights);
  const answers = (count: number) => many(count, "réponse");
  return (
    <section className="adm2-card adm2-stack adm2-trace-narrow" aria-labelledby="scoring-compare">
      <div>
        <div className="adm2-card-head"><h2 id="scoring-compare">Référence contre candidat</h2><HelpTip subject="Référence contre candidat">Écart : candidat moins référence. Positif, le candidat joue mieux. Le bruit est l’écart habituel entre les passages d’une même question.</HelpTip></div>
        <p className="adm2-help">{comparison.referenceLabel} → {comparison.candidateLabel}</p>
        <p className="adm2-headline">{plain(verdict.text)}</p>
      </div>
      <div className="adm2-stats">
        <Stat label="Référence" value={overall.reference === null ? null : decimal(overall.reference)} unit="/10" detail={`sur ${answers(overall.referenceN)}`} />
        <Stat label="Candidat" value={overall.candidate === null ? null : decimal(overall.candidate)} unit="/10" detail={`sur ${answers(overall.candidateN)}`} />
        <Stat label="Écart" value={overall.delta === null ? null : signed(overall.delta)} unit="point" />
        <Stat label="Bruit entre passages" value={`± ${decimal(overall.repeatSpread)}`} />
      </div>
      {comparison.byCharacter.length > 1 ? (
        <ul className="adm2-trace-links">{comparison.byCharacter.map((row) => (
          <li key={row.character}><strong>{row.character}</strong> : {decimal(row.reference)} → {decimal(row.candidate)} <Delta value={row.delta} from={0.15} /> <span className="adm2-help">sur {onCharacter(reference, row.character)} et {onCharacter(candidate, row.character)} réponses</span></li>
        ))}</ul>
      ) : null}
      <div>
        <h3>Écart par critère, sur 5</h3>
        <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Écart par critère">
          <table className="adm2-table">
            <thead><tr><th>Critère</th><th className="adm2-number">Référence</th><th className="adm2-number">Candidat</th><th className="adm2-number">Écart</th><th className="adm2-number">Réponses</th></tr></thead>
            <tbody>{comparison.byCriterion.map((row) => <tr key={row.key}><td>{row.label}</td><td className="adm2-number">{decimal(row.reference)}</td><td className="adm2-number">{decimal(row.candidate)}</td><td className="adm2-number"><Delta value={row.delta} from={0.25} /></td><td className="adm2-number">{before.get(row.key) ?? 0} et {after.get(row.key) ?? 0}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <div>
        <h3>Écart par question, sur 10, les pires d’abord</h3>
        <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Écart par question">
          <table className="adm2-table">
            <thead><tr><th>Question</th><th>Personnage</th><th className="adm2-number">Référence</th><th className="adm2-number">Candidat</th><th className="adm2-number">Écart</th><th className="adm2-number">Réponses</th><th>Critères qui bougent</th></tr></thead>
            <tbody>{comparison.byItem.map((row) => {
              const moving = row.criteria.filter(({ delta }) => Math.abs(delta) >= 0.5).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
              return (
                <tr key={row.itemId}>
                  <td className="adm2-trace-question">{row.question}</td><td>{row.character === "?" ? "inconnu" : row.character}</td>
                  <td className="adm2-number">{decimal(row.reference)}</td><td className="adm2-number">{decimal(row.candidate)}</td><td className="adm2-number"><Delta value={row.delta} from={0.3} /></td>
                  <td className="adm2-number">{onItem(reference, row.itemId)} et {onItem(candidate, row.itemId)}</td>
                  <td className="adm2-help">{moving.length ? moving.map(({ key, delta }) => `${CRITERION.get(key)} ${signed(delta, 1)}`).join(", ") : "—"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Ranking({ judge }: { judge: Judge }) {
  const { analysis, drillLabel, setDrillLabel } = judge;
  return (
    <section className="adm2-card adm2-stack adm2-trace-narrow" aria-labelledby="scoring-ranking">
      <div className="adm2-card-head"><h2 id="scoring-ranking">Classement des configurations</h2><HelpTip subject="Classement">Instable : les passages d’une même question varient trop pour conclure. Prix : entrée plus sortie, en dollars par million de tokens, au catalogue.</HelpTip></div>
      <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Classement des configurations">
        <table className="adm2-table">
          <thead><tr><th>Configuration</th><th>Levier</th><th className="adm2-number">Note /10</th><th className="adm2-number">Réponses</th><th className="adm2-number">Écart avec l’actuel</th><th className="adm2-number">Écart entre passages</th><th className="adm2-number">Durée médiane</th><th className="adm2-number">Prix $/M</th><th><span className="adm2-only-read">Détail</span></th></tr></thead>
          <tbody>{analysis.ranked.map((row) => (
            <tr key={row.label}>
              <td>{row.label}{row.reliable ? null : <> <span className="adm2-tag adm2-tag-watch">instable</span></>}</td>
              <td>{FACTORS[row.factor] ?? row.factor}</td>
              <td className="adm2-number">{decimal(row.mean)}</td>
              <td className="adm2-number">{row.n}</td>
              <td className="adm2-number">{row.factor === "baseline" ? "—" : <Delta value={row.delta} from={0.15} />}</td>
              <td className="adm2-number">± {decimal(row.stddev)}</td>
              <td className="adm2-number">{row.medianLatencyMs === null ? "—" : `${Math.round(row.medianLatencyMs).toLocaleString("fr-CH")} ms`}</td>
              <td className="adm2-number">{decimal(row.costPerMillion)}</td>
              <td><button type="button" className="adm2-button adm2-button-quiet" aria-expanded={drillLabel === row.label} aria-label={`Détail : ${row.label}`} onClick={() => setDrillLabel(drillLabel === row.label ? null : row.label)}>Détail</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {drillLabel ? <Detail judge={judge} label={drillLabel} /> : null}
    </section>
  );
}

/** Every answer of one configuration, grouped by question, with what the judge said. */
function Detail({ judge, label }: { judge: Judge; label: string }) {
  const groups = new Map<string, EvalResult[]>();
  for (const row of judge.results) if (row.config_label === label) groups.set(row.item_id, [...(groups.get(row.item_id) ?? []), row]);
  return (
    <section aria-label={`Réponses de ${label}`}>
      <div className="adm2-card-head"><h3>Réponses de {label}</h3><button type="button" className="adm2-button adm2-button-quiet adm2-push" onClick={() => judge.setDrillLabel(null)}>Fermer</button></div>
      {[...groups].map(([id, rows]) => {
        const item = judge.items.find((one) => one.id === id);
        return (
          <div key={id} className="adm2-trace-answers">
            <h4>{item?.question ?? id} <span className="adm2-help">{item?.character_name || "personnage inconnu"}</span></h4>
            <ol className="adm2-lat-talk">{[...rows].sort((a, b) => a.repeat_index - b.repeat_index).map((row) => (
              <li key={row.id}>
                <span className="adm2-help">Passage {row.repeat_index} · {((note) => (note === null ? "sans note" : `${decimal(note)}/10`))(scoreOfResult(row, judge.weights))}</span>
                <p>{row.max_response || "Aucune réponse."}</p>
                <p className="adm2-help">{(row.judge_json as { rationale?: string } | null)?.rationale || row.error_message || ""}</p>
              </li>
            ))}</ol>
          </div>
        );
      })}
    </section>
  );
}

function Weak({ title, out, low, rows }: { title: string; out: number; low: number; rows: Array<{ name: string; mean: number; n: number }> }) {
  return (
    <section className="adm2-card">
      <h2>{title}</h2>
      <p className="adm2-help">Sur {out}, toutes configurations ensemble. En ambre : sous {decimal(low, 1)}.</p>
      <ul className="adm2-bars adm2-trace-bars">{rows.map(({ name, mean, n }) => (
        <li key={name}>
          <span>{name}<span className="adm2-help">{many(n, "réponse")}</span></span>
          <span className="adm2-track" aria-hidden><i style={{ width: `${(mean / out) * 100}%`, background: mean < low ? "var(--adm2-amber)" : "var(--adm2-s1)" }} /></span>
          <span className="adm2-bars-value">{decimal(mean)}</span>
        </li>
      ))}</ul>
    </section>
  );
}
