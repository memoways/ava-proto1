import { stripEndCallMarkersDeep } from "@/services/endCallMarker";
import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Info, MessageSquare } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ConversationMessage, ConversationPipelineTimings } from "@/types";
import {
  resolveLatencyServiceInfo,
  type LatencySegmentKey,
  type LatencyServiceInfo,
  type SegmentServiceEvolutionPoint,
  type SegmentServiceStats,
} from "@/services/latencySegments";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { sessionCharacterLabel } from "@/services/sessionCharacters";
import { serviceBlocker, STEP_BUDGET_MS } from "@/services/latencyBlockingAnalysis";
import LLMTokenCostPanel from "@/components/admin/LLMTokenCostPanel";
import { RAG_DEGRADED_MODE_DEADLINE_MS } from "@/config/experienceRuntime";
import {
  sessionLabel, STEP_LABELS, PLAYER_WAIT_STEPS, fmtMs, serviceLatency, serviceLatencyTotal, STEP_HEX, WAIT_ORIGIN_LABELS, TARGET_MS,
  computeBaselines, analyzeStep, EVOLUTION_SEGMENTS, SERVICE_COLORS, DEFAULT_SELECTED_SESSION_COUNT, SEVERITY_RANK, seconds, sessionWaitRows,
  waitSummary, stepAvailability, barLayout, sortServiceStats, segmentEvolution, type StepBaselines, type StepDiagnostic,
  type DispersionStats, type SegmentSelection, type PeriodPreset, type BlockerFilter, type SeverityFilter, type MetricMode,
  type SegmentEvolutionKey, type SessionWaitRow,
} from "@/components/admin/latencyBlocking/latencyMath";
import { useLatencyBlocking } from "@/components/admin/latencyBlocking/useLatencyBlocking";

interface StackedRowProps {
  label: string;
  values: ConversationPipelineTimings;
  scaleMax: number;
  target?: number;
  /** Per-turn dispersion of the total latency, displayed as min–max bracket and σ badge. */
  dispersion?: DispersionStats | null;
  /** Baselines (médiane/p95/moyenne) calculées sur tous les tours visibles, pour
   *  qualifier chaque segment dans le tooltip. */
  baselines?: StepBaselines;
  /** Indique si la ligne est une moyenne agrégée (vs un tour individuel). */
  rowKind?: "session-avg" | "turn" | "global-avg";
  /** Callback déclenché au clic sur un segment — ouvre le panneau latéral détaillé. */
  onSelectSegment?: (sel: SegmentSelection) => void;
  /** Sévérité minimale pour mettre en avant les segments ; les autres sont atténués. */
  minSeverity?: "all" | "high" | "critical";
  /** Services configurés actuellement, utilisés si les tours historiques n'ont pas de metadata. */
  defaultServices?: Partial<Record<LatencySegmentKey, LatencyServiceInfo>>;
}

function severityClasses(sev: StepDiagnostic["severity"]): string {
  if (sev === "critical") return "bg-destructive/15 text-destructive border-destructive/40";
  if (sev === "high") return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40";
  return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40";
}

