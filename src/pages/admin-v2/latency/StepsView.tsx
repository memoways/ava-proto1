import { useMemo, useState } from "react";
import {
  analyzeStep, barLayout, computeBaselines, fmtMs, PLAYER_WAIT_STEPS, serviceLatency, SEVERITY_RANK, stepAvailability, TARGET_MS,
  type SessionWaitRow, type StepBaselines, type waitSummary,
} from "@/components/admin/latencyBlocking/latencyMath";
import type { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { RAG_DEGRADED_MODE_DEADLINE_MS } from "@/config/experienceRuntime";
import { serviceBlocker, STEP_BUDGET_MS, type TurnTiming } from "@/services/latencyBlockingAnalysis";
import { getPipelineServiceLatency, type LatencySegmentKey } from "@/services/latencySegments";
import type { ConversationPipelineTimings } from "@/types";
import { known, STEP_COLORS, stepName, words } from "./latencyWords";

type Latency = ReturnType<typeof useLatencyBlocking>;
type Summary = ReturnType<typeof waitSummary>;
/** One piece of one bar: the average of a session, or one of its turns. */
interface Piece { row: string; turn: number | null; key: LatencySegmentKey }

const SEVERITY_TAG = { ok: "ok", high: "watch", critical: "bad" } as const;
const SEVERITIES = [["all", "Toutes"], ["high", "Élevée et plus"], ["critical", "Critique uniquement"]] as const;

export function StepsView({ latency, rows, summary }: { latency: Latency; rows: SessionWaitRow[]; summary: Summary }) {
  const { comparison, minSeverity, setMinSeverity, showRelative, setShowRelative, expandedIds, toggleExpanded } = latency;
  const { allTurns, observedTurns, estimatedCount, legacyAmbiguousTtsCount, legacyAmbiguousGamilabSttCount, scaleMax, avgTotal } = summary;
  const baselines = useMemo(() => computeBaselines(allTurns), [allTurns]);
  const [piece, setPiece] = useState<Piece | null>(null);
  const bar = { scaleMax, baselines, minSeverity, piece, setPiece };
  const shares = comparison ? PLAYER_WAIT_STEPS.flatMap(({ key }) => {
    const value = serviceLatency(comparison.avg, key) ?? 0;
    return value > 0 ? [{ key, percent: (value / avgTotal) * 100 }] : [];
  }) : [];
  return (
    <div className="adm2-stack">
      <div className="adm2-filters">
        <label><span>Sévérité minimale</span>
          <select className="adm2-input" value={minSeverity} onChange={(event) => setMinSeverity(event.target.value as Latency["minSeverity"])}>
            {SEVERITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="adm2-check"><input type="checkbox" checked={showRelative} onChange={(event) => setShowRelative(event.target.checked)} />Répartition relative</label>
        <p className="adm2-help">
          Cliquez un morceau pour l’analyser.
          <HelpTip subject="Attente et durées des services">
            Le trait clair marque l’attente, le trait rouge la cible de {TARGET_MS / 1000} s, la ligne fine l’écart entre le tour le plus court et le plus long. Les morceaux cumulent les durées des services, qui peuvent se chevaucher. La vidéo inclut la voix du fournisseur : son démarrage est une estimation logicielle, pas une mesure physique. En secours, l’attente vidéo et la voix locale sont séparées sans augmenter le total observé.
          </HelpTip>
        </p>
      </div>
      <ul className="adm2-lat-legend" aria-label="Légende">
        {shares.map(({ key }) => <li key={key}><i style={{ background: STEP_COLORS[key] }} aria-hidden />{stepName(key)}</li>)}
        <li><i className="adm2-lat-key-wait" aria-hidden />Attente</li>
        <li><i className="adm2-lat-key-target" aria-hidden />Cible {TARGET_MS / 1000} s</li>
      </ul>
      <ul className="adm2-lat-rows">
        {rows.map((row) => {
          const open = expandedIds.has(row.id);
          const spread = row.dispersion && row.dispersion.n >= 2 ? `min ${fmtMs(row.dispersion.min)} · max ${fmtMs(row.dispersion.max)} · σ ${fmtMs(row.dispersion.stddev)}` : "";
          return (
            <li key={row.id}>
              <Bar {...bar} row={row} turn={null} values={row.avg} turns={row.turns ?? []} title={row.label} note={[row.sublabel, spread].filter(Boolean).join(" · ")} />
              <button type="button" className="adm2-link adm2-lat-more" aria-expanded={open} aria-label={`${open ? "Masquer" : "Afficher"} les tours, ${row.label}`} onClick={() => toggleExpanded(row.id)}>
                {open ? "Masquer les tours" : "Afficher les tours"}
              </button>
              {open && (
                <div className="adm2-lat-turns">
                  {(row.turns ?? []).map((turn) => {
                    const blocker = serviceBlocker(turn);
                    return <Bar key={turn.index} {...bar} row={row} turn={turn.index} values={turn} turns={[turn]} title={`Tour #${turn.index}`} note={blocker ? `budget dépassé : ${stepName(blocker)}` : ""} />;
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {showRelative && avgTotal > 0 && (
        <section aria-label="Parts du cumul des durées de service">
          <h3>Parts du cumul des durées de service (moyennes)</h3>
          <div className="adm2-lat-bar adm2-lat-share" aria-hidden><div>{shares.map(({ key, percent }) => <i key={key} style={{ width: `${percent}%`, background: STEP_COLORS[key] }} />)}</div></div>
          <ul className="adm2-lat-legend">{shares.map(({ key, percent }) => <li key={key}><i style={{ background: STEP_COLORS[key] }} aria-hidden />{stepName(key)} : {percent.toFixed(0)} %</li>)}</ul>
        </section>
      )}
      <details className="adm2-figures">
        <summary>Ce qui est compté : {observedTurns.length}/{allTurns.length} tours mesurés, {words(estimatedCount, "estimé")}</summary>
        <ul className="adm2-lat-tags">
          {stepAvailability(allTurns).map(({ key, count, total, failed, emptyLabel }) => (
            <li key={key} className="adm2-tag">{stepName(key)} : {count > 0 ? `${count}/${total}${failed ? ` · ${words(failed, "échec")}` : ""}` : `${emptyLabel}${failed ? ` · ${words(failed, "échec")}` : ""}`}</li>
          ))}
        </ul>
        <ul className="adm2-notes">
          <li>Début de lecture mesuré : {observedTurns.length}/{allTurns.length} tours · {estimatedCount} estimations historiques, faites en additionnant les étapes notées. Fournisseurs et modèles absents : inconnus.</li>
          {legacyAmbiguousTtsCount > 0 && <li>{legacyAmbiguousTtsCount} ancienne(s) mesure(s) TTS exclue(s) : elles mélangent génération et lecture audio.</li>}
          {legacyAmbiguousGamilabSttCount > 0 && <li>{legacyAmbiguousGamilabSttCount} ancienne(s) mesure(s) STT Gamilab exclue(s) : elles mélangent transcription et durée de parole.</li>}
          <li>Le jeu actuel n’exécute ni Game Master avant réponse ni validateur : leur absence est attendue, aucune durée zéro n’est inventée.</li>
          <li>Délai RAG dégradé effectif : {RAG_DEGRADED_MODE_DEADLINE_MS} ms.</li>
        </ul>
      </details>
    </div>
  );
}

interface BarProps {
  row: SessionWaitRow;
  turn: number | null;
  values: ConversationPipelineTimings;
  turns: TurnTiming[];
  title: string;
  note: string;
  scaleMax: number;
  baselines: StepBaselines;
  minSeverity: Latency["minSeverity"];
  piece: Piece | null;
  setPiece: (piece: Piece | null) => void;
}

function Bar({ row, turn, values, turns, title, note, scaleMax, baselines, minSeverity, piece, setPiece }: BarProps) {
  const { total, serviceSum, denom, targetPct, overTarget, showRange, minPct, maxPct } = barLayout(values, scaleMax, TARGET_MS, turn === null ? row.dispersion : null);
  const [seen, setSeen] = useState<LatencySegmentKey | null>(null);
  const least = minSeverity === "all" ? 0 : SEVERITY_RANK[minSeverity];
  let end = 0;
  const pieces = PLAYER_WAIT_STEPS.flatMap(({ key }) => {
    const value = serviceLatency(values, key) ?? 0;
    if (value <= 0) return [];
    const start = end;
    end += (value / denom) * 100;
    return [{ key, value, start, diagnostic: analyzeStep(key, value, serviceSum, baselines[key]) }];
  });
  const mine = piece?.row === row.id && piece.turn === turn ? pieces.find(({ key }) => key === piece.key) : undefined;
  const hovered = pieces.find(({ key }) => key === seen);
  return (
    <div className="adm2-lat-line">
      <div className="adm2-lat-line-head">
        <span><strong>{title}</strong> <span className="adm2-help">{note}</span></span>
        <span className={`adm2-lat-wait${overTarget ? " adm2-lat-over" : ""}`}>{total > 0 ? fmtMs(total) : "non mesuré"}</span>
      </div>
      <div className="adm2-lat-bar">
        <div>
          {pieces.map(({ key, value, diagnostic }) => (
            <button key={key} type="button" aria-pressed={mine?.key === key} className={SEVERITY_RANK[diagnostic.severity] < least ? "adm2-lat-dim" : undefined}
              style={{ width: `${(value / denom) * 100}%`, background: STEP_COLORS[key] }}
              aria-label={`${stepName(key)} : ${fmtMs(value)}, ${diagnostic.severityLabel}`}
              onClick={() => setPiece(mine?.key === key ? null : { row: row.id, turn, key })}
              onPointerEnter={() => setSeen(key)} onPointerLeave={() => setSeen(null)} onFocus={() => setSeen(key)} onBlur={() => setSeen(null)} />
          ))}
        </div>
        {total > 0 && <i className="adm2-lat-mark" style={{ left: `${Math.min(99.6, (total / denom) * 100)}%` }} />}
        {targetPct !== null && <i className="adm2-lat-target" style={{ left: `${targetPct}%` }} />}
        {showRange && <i className="adm2-lat-spread" style={{ left: `${minPct}%`, width: `${Math.max(0, maxPct - minPct)}%` }} />}
        {hovered && !mine && (
          <div className="adm2-tip adm2-lat-tip" aria-hidden style={hovered.start > 50 ? { right: 0 } : { left: `${hovered.start}%` }}>
            <strong>{stepName(hovered.key)} : {fmtMs(hovered.value)}</strong>
            <div>{hovered.diagnostic.severityLabel}</div>
            <div className="adm2-help">{hovered.diagnostic.shareOfTotalPct?.toFixed(0)} % du cumul des durées de service</div>
          </div>
        )}
      </div>
      {mine && <StepSheet title={title} kind={turn === null ? `Moyenne de la session « ${row.label} »` : `Tour individuel, « ${row.label} »`} stepKey={mine.key} value={mine.value} sum={serviceSum} turns={turns} baselines={baselines} diagnostic={mine.diagnostic} onClose={() => setPiece(null)} />}
    </div>
  );
}

function StepSheet({ title, kind, stepKey, value, sum, turns, baselines, diagnostic, onClose }: {
  title: string; kind: string; stepKey: LatencySegmentKey; value: number; sum: number; turns: TurnTiming[];
  baselines: StepBaselines; diagnostic: ReturnType<typeof analyzeStep>; onClose: () => void;
}) {
  const baseline = baselines[stepKey];
  // A session can change service on the way: its average comes from all of them.
  const services = [...new Set(turns.filter((turn) => getPipelineServiceLatency(turn, stepKey)).map((turn) => {
    const service = turn.segmentServices?.[stepKey];
    return JSON.stringify([known(service?.serviceProvider || service?.serviceName), known(service?.model), service?.mode ?? ""]);
  }))].map((text) => JSON.parse(text) as [string, string, string]);
  return (
    <aside className="adm2-lat-sheet" aria-label={`Analyse : ${stepName(stepKey)}, ${title}`}>
      <div className="adm2-card-head">
        <h3>{stepName(stepKey)} · {fmtMs(value)}</h3>
        <span className={`adm2-tag adm2-tag-${SEVERITY_TAG[diagnostic.severity]}`}>{diagnostic.severityLabel}</span>
        <button type="button" className="adm2-button adm2-button-quiet" onClick={onClose}>Fermer l’analyse</button>
      </div>
      <p className="adm2-help">{kind}</p>
      <div className="adm2-lat-facts">
        <dl>
          <dt>Part des durées de service</dt><dd>{diagnostic.shareOfTotalPct !== null ? `${diagnostic.shareOfTotalPct.toFixed(0)} %` : "—"} <span className="adm2-help">sur {fmtMs(sum)} de cumul</span></dd>
          <dt>Budget cible</dt><dd>{fmtMs(STEP_BUDGET_MS[stepKey])} <span className="adm2-help">pour tenir {TARGET_MS / 1000} s de bout en bout</span></dd>
        </dl>
        <dl>
          {services.map(([provider, model, mode]) => (
            <div key={`${provider}-${model}-${mode}`}>
              <dt>Fournisseur</dt><dd>{provider}</dd><dt>Modèle</dt><dd>{model}</dd>{mode && <><dt>Mode</dt><dd>{mode}</dd></>}
            </div>
          ))}
        </dl>
        <dl>
          <dt>Face aux sessions cochées</dt>
          <dd>{diagnostic.comparison}</dd>
          <dd>{diagnostic.distribution}</dd>
          {baseline && baseline.n >= 2 && <dd className="adm2-help">{baseline.n} tours · moyenne {fmtMs(baseline.mean)} · médiane {fmtMs(baseline.median)} · p95 {fmtMs(baseline.p95)}</dd>}
        </dl>
      </div>
      {diagnostic.hypotheses.length > 0 && (
        <details className="adm2-figures" open={diagnostic.severity !== "ok"}>
          <summary>Pistes pour réduire cette latence</summary>
          <ul className="adm2-notes">{diagnostic.hypotheses.map((text) => <li key={text}>{text}</li>)}</ul>
          <p className="adm2-help">Hypothèses indicatives, à valider par mesure A/B sur une nouvelle session.</p>
        </details>
      )}
    </aside>
  );
}