function StackedRow({
  label,
  values,
  scaleMax,
  target,
  dispersion,
  baselines,
  rowKind = "turn",
  onSelectSegment,
  minSeverity = "all",
  defaultServices,
}: StackedRowProps) {
  const sevThreshold = minSeverity === "all" ? 0 : minSeverity === "high" ? 1 : 2;
  const { total, serviceSum, denom, targetPct, overTarget, showRange, minPct, maxPct } = barLayout(values, scaleMax, target, dispersion);

  return (
    <div>
      <div className="flex items-baseline justify-between mb-1 gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground">{label}</span>
        <div className="flex items-baseline gap-2">
          {dispersion && dispersion.n >= 2 && (
            <span
              className="text-[10px] font-mono text-muted-foreground"
              title={`${dispersion.n} tour(s) — min ${fmtMs(dispersion.min)} · max ${fmtMs(
                dispersion.max,
              )} · σ ${fmtMs(dispersion.stddev)}`}
            >
              [{fmtMs(dispersion.min)} – {fmtMs(dispersion.max)}] · σ {fmtMs(dispersion.stddev)}
            </span>
          )}
          <span
            className={`text-xs font-mono font-semibold ${
              overTarget ? "text-destructive" : "text-foreground"
            }`}
          >
            {total > 0 ? fmtMs(total) : "non mesuré"}
          </span>
        </div>
      </div>
      <div className="relative h-6 w-full bg-muted/40 rounded overflow-hidden">
        <div className="absolute inset-0 flex">
          {PLAYER_WAIT_STEPS.map(({ key, label: stepLabel }) => {
            const v = serviceLatency(values, key) ?? 0;
            if (v <= 0) return null;
            const pct = (v / denom) * 100;
            const diag = analyzeStep(key, v, serviceSum, baselines?.[key]);
            const service = resolveLatencyServiceInfo(defaultServices?.[key], values.segmentServices?.[key]);
            const dimmed = SEVERITY_RANK[diag.severity] < sevThreshold;
            return (
              <Tooltip key={key} delayDuration={120}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSegment?.({
                        rowLabel: label,
                        rowKind,
                        stepKey: key,
                        stepLabel,
                        stepColor: STEP_HEX[key],
                        value: v,
                        total: serviceSum,
                        diagnostic: diag,
                        baseline: baselines?.[key],
                        service,
                      })
                    }
                    className={`h-full shrink-0 flex items-center justify-center text-[10px] text-white/95 font-medium overflow-hidden cursor-pointer focus:outline-none focus:ring-1 focus:ring-foreground/40 hover:brightness-110 transition ${
                      dimmed ? "opacity-25 grayscale" : ""
                    }`}
                    style={{ width: `${pct}%`, backgroundColor: STEP_HEX[key] }}
                    aria-label={`${stepLabel}: ${fmtMs(v)} — ${diag.severityLabel}. Cliquer pour le détail.`}
                  >
                    {pct > 8 ? stepLabel : ""}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-[340px] p-0 overflow-hidden">
                  <div className="space-y-2 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: STEP_HEX[key] }}
                        />
                        <span className="font-semibold text-sm">{stepLabel}</span>
                      </div>
                      <span className="font-mono font-semibold">{fmtMs(v)}</span>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${severityClasses(
                        diag.severity,
                      )}`}
                    >
                      {diag.severityLabel}
                    </div>

                    <div className="space-y-1 text-muted-foreground">
                      {service && (
                        <>
                          <div>
                            Service: <span className="text-foreground font-medium">{service.serviceProvider || service.serviceName || "Unknown"}</span>
                          </div>
                          <div>
                            Model: <span className="text-foreground font-medium">{service.model || "Unknown"}</span>
                          </div>
                          {service.mode && (
                            <div>
                              Mode: <span className="text-foreground font-medium">{service.mode}</span>
                            </div>
                          )}
                        </>
                      )}
                      {diag.shareOfTotalPct !== null && (
                        <div>
                          <span className="text-foreground font-medium">
                            {diag.shareOfTotalPct.toFixed(0)}%
                          </span>{" "}
                          du cumul des durées de service ({fmtMs(serviceSum)})
                        </div>
                      )}
                      <div>{diag.comparison}</div>
                      <div>{diag.distribution}</div>
                    </div>

                    {diag.severity !== "ok" && diag.hypotheses.length > 0 && (
                      <div className="border-t pt-2">
                        <div className="flex items-center gap-1 mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                          <Info className="h-3 w-3" />
                          <span>Pistes pour réduire</span>
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-foreground/90">
                          {diag.hypotheses.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {total > 0 && <div className="absolute top-0 bottom-0 w-0.5 bg-foreground pointer-events-none"
          style={{ left: `${Math.min(100, total / denom * 100)}%` }}
          title={`Attente : ${fmtMs(total)} (mesure ou estimation historique)`} />}

        {/* Min–max range bracket overlay */}
        {showRange && (
          <div
            className="pointer-events-none absolute left-0 right-0 bottom-0 h-1.5"
            title={`Plage min–max sur ${dispersion!.n} tour(s) : ${fmtMs(
              dispersion!.min,
            )} – ${fmtMs(dispersion!.max)}`}
          >
            {/* Range line */}
            <div
              className="absolute top-1/2 -translate-y-1/2 h-px bg-foreground/80"
              style={{
                left: `${minPct}%`,
                width: `${Math.max(0, maxPct - minPct)}%`,
              }}
            />
            {/* Min tick */}
            <div
              className="absolute top-0 bottom-0 w-px bg-foreground/80"
              style={{ left: `${minPct}%` }}
            />
            {/* Max tick */}
            <div
              className="absolute top-0 bottom-0 w-px bg-foreground/80"
              style={{ left: `${maxPct}%` }}
            />
          </div>
        )}

        {targetPct !== null && (
          <>
            <div
              className="absolute top-0 bottom-0 w-px bg-destructive"
              style={{ left: `${targetPct}%` }}
            />
            <div
              className="absolute -top-0.5 w-2 h-2 rounded-full bg-destructive -translate-x-1/2"
              style={{ left: `${targetPct}%` }}
            />
          </>
        )}
      </div>
    </div>
  );
}

function LatencyVisualization({
  avg,
  showRelative = true,
  perSessionRows,
  expandedIds,
  onToggleExpanded,
  minSeverity = "all",
}: {
  /** Moyenne agrégée sur les sessions affichées (vraies données). */
  avg: ConversationPipelineTimings;
  showRelative?: boolean;
  /** Une ligne par session sélectionnée — moyenne réelle des tours de la session. */
  perSessionRows: SessionWaitRow[];
  expandedIds: Set<string>;
  onToggleExpanded: (id: string) => void;
  minSeverity?: "all" | "high" | "critical";
}) {

  const expanded = expandedIds;
  const toggleExpanded = onToggleExpanded;

  const {
    avgTotal, scaleMax, allTurns, observedTurns, estimatedCount, waitsByOrigin, onTarget,
    legacyAmbiguousTtsCount, legacyAmbiguousGamilabSttCount,
  } = waitSummary(avg, perSessionRows);
  const availability = useMemo(() => stepAvailability(perSessionRows.flatMap((r) => r.turns ?? [])), [perSessionRows]);

  // Baselines (médiane / p95 / moyenne par étape) calculées une fois sur tous
  // les tours visibles. Mémoïsé pour éviter tout recalcul au hover.
  const baselines = useMemo<StepBaselines>(() => {
    const allTurns = perSessionRows.flatMap((r) => r.turns ?? []);
    return computeBaselines(allTurns);
  }, [perSessionRows]);

  // Sélection courante pour le panneau latéral détaillé (clic sur un segment).
  const [selected, setSelected] = useState<SegmentSelection | null>(null);

  return (
    <div className="border rounded-lg p-4 bg-card">
      <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold">Attente et durées des services</h3>
          <p className="text-xs text-muted-foreground">
            Le marqueur indique l’attente ; les barres cumulent les durées des services, qui peuvent se chevaucher.
            Les anciennes sessions utilisent une estimation par cumul des segments disponibles. Les données manquantes restent non mesurées. La vidéo inclut la voix intégrée du fournisseur ; son démarrage est une estimation logicielle via l’événement de parole, pas une mesure physique. En secours, l’attente vidéo et le TTS local sont séparés sans augmenter le total observé.
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground/80 flex items-center gap-1">
            <Info className="h-3 w-3" /> Survole un segment pour un aperçu, clique dessus pour ouvrir le panneau d'analyse détaillée.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Début de lecture mesuré : {observedTurns.length}/{allTurns.length} tours · {estimatedCount} estimations historiques. Fournisseurs et modèles absents : inconnus.</p>
          {legacyAmbiguousTtsCount > 0 && (
            <p className="mt-1 text-[11px] text-amber-500">
              {legacyAmbiguousTtsCount} ancienne(s) mesure(s) TTS exclue(s) : elles mélangent génération et lecture audio.
            </p>
          )}
          {legacyAmbiguousGamilabSttCount > 0 && (
            <p className="mt-1 text-[11px] text-amber-500">
              {legacyAmbiguousGamilabSttCount} ancienne(s) mesure(s) STT Gamilab exclue(s) : elles mélangent transcription et durée de parole.
            </p>
          )}
          {availability.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {availability.map((item) => (
                <Badge key={item.key} variant={item.count > 0 ? "secondary" : "outline"} className="font-normal">
                  {item.label}: {item.count > 0 ? `${item.count}/${item.total || 0}${item.failed ? ` · ${item.failed} échec(s)` : ""}` : item.emptyLabel}
                </Badge>
              ))}
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">
            PRD4 live n’exécute ni GM pré-tour ni validateur : leur absence est attendue, aucune durée zéro n’est synthétisée. Délai RAG dégradé effectif : {RAG_DEGRADED_MODE_DEADLINE_MS} ms.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs">
          {(
            <div>
              <div className="text-muted-foreground">Début de lecture mesuré</div>
              {!waitsByOrigin.length && <div>non mesuré</div>}
              {waitsByOrigin.map(stats => <div key={stats.origin} className="mt-1">
                <div className="text-muted-foreground">{WAIT_ORIGIN_LABELS[stats.origin] ?? stats.origin} · {stats.count} tours</div>
                <div className="font-mono font-bold text-base">p50 {fmtMs(stats.p50)} · p95 {fmtMs(stats.p95)}</div>
              </div>)}
            </div>
          )}
          <div
            className={`px-2 py-1 rounded text-xs font-medium ${
              waitsByOrigin.length !== 1 ? "bg-muted text-muted-foreground" : onTarget
                ? "bg-emerald-500/15 text-emerald-500"
                : "bg-destructive/15 text-destructive"
            }`}
          >
            {!waitsByOrigin.length ? "Couverture insuffisante pour évaluer la cible" : waitsByOrigin.length > 1 ? "Origines distinctes : percentiles séparés" : onTarget ? "✓ p50 ≤ 2 s · p95 ≤ 4 s" : "✗ cible p50/p95 non tenue"}
          </div>
        </div>
      </div>

      {/* Une barre par session — données réelles uniquement */}
      <div className="space-y-3">
        {perSessionRows.length === 0 && (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Aucune session à afficher.
          </p>
        )}
        {perSessionRows.map((row) => {
          const isOpen = expanded.has(row.id);
          const turns = row.turns ?? [];
          const canExpand = turns.length > 0;
          return (
            <div key={row.id} className="space-y-1.5">
              <div className="flex items-start gap-1.5">
                {canExpand ? (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(row.id)}
                    className="mt-3 text-muted-foreground hover:text-foreground transition-colors shrink-0"
                    aria-label={isOpen ? "Masquer les tours" : "Afficher les tours"}
                    aria-expanded={isOpen}
                  >
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                ) : (
                  <span className="mt-3 w-3.5 shrink-0 inline-block" />
                )}
                <div className="flex-1 min-w-0">
                  <StackedRow
                    label={row.sublabel ? `${row.label} · ${row.sublabel}` : row.label}
                    values={row.avg}
                    scaleMax={scaleMax}
                    target={TARGET_MS}
                    dispersion={row.dispersion}
                    baselines={baselines}
                    rowKind="session-avg"
                    onSelectSegment={setSelected}
                    minSeverity={minSeverity}

                  />
                </div>
              </div>
              {isOpen && canExpand && (
                <div className="pl-5 space-y-1.5 border-l-2 border-border/60 ml-1.5">
                  {turns.map((t) => {
                    const stepValues = t;
                    const blocker = serviceBlocker(stepValues);
                    return (
                      <StackedRow
                        key={t.index}
                        label={`Tour #${t.index}${blocker ? ` · budget dépassé : ${blocker}` : ""}`}
                        values={stepValues}
                        scaleMax={scaleMax}
                        target={TARGET_MS}
                        baselines={baselines}
                        rowKind="turn"
                        onSelectSegment={setSelected}
                        minSeverity={minSeverity}

                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 pt-3 border-t flex flex-wrap gap-x-4 gap-y-2 text-xs">
        {PLAYER_WAIT_STEPS.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-1.5">
            <span
              className="inline-block w-3 h-3 rounded-sm"
              style={{ backgroundColor: STEP_HEX[key] }}
            />
            <span className="text-muted-foreground">{label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-px bg-destructive" />
          <span className="text-destructive">cible {TARGET_MS / 1000}s</span>
        </div>
      </div>

      {/* Cost breakdown (relative share of average pipeline) */}
      {showRelative && avgTotal > 0 && (
        <div className="mt-4">
          <div className="text-xs text-muted-foreground mb-1">Parts du cumul des durées de service (moyennes)</div>
          <div className="flex h-3 w-full rounded overflow-hidden">
            {PLAYER_WAIT_STEPS.map(({ key, label }) => {
              const v = serviceLatency(avg, key) ?? 0;
              if (v <= 0) return null;
              const pct = (v / avgTotal) * 100;
              return (
                <div
                  key={key}
                  style={{ width: `${pct}%`, backgroundColor: STEP_HEX[key] }}
                  title={`${label}: ${pct.toFixed(0)}%`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[11px]">
            {PLAYER_WAIT_STEPS.map(({ key, label }) => {
              const v = serviceLatency(avg, key) ?? 0;
              if (v <= 0) return null;
              const pct = (v / avgTotal) * 100;
              return (
                <span key={key} className="flex items-center gap-1">
                  <span
                    className="inline-block w-2 h-2 rounded-sm"
                    style={{ backgroundColor: STEP_HEX[key] }}
                  />
                  <span className="text-muted-foreground">{label} :</span>
                  <span className="font-mono">{pct.toFixed(0)}%</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <SegmentDetailSheet
        selection={selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </div>
  );
}

function ServiceComparisonPanel({
  stats,
  metric,
  onMetricChange,
}: {
  stats: SegmentServiceStats[];
  metric: MetricMode;
  onMetricChange: (metric: MetricMode) => void;
}) {
  const { sorted, topOutliers } = sortServiceStats(stats, metric);

  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold">Comparaison par segment et service</h3>
          <p className="text-xs text-muted-foreground">
            Groupé par segment existant puis provider/model. P50 est la métrique principale par défaut.
          </p>
        </div>
        <Select value={metric} onValueChange={(v) => onMetricChange(v as MetricMode)}>
          <SelectTrigger className="h-9 text-xs w-full min-w-[110px] sm:w-auto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="p50">P50</SelectItem>
            <SelectItem value="p95">P95</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          Aucun segment enrichi à comparer dans la sélection.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-2 font-medium text-muted-foreground">Segment</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Service</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Model</th>
                <th className="text-right p-2 font-medium text-muted-foreground">Tours</th>
                <th className="text-right p-2 font-medium text-muted-foreground">{metric.toUpperCase()}</th>
                <th className="text-right p-2 font-medium text-muted-foreground">Moy</th>
                <th className="text-right p-2 font-medium text-muted-foreground">Max</th>
                <th className="text-right p-2 font-medium text-muted-foreground">Budgets dépassés</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={`${s.segmentKey}-${s.serviceProvider}-${s.model}-${s.mode}`} className="border-t">
                  <td className="p-2 font-medium">{s.segmentLabel}</td>
                  <td className="p-2 font-mono">{s.serviceProvider}</td>
                  <td className="p-2 font-mono max-w-[220px] truncate" title={s.model}>{s.model}</td>
                  <td className="p-2 text-right font-mono">{s.count}</td>
                  <td className="p-2 text-right font-mono font-semibold">{fmtMs(s[metric])}</td>
                  <td className="p-2 text-right font-mono">{fmtMs(s.avg)}</td>
                  <td className="p-2 text-right font-mono">{fmtMs(s.max)}</td>
                  <td className="p-2 text-right font-mono">
                    {s.blockageCount} · {(s.blockageRate * 100).toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {topOutliers.length > 0 && (
        <div className="border-t pt-3">
          <div className="text-xs font-semibold mb-2">Cas extrêmes</div>
          <div className="grid gap-1">
            {topOutliers.map((o, i) => (
              <div key={`${o.key}-${o.context?.sessionId}-${o.context?.turnIndex}-${i}`} className="flex items-center gap-2 text-[11px] border rounded px-2 py-1">
                <Badge variant={o.aboveP95 ? "destructive" : "secondary"} className="text-[10px]">
                  {o.aboveP95 ? "> P95" : "top 5"}
                </Badge>
                <span className="font-medium">{o.segmentLabel}</span>
                <span className="font-mono">{fmtMs(o.durationMs)}</span>
                <span className="text-muted-foreground truncate">
                  {o.serviceProvider} · {o.model} · tour #{o.context?.turnIndex ?? "?"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SegmentEvolutionChart({
  segment,
  points,
  selectedService,
  onServiceChange,
  highlightedSessionId,
  onHighlightSession,
}: {
  segment: { key: SegmentEvolutionKey; label: string; color: string };
  points: SegmentServiceEvolutionPoint[];
  selectedService: string;
  onServiceChange: (value: string) => void;
  highlightedSessionId: string | null;
  onHighlightSession: (sessionId: string) => void;
}) {
  const [hoveredSessionNumber, setHoveredSessionNumber] = useState<string | null>(null);
  const { serviceOptions, visibleServiceKeys, visiblePoints, chartData, sessionNumberById } = segmentEvolution(points, segment.key, selectedService);

  const detailRows = visiblePoints;
  const colorByService = new Map(serviceOptions.map(([key], index) => [key, SERVICE_COLORS[index % SERVICE_COLORS.length]]));
  const highlightedX = highlightedSessionId ? sessionNumberById.get(highlightedSessionId) : undefined;
  const hoveredSession = chartData.find(row => row.sessionNumber === hoveredSessionNumber);
  const hoveredPoints = hoveredSession ? visiblePoints.filter(point => point.sessionId === hoveredSession.sessionId) : [];

  return (
    <div className="rounded-md border p-3 space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ backgroundColor: segment.color }} />
          <div>
            <h4 className="text-sm font-semibold">{segment.label}</h4>
            <p className="text-[11px] text-muted-foreground">
              Sessions ordonnées chronologiquement, espacées régulièrement · secondes · min / médiane / max observés. Clique une ligne du tableau pour la repérer.
            </p>
          </div>
        </div>
        <Select value={selectedService} onValueChange={onServiceChange}>
          <SelectTrigger className="h-9 text-xs w-full min-w-[230px] sm:w-auto">
            <SelectValue placeholder="Service" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les services superposés</SelectItem>
            {serviceOptions.map(([key, label]) => (
              <SelectItem key={key} value={key}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {chartData.length === 0 ? (
        <p className="text-xs text-muted-foreground py-8 text-center">
          Aucune donnée {segment.label} enrichie dans les sessions sélectionnées.
        </p>
      ) : (
        <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_18rem]" onMouseLeave={() => setHoveredSessionNumber(null)}>
          <div className="h-[260px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 18, left: 0, bottom: 8 }}
                onMouseMove={state => setHoveredSessionNumber(state.isTooltipActive ? String(state.activeLabel) : null)}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="sessionNumber"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => v.toFixed(2)}
                  label={{ value: "secondes", angle: -90, position: "insideLeft", style: { fontSize: 11 } }}
                />
                <RechartsTooltip content={() => null} />
                {highlightedX && (
                  <ReferenceLine
                    x={highlightedX}
                    stroke="hsl(var(--foreground))"
                    strokeDasharray="4 3"
                    label={{ value: highlightedX, position: "top", fontSize: 11, fill: "hsl(var(--foreground))" }}
                  />
                )}
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {visibleServiceKeys.map((serviceKey) => {
                  const label = serviceOptions.find(([key]) => key === serviceKey)?.[1] || "Unknown";
                  const color = colorByService.get(serviceKey) || segment.color;
                  return (
                    <Fragment key={serviceKey}>
                      <Line
                        key={`${serviceKey}-min`}
                        type="linear"
                        dataKey={`${serviceKey}__min`}
                        name={`${label} · min`}
                        stroke={color}
                        strokeDasharray="3 3"
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls={false}
                      />
                      <Line
                        key={`${serviceKey}-median`}
                        type="linear"
                        dataKey={`${serviceKey}__median`}
                        name={`${label} · médiane`}
                        stroke={color}
                        strokeWidth={2.5}
                        dot={{ r: 2 }}
                        connectNulls={false}
                      />
                      <Line
                        key={`${serviceKey}-max`}
                        type="linear"
                        dataKey={`${serviceKey}__max`}
                        name={`${label} · max`}
                        stroke={color}
                        strokeDasharray="5 2"
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls={false}
                      />
                    </Fragment>
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <aside
            aria-label={`Détails du survol ${segment.label}`}
            className="min-w-0 h-44 xl:h-[260px] overflow-auto rounded-md border bg-popover p-3 text-popover-foreground text-xs space-y-3"
          >
            {hoveredSession ? (
              <>
                <div>
                  <p className="font-medium break-words">{String(hoveredSession.sessionLabel)}</p>
                  <p className="text-muted-foreground mt-1">
                    {hoveredSession.sessionStartedAt ? new Date(String(hoveredSession.sessionStartedAt)).toLocaleString("fr-CH") : "Date inconnue"}
                  </p>
                </div>
                {hoveredPoints.map(point => (
                  <div key={point.serviceKey} className="space-y-1.5">
                    <p className="font-medium break-words">
                      <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ backgroundColor: colorByService.get(point.serviceKey) }} />
                      {point.serviceLabel}
                    </p>
                    <dl className="grid grid-cols-3 gap-2 tabular-nums">
                      {[["Min", point.minMs], ["Médiane", point.medianMs], ["Max", point.maxMs]].map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd>{(Number(value) / 1000).toFixed(2)} s</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </>
            ) : (
              <p className="text-muted-foreground">Survole une session dans le graphique pour afficher ses valeurs ici.</p>
            )}
          </aside>
        </div>
      )}

      {detailRows.length > 0 && (
        <div className="max-h-72 overflow-auto border-t pt-2">
          <table className="w-full text-[11px]">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-left py-1 pr-2 font-medium">Session</th>
                <th className="text-left py-1 pr-2 font-medium">Service</th>
                <th className="text-right py-1 px-2 font-medium">Min</th>
                <th className="text-right py-1 px-2 font-medium">Médiane</th>
                <th className="text-right py-1 px-2 font-medium">Max</th>
                <th className="text-right py-1 pl-2 font-medium">Tours</th>
              </tr>
            </thead>
            <tbody>
              {detailRows.map((row) => {
                const sessionNumber = sessionNumberById.get(row.sessionId) || "#?";
                const isHighlighted = highlightedSessionId === row.sessionId;
                return (
                <tr
                  key={`${row.segmentKey}-${row.serviceKey}-${row.sessionId}`}
                  className={`border-t cursor-pointer hover:bg-accent/40 ${isHighlighted ? "bg-accent" : ""}`}
                  onClick={() => onHighlightSession(row.sessionId)}
                >
                  <td className="py-1 pr-2">
                    <span className="font-mono font-semibold">{sessionNumber}</span>{" "}
                    <span className="text-muted-foreground">{row.sessionLabel}</span>
                  </td>
                  <td className="py-1 pr-2 font-mono max-w-[220px] truncate" title={row.serviceLabel}>{row.serviceLabel}</td>
                  <td className="py-1 px-2 text-right font-mono">{seconds(row.minMs).toFixed(2)} s</td>
                  <td className="py-1 px-2 text-right font-mono font-semibold">{seconds(row.medianMs).toFixed(2)} s</td>
                  <td className="py-1 px-2 text-right font-mono">{seconds(row.maxMs).toFixed(2)} s</td>
                  <td className="py-1 pl-2 text-right font-mono">{row.count}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function LatencyEvolutionPanel({
  points,
  serviceFilters,
  onServiceFilterChange,
  highlightedSessionId,
  onHighlightSession,
}: {
  points: SegmentServiceEvolutionPoint[];
  serviceFilters: Record<SegmentEvolutionKey, string>;
  onServiceFilterChange: (segment: SegmentEvolutionKey, value: string) => void;
  highlightedSessionId: string | null;
  onHighlightSession: (sessionId: string) => void;
}) {
  const hasUnknown = points.some((p) => p.serviceProvider === "Unknown" || p.model === "Unknown");
  return (
    <div className="border rounded-lg p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Évolution temporelle par service</h3>
        <p className="text-xs text-muted-foreground">
          Compare STT, LLM personnage, TTS et vidéo dans le temps. Les services peuvent être superposés ou inspectés indépendamment.
        </p>
        {hasUnknown && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Unknown = session historique sans métadonnées provider/model dans <code>pipeline.segmentServices</code>. Les nouveaux tours instrumentés les renseignent.
          </p>
        )}
      </div>
      <div className="grid gap-4">
        {EVOLUTION_SEGMENTS.map((segment) => (
          <SegmentEvolutionChart
            key={segment.key}
            segment={segment}
            points={points}
            selectedService={serviceFilters[segment.key] || "all"}
            onServiceChange={(value) => onServiceFilterChange(segment.key, value)}
            highlightedSessionId={highlightedSessionId}
            onHighlightSession={onHighlightSession}
          />
        ))}
      </div>
    </div>
  );
}

function SegmentDetailSheet({
  selection,
  onOpenChange,
}: {
  selection: SegmentSelection | null;
  onOpenChange: (open: boolean) => void;
}) {
  const open = selection !== null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        {selection && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span
                  className="inline-block w-3 h-3 rounded-sm"
                  style={{ backgroundColor: selection.stepColor }}
                  aria-hidden
                />
                <SheetTitle className="text-base">
                  {selection.stepLabel} · {fmtMs(selection.value)}
                </SheetTitle>
              </div>
              <SheetDescription className="text-xs">
                {selection.rowKind === "turn" ? "Tour individuel" : "Moyenne de la session"} —{" "}
                <span className="font-medium text-foreground/80">{selection.rowLabel}</span>
              </SheetDescription>
            </SheetHeader>

            <div className="mt-5 space-y-5 text-sm">
              {/* Sévérité */}
              <div
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium ${severityClasses(
                  selection.diagnostic.severity,
                )}`}
              >
                {selection.diagnostic.severityLabel}
              </div>

              {/* Chiffres clés */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border bg-muted/30 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    Part des durées de service
                  </div>
                  <div className="font-mono font-semibold text-base">
                    {selection.diagnostic.shareOfTotalPct !== null
                      ? `${selection.diagnostic.shareOfTotalPct.toFixed(0)} %`
                      : "—"}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    sur {fmtMs(selection.total)} de cumul des services
                  </div>
                </div>
                <div className="rounded-md border bg-muted/30 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    Budget cible
                  </div>
                  <div className="font-mono font-semibold text-base">
                    {fmtMs(STEP_BUDGET_MS[selection.stepKey])}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    pour tenir &lt; {TARGET_MS / 1000}s end-to-end
                  </div>
                </div>
              </div>

              {/* Distribution / comparaison */}
              {selection.service && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Service
                  </div>
                  <div className="rounded-md border p-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-muted-foreground">Provider</div>
                      <div className="font-mono break-all">{selection.service.serviceProvider || selection.service.serviceName || "Unknown"}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Model</div>
                      <div className="font-mono break-all">{selection.service.model || "Unknown"}</div>
                    </div>
                    {selection.service.mode && (
                      <div>
                        <div className="text-muted-foreground">Mode</div>
                        <div className="font-mono break-all">{selection.service.mode}</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Distribution / comparaison */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Comparaison dataset
                </div>
                <div className="rounded-md border p-3 space-y-1.5 text-xs">
                  <div>
                    <span className="text-muted-foreground">vs médiane : </span>
                    <span className="text-foreground">{selection.diagnostic.comparison}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">distribution : </span>
                    <span className="text-foreground">{selection.diagnostic.distribution}</span>
                  </div>
                  {selection.baseline && selection.baseline.n >= 2 && (
                    <div className="grid grid-cols-2 tablet-lg:grid-cols-4 gap-2 pt-2 border-t mt-2 text-[11px]">
                      <div>
                        <div className="text-muted-foreground">n</div>
                        <div className="font-mono">{selection.baseline.n}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">moy</div>
                        <div className="font-mono">{fmtMs(selection.baseline.mean)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">méd</div>
                        <div className="font-mono">{fmtMs(selection.baseline.median)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">p95</div>
                        <div className="font-mono">{fmtMs(selection.baseline.p95)}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Hypothèses d'optimisation */}
              {selection.diagnostic.hypotheses.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Info className="h-3 w-3" /> Pistes pour réduire cette latence
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-foreground/90">
                    {selection.diagnostic.hypotheses.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-muted-foreground">
                    Hypothèses indicatives — à valider par mesure A/B sur une nouvelle session.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default function LatencyBlockingTab() {
  const {
    sessions, loading, loadError, load, selectedIds, focusId, setFocusId, handleFocus, showRelative, setShowRelative, expandedIds, toggleExpanded,
    minSeverity, setMinSeverity, serviceMetric, setServiceMetric, evolutionServiceFilters, setEvolutionFilter, highlightedEvolutionSessionId,
    setHighlightedEvolutionSessionId, includeSandbox, changeSandboxScope, period, setPeriod, customFrom, setCustomFrom, customTo, setCustomTo,
    minTurns, setMinTurns, blockerFilter, setBlockerFilter, characterFilter, setCharacterFilter, setHasInitialized, conversationOpen,
    setConversationOpen, characterOptions, aggregates, filteredAggregates, selectedAggregates, comparison, serviceStats, evolutionPoints, focused,
    toggleId, selectAll, selectNone, resetFilters, allSelected, filtersActive, hiddenCount,
  } = useLatencyBlocking();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold">Latence & blocage</h2>
          <p className="text-xs text-muted-foreground">
            Sélectionne une ou plusieurs sessions pour comparer uniquement les latences de service. Par défaut: les {DEFAULT_SELECTED_SESSION_COUNT} plus récentes.
          </p>
          <p className="text-xs text-muted-foreground">
            Périmètre : {sessions.length} sessions chargées, {includeSandbox ? "sandboxes incluses" : "hors sandbox"}.
            {!includeSandbox && " Les sessions sandbox sont masquées, y compris leurs mesures récentes."}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          {loading ? "Chargement..." : "Rafraîchir"}
        </Button>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Switch aria-label="Inclure les sandboxes" checked={includeSandbox} onCheckedChange={changeSandboxScope} disabled={loading} /> Inclure les sandboxes
        </label>
      </div>

      {loadError && <p role="alert" className="text-sm text-destructive">{loadError}. L’historique affiché peut être incomplet. Utilise Rafraîchir.</p>}
      <p className="text-xs text-muted-foreground">{aggregates.length} sessions avec mesures{characterFilter !== "all" ? ` pour ${displayNameForCharacter(characterFilter)}` : ""} sur {sessions.length} chargées. Les sessions sans timings restent consultables dans Données → Sessions.</p>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Sessions list with checkboxes */}
        <div className="border rounded-lg flex flex-col">
          <div className="p-3 border-b space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">
                Sessions ({filteredAggregates.length}
                {hiddenCount > 0 && (
                  <span className="text-muted-foreground font-normal"> / {aggregates.length}</span>
                )}
                )
              </span>
              <Badge variant={selectedIds.size > 0 ? "default" : "secondary"} className="text-[10px]">
                {selectedIds.size} sélectionnée(s)
              </Badge>
            </div>

            {/* Filters */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    Période
                  </label>
                  <Select value={period} onValueChange={(v) => setPeriod(v as PeriodPreset)}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes</SelectItem>
                      <SelectItem value="24h">Dernières 24h</SelectItem>
                      <SelectItem value="7d">7 derniers jours</SelectItem>
                      <SelectItem value="30d">30 derniers jours</SelectItem>
                      <SelectItem value="custom">Personnalisée…</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase tracking-wide">
                    Blocage
                  </label>
                  <Select
                    value={blockerFilter}
                    onValueChange={(v) => setBlockerFilter(v as BlockerFilter)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes</SelectItem>
                      <SelectItem value="with">Avec dépassement de budget</SelectItem>
                      <SelectItem value="without">Sans dépassement de budget</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wide">Personnage</label>
                <Select value={characterFilter} onValueChange={(value) => { setCharacterFilter(value); setHasInitialized(false); }}>
                  <SelectTrigger aria-label="Filtrer les latences par personnage" className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous</SelectItem>
                    {characterOptions.map(({ key, label }) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {period === "custom" && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wide">Du</label>
                    <Input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wide">Au</label>
                    <Input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-[10px] text-muted-foreground uppercase tracking-wide">
                  Min. tours personnage
                </label>
                <Input
                  type="number"
                  min={0}
                  value={minTurns || ""}
                  placeholder="0"
                  onChange={(e) => setMinTurns(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 text-xs"
                />
              </div>

              {filtersActive && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-full text-xs"
                  onClick={resetFilters}
                >
                  Réinitialiser les filtres
                </Button>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs flex-1"
                onClick={selectAll}
                disabled={allSelected || filteredAggregates.length === 0}
              >
                Tout
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs flex-1"
                onClick={selectNone}
                disabled={selectedIds.size === 0}
              >
                Aucune
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              ☐ Coche pour comparer · clique le nom pour voir le détail
            </p>
          </div>
          <ScrollArea className="h-[60vh]">
            {aggregates.length === 0 && (
              <p className="p-4 text-xs text-muted-foreground">
                Aucune mesure de latence disponible dans ce périmètre. Les sessions sans timings restent dans Données → Sessions.
              </p>
            )}
            {aggregates.length > 0 && filteredAggregates.length === 0 && (
              <p className="p-4 text-xs text-muted-foreground">
                Aucune session ne correspond aux filtres.
              </p>
            )}
            {filteredAggregates.map((a) => {
              const isSelected = selectedIds.has(a.session.id);
              const isFocused = focusId === a.session.id;
              return (
                <div
                  key={a.session.id}
                  className={`flex items-start gap-2 p-3 border-b text-xs transition-colors ${
                    isFocused ? "bg-accent" : "hover:bg-accent/40"
                  }`}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleId(a.session.id)}
                    className="mt-0.5"
                    aria-label={`Comparer la session ${a.session.id.slice(0, 8)}`}
                  />
                  <button
                    type="button"
                    onClick={() => handleFocus(a.session.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex justify-between items-center mb-1 gap-2">
                      <span className="font-semibold truncate" title={sessionLabel(a.session)}>
                        {sessionLabel(a.session)}
                      </span>
                      <span className="text-muted-foreground shrink-0">{a.turnCount} tour(s)</span>
                    </div>
                    {a.session.name && (
                      <div className="font-mono text-[10px] text-muted-foreground/70">
                        {a.session.id.slice(0, 8)}
                      </div>
                    )}
                    <div className="text-muted-foreground">
                      {a.session.started_at ? new Date(a.session.started_at).toLocaleString("fr-CH") : "—"}
                    </div>
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      {a.session.environment_id ?? a.session.context_type}
                    </Badge>
                    <p className="mt-1 text-muted-foreground">{sessionCharacterLabel(a.session)}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span>
                        Latence moy. <strong className="text-foreground font-mono">{fmtMs(serviceLatencyTotal(a.avg) || undefined)}</strong>
                      </span>
                      {a.blockerCount > 0 && (
                        <Badge variant="destructive" className="text-[10px] py-0 px-1.5">
                          {a.blockerCount} budget(s) dépassé(s)
                        </Badge>
                      )}
                    </div>
                    {a.lastBlocker?.step && (
                      <div className="mt-1 text-amber-500">
                        Dernier dépassement&nbsp;: <strong>{a.lastBlocker.step}</strong> (tour #{a.lastBlocker.turnIndex})
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
          </ScrollArea>
        </div>

        {/* Right column: comparison + (optional) focused detail */}
        <div className="lg:col-span-2 space-y-4">
          {/* Comparison panel */}
          <div className="border rounded-lg p-4">
            <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
              <div>
                <h3 className="text-sm font-semibold">
                  Comparaison ({comparison?.sessionCount ?? 0} session{(comparison?.sessionCount ?? 0) > 1 ? "s" : ""})
                </h3>
                <p className="text-xs text-muted-foreground">
                  {comparison
                    ? `Agrégé sur ${comparison.turnCount} tour(s) personnage.`
                    : "Coche au moins une session dans la liste."}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    Sévérité min.
                  </label>
                  <Select
                    value={minSeverity}
                    onValueChange={(v) => setMinSeverity(v as SeverityFilter)}
                  >
                    <SelectTrigger className="h-9 text-xs w-full min-w-[160px] sm:w-auto">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Toutes</SelectItem>
                      <SelectItem value="high">Élevée et plus</SelectItem>
                      <SelectItem value="critical">Critique uniquement</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                  <Checkbox
                    checked={showRelative}
                    onCheckedChange={(v) => setShowRelative(Boolean(v))}
                  />
                  <span>Répartition relative</span>
                </label>
              </div>
            </div>

            {comparison ? (
              <>
                <LatencyVisualization
                  avg={comparison.avg}
                  showRelative={showRelative}
                  minSeverity={minSeverity}
                  expandedIds={expandedIds}
                  onToggleExpanded={toggleExpanded}
                  perSessionRows={sessionWaitRows(selectedAggregates)}
                />
                <div className="mt-4">
                  <ServiceComparisonPanel
                    stats={serviceStats}
                    metric={serviceMetric}
                    onMetricChange={setServiceMetric}
                  />
                </div>
                <div className="mt-4">
                  <LatencyEvolutionPanel
                    points={evolutionPoints}
                    serviceFilters={evolutionServiceFilters}
                    onServiceFilterChange={setEvolutionFilter}
                    highlightedSessionId={highlightedEvolutionSessionId}
                    onHighlightSession={setHighlightedEvolutionSessionId}
                  />
                </div>
                <div className="mt-4">
                  <LLMTokenCostPanel sessionIds={selectedAggregates.map((a) => a.session.id)} />
                </div>
              </>

            ) : (
              <p className="text-sm text-muted-foreground py-8 text-center">
                Aucune donnée à comparer. Coche des sessions dans la liste à gauche.
              </p>
            )}
          </div>

          {/* Focused session detail */}
          {focused && (
            <div className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-semibold">{sessionLabel(focused.session)}</h3>
                  <p className="text-[10px] font-mono text-muted-foreground/70">{focused.session.id}</p>
                  <p className="text-xs text-muted-foreground">
                    {focused.turnCount} tour(s) personnage • Game over&nbsp;: {focused.session.game_over_reason || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {focused.lastBlocker?.step ? (
                    <Badge variant="destructive">Budget dépassé : {focused.lastBlocker.step}</Badge>
                  ) : (
                    <Badge variant="secondary">Aucun budget dépassé</Badge>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => setConversationOpen(true)}
                    disabled={!Array.isArray(focused.session.conversation_log) || focused.session.conversation_log.length === 0}
                  >
                    <MessageSquare className="h-3 w-3 mr-1" /> Voir la conversation
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() => setFocusId(null)}
                  >
                    Fermer
                  </Button>
                </div>
              </div>

              {/* Per-turn breakdown */}
              <div>
                <h4 className="text-xs font-semibold uppercase text-muted-foreground mb-2">
                  Détail par tour ({focused.turns.length})
                </h4>
                <ScrollArea className="h-[40vh] border rounded">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        <th className="p-2 text-left">#</th>
                        {STEP_LABELS.map(({ key, label }) => (
                          <th key={key} className="p-2 text-right">{label}</th>
                        ))}
                        <th className="p-2 text-right">Latence</th>
                        <th className="p-2 text-left">Budget dépassé</th>
                      </tr>
                    </thead>
                    <tbody>
                      {focused.turns.map((t) => {
                        const blocker = serviceBlocker(t);
                        return (
                          <tr key={t.index} className="border-t">
                            <td className="p-2 font-mono">{t.index}</td>
                            {STEP_LABELS.map(({ key }) => (
                              <td key={key} className="p-2 text-right font-mono">
                                {key === "gm_post_ms" && !serviceLatency(t, key)
                                  ? t.gmPostStatus === "failed"
                                    ? "échec"
                                    : t.gmPostStatus === "invalid"
                                      ? "invalide"
                                      : "non mesuré"
                                  : fmtMs(serviceLatency(t, key))}
                              </td>
                            ))}
                            <td className="p-2 text-right font-mono font-semibold">{fmtMs(serviceLatencyTotal(t) || undefined)}</td>
                            <td className="p-2">
                              {blocker ? (
                                <Badge variant="destructive" className="text-[10px] py-0 px-1.5">{blocker}</Badge>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </ScrollArea>
              </div>

              <Sheet open={conversationOpen} onOpenChange={setConversationOpen}>
                <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle className="text-base">
                      Conversation — {sessionLabel(focused.session)}
                    </SheetTitle>
                    <SheetDescription className="text-xs font-mono">
                      {focused.session.id}
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-4 space-y-2">
                    {Array.isArray(focused.session.conversation_log) &&
                      focused.session.conversation_log.map((msg: ConversationMessage, i: number) => (
                        <div
                          key={i}
                          className={`text-sm rounded p-2 ${
                            msg.role !== "user"
                              ? "bg-blue-500/10 border border-blue-500/20"
                              : "bg-emerald-500/10 border border-emerald-500/20"
                          }`}
                        >
                          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-2">
                            <span className="font-semibold">
                              {msg.role === "user" ? "Utilisateur" : displayNameForCharacter(msg.spokenWith ?? msg.role)}
                            </span>
                            {msg.pipeline && serviceLatencyTotal(msg.pipeline) > 0 && (
                              <span className="font-mono">latence {fmtMs(serviceLatencyTotal(msg.pipeline))}</span>
                            )}
                            {msg.pipeline && serviceBlocker(msg.pipeline) && (
                              <Badge variant="destructive" className="text-[10px] py-0 px-1.5">
                                budget dépassé : {serviceBlocker(msg.pipeline)}
                              </Badge>
                            )}
                          </div>
                          <div className="whitespace-pre-wrap break-words">{msg.role === "user" ? msg.content : stripEndCallMarkersDeep(msg.content)}</div>
                        </div>
                      ))}
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
