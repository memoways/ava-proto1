import { displayNameForCharacter } from "@/services/characterRegistry";
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isOutsideList, type VideoLabelLists } from "@/services/videoLabelVocabulary";
import type { DecisionSession, DecisionTurn, MechanismFilter, ThemeEvolution, VideoDecisionReport } from "@/services/videoDecisionLog";
import AfterCallFeedback from "@/components/AfterCallFeedback";
import CinematicFeedbackPanel from "@/components/CinematicFeedbackPanel";
import { useVideoDecisions } from "@/components/useVideoDecisions";
import { bandEmphasized, bandPath, flowCaption, flowSources, formatFlowCount, layoutSankey, nodeCaption, percent, type SankeyHover } from "@/services/videoDecisionSankey";

function mechanismLabel(mechanism: DecisionTurn["mechanism"]): string {
  if (mechanism === "extract") return "Extrait";
  if (mechanism === "unknown") return "Ancien journal";
  return "Cinématique";
}

function mechanismNote(mechanism: DecisionTurn["mechanism"]): string | null {
  if (mechanism === "overlay") return "Cinématique montrée pendant que le personnage parle.";
  if (mechanism === "game_master") return "Cinématique qui coupe la conversation.";
  if (mechanism === "extract") return "Extrait du film.";
  return null;
}

function characterLabel(character: string | null): string {
  return character ? displayNameForCharacter(character) : "—";
}

function videoCountWords(played: number): string {
  return `vidéo${played > 1 ? "s" : ""} jouée${played > 1 ? "s" : ""}`;
}

function Bar({ label, count, total }: { label: string; count: number; total: number }) {
  const share = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="grid grid-cols-[minmax(8rem,14rem)_1fr_auto] items-center gap-2 text-sm">
      <span className="truncate text-foreground">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
      </span>
      <span className="tabular-nums text-muted-foreground">{count} · {share} %</span>
    </div>
  );
}

function Sankey({ flow, evolution }: { flow: ThemeEvolution; evolution: boolean }) {
  const [hover, setHover] = useState<SankeyHover | null>(null);
  const layout = useMemo(() => layoutSankey(flow), [flow]);

  if (flow.columns.length === 0) {
    return <p className="text-sm text-muted-foreground">{evolution ? "Aucune vidéo jouée sur cette période, donc pas d'évolution." : "Pas assez de thèmes GM sur cette période pour tracer un flux."}</p>;
  }

  const sources = flowSources(layout);
  const caption = flowCaption(flow, layout, evolution, hover);

  return (
    <div className="space-y-3" data-testid="video-decision-sankey">
      <div className="overflow-x-auto">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="text-foreground"
          role="img"
          aria-label={evolution ? "Évolution des thèmes d'une vidéo jouée à la suivante" : "Flux des thèmes vers les vidéos"}
        >
          {layout.bands.map((band) => {
            const active = bandEmphasized(band, hover);
            const title = `${band.source} → ${band.target} : ${formatFlowCount(band.count)}`;
            return (
              <path
                key={band.key}
                d={bandPath(band)}
                data-testid="sankey-band"
                fill="currentColor"
                fillOpacity={active ? 0.72 : hover ? 0.12 : 0.5}
                className="text-primary"
                onMouseEnter={() => setHover({ kind: "band", band })}
                onMouseLeave={() => setHover(null)}
              >
                <title>{title}</title>
              </path>
            );
          })}
          {layout.columns.map((column) => {
            const total = column.nodes.reduce((sum, node) => sum + node.count, 0);
            return (
              <g key={column.label}>
                <text x={column.x} y={16} textAnchor="middle" className="fill-muted-foreground text-[11px]">{column.label}</text>
                {column.nodes.map((node) => {
                  const last = node.column === layout.columns.length - 1 && layout.columns.length > 1;
                  return (
                    <g key={`${column.label}-${node.name}`} onMouseEnter={() => setHover({ kind: "node", column: node.column, name: node.name })} onMouseLeave={() => setHover(null)}>
                      <rect x={node.x} y={node.y} width={10} height={Math.max(node.h, 1)} className="fill-primary" />
                      <text
                        x={last ? node.x + 16 : node.x - 8}
                        y={node.y + node.h / 2}
                        textAnchor={last ? "start" : "end"}
                        dominantBaseline="middle"
                        className="fill-foreground stroke-background text-[11px]"
                        strokeWidth={3}
                        style={{ paintOrder: "stroke" }}
                      >
                        {nodeCaption(node.name, node.count, total)}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="min-h-6 text-sm text-muted-foreground" data-testid="sankey-hover">{caption}</p>
      {!evolution && (
        <div className="space-y-1">
          {sources.map((source) => (
            <Collapsible key={source.name} className="rounded-md border">
              <CollapsibleTrigger className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm [&[data-state=open]>svg]:rotate-90">
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform" />
                <span className="font-medium">{source.name}</span>
                <span className="tabular-nums text-muted-foreground">{formatFlowCount(source.count)} · {source.share} %</span>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-1 px-9 pb-2 text-sm text-muted-foreground">
                {source.destinations.map((band) => (
                  <p key={band.key}>
                    {band.target} · {formatFlowCount(band.count)} · {percent(band.count, source.count)} % de {source.name}
                  </p>
                ))}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      )}
    </div>
  );
}

function LabelMark({ label, list }: { label: string; list: readonly string[] | null | undefined }) {
  const outside = Boolean(list && isOutsideList(label, list));
  return (
    <span className="text-xs text-primary">
      {label}
      {outside && <span className="text-amber-700 dark:text-amber-300" data-testid="label-outside">hors liste</span>}
    </span>
  );
}

function TurnRow({ turn, vocabulary, onFeedbackSaved }: { turn: DecisionTurn; vocabulary: VideoLabelLists | null; onFeedbackSaved?: () => void }) {
  const cinematicPlayed = turn.outcome === "played" && turn.mechanism !== "extract" && Boolean(turn.videoId);
  return (
    <Collapsible className="border-t py-2" data-testid="video-decision-turn">
      <CollapsibleTrigger className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 text-left text-sm">
        <span className="font-medium">Tour {turn.turnIndex ?? "—"}</span>
        <span className="text-muted-foreground">{characterLabel(turn.character)}</span>
        <Badge variant="outline">{mechanismLabel(turn.mechanism)}</Badge>
        <Badge variant={turn.outcome === "played" ? "default" : "secondary"}>
          {turn.outcome === "played" ? turn.videoTitle ?? "vidéo jouée" : turn.reasonLabel}
        </Badge>
        {turn.themes.map((theme) => <LabelMark key={`t-${theme}`} label={theme} list={vocabulary?.themes} />)}
        {(turn.emotions ?? []).map((emotion) => <LabelMark key={`e-${emotion}`} label={emotion} list={vocabulary?.emotions} />)}
        {(turn.stakes ?? []).map((stake) => <LabelMark key={`s-${stake}`} label={stake} list={vocabulary?.stakes} />)}
        {turn.liveRatingScore != null && <Badge variant="outline" data-testid="video-decision-live-score">note {turn.liveRatingScore}/5</Badge>}
        {turn.adminRatingScore != null && <Badge variant="outline" data-testid="video-decision-admin-score">après coup {turn.adminRatingScore}/5</Badge>}
        {turn.liveComments?.length ? <Badge variant="outline" data-testid="video-decision-comment-count">{turn.liveComments.length} commentaire{turn.liveComments.length > 1 ? "s" : ""}</Badge> : null}
        {turn.quote && <span className="text-muted-foreground">{turn.quote}</span>}
        {turn.degraded && <span className="text-xs text-muted-foreground">journal partiel</span>}
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2 pl-1 text-xs text-muted-foreground">
        {mechanismNote(turn.mechanism) && <p>{mechanismNote(turn.mechanism)}</p>}
        {turn.outcome === "played" && <p>Vidéo : {turn.videoTitle}{turn.confidence != null ? ` · confiance ${turn.confidence}` : ""}</p>}
        {turn.quote && <p data-testid="video-decision-quote">{turn.quote}</p>}
        {turn.replyExcerpt && <p>Réplique : « {turn.replyExcerpt} »</p>}
        {turn.userExcerpt && <p>Joueur : « {turn.userExcerpt} »</p>}
        {turn.memoryLine && <p data-testid="video-decision-memory">{turn.memoryLine}</p>}
        {turn.afterReplyLine && <p data-testid="video-decision-after-reply">{turn.afterReplyLine}</p>}
        {turn.liveRatingLine && <p data-testid="video-decision-live-rating" className="font-medium text-amber-700 dark:text-amber-300">{turn.liveRatingLine}</p>}
        {turn.liveComments?.map((line, index) => <p key={index} data-testid="video-decision-live-comment" className="text-amber-700 dark:text-amber-300">{line}</p>)}
        {turn.adminRatingLine && <p data-testid="video-decision-admin-rating" className="font-medium text-sky-700 dark:text-sky-300">{turn.adminRatingLine}</p>}
        {turn.adminComments?.map((line, index) => <p key={index} data-testid="video-decision-admin-comment" className="text-sky-700 dark:text-sky-300">{line}</p>)}
        <p>
          Candidates{turn.candidateCount != null ? ` (${turn.candidateCount})` : ""} :{" "}
          {turn.candidates.length ? turn.candidates.map((candidate) => candidate.title).join(", ") : "non enregistrées"}
        </p>
        {turn.excluded.length > 0 && (
          <ul>
            {turn.excluded.map((entry) => (
              <li key={entry.reason}>Écartées · {entry.label} : {entry.titles.join(", ")}</li>
            ))}
          </ul>
        )}
        {turn.topics.length > 0 && <p>Sujets GM : {turn.topics.join(", ")}</p>}
        {(cinematicPlayed || turn.outcome === "skipped") && (
          <AfterCallFeedback
            played={cinematicPlayed}
            onSaved={onFeedbackSaved}
            target={{
              sessionId: turn.sessionId,
              turnIndex: turn.turnIndex,
              turnId: turn.turnId,
              videoId: cinematicPlayed ? turn.videoId : null,
              replyExcerpt: turn.replyExcerpt,
              userExcerpt: turn.userExcerpt,
            }}
          />
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function SessionList({ sessions, vocabulary, onFeedbackSaved, openSession }: {
  sessions: DecisionSession[];
  vocabulary: VideoLabelLists | null;
  onFeedbackSaved?: () => void;
  /** Session shown open at first (new admin: the one of the address). */
  openSession?: string | null;
}) {
  if (sessions.length === 0) return <p className="text-sm text-muted-foreground">Aucune décision pour ces filtres.</p>;
  return (
    <div className="space-y-2">
      {sessions.map((session) => {
        const played = session.turns.filter((turn) => turn.outcome === "played").length;
        const skipped = session.turns.length - played;
        return (
          <Collapsible key={session.sessionId} defaultOpen={openSession ? session.sessionId === openSession : undefined} className="rounded-lg border bg-card" data-testid="video-decision-session">
            <CollapsibleTrigger className="flex w-full items-center gap-3 p-3 text-left [&[data-state=open]>svg]:rotate-90">
              <ChevronRight className="h-4 w-4 shrink-0 transition-transform" />
              <span className="min-w-0 flex-1 text-sm font-semibold">{session.title}</span>
              <span className="shrink-0 text-sm text-muted-foreground">
                <span className="text-2xl font-semibold tabular-nums leading-none text-foreground">{played}</span>
                {` ${videoCountWords(played)}`}
                {skipped > 0 ? ` · ${skipped} écartée${skipped > 1 ? "s" : ""}` : ""}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent className="px-3 pb-3">
              {session.turns.map((turn) => <TurnRow key={turn.key} turn={turn} vocabulary={vocabulary} onFeedbackSaved={onFeedbackSaved} />)}
              {session.liveComments?.length ? (
                <div className="border-t py-2 text-xs text-amber-700 dark:text-amber-300" data-testid="video-decision-session-comments">
                  <p className="font-medium">Commentaires sur des tours sans décision vidéo au journal</p>
                  {session.liveComments.map((line, index) => <p key={index}>{line}</p>)}
                </div>
              ) : null}
              {session.adminComments?.length ? (
                <div className="border-t py-2 text-xs text-sky-700 dark:text-sky-300" data-testid="video-decision-session-admin-comments">
                  <p className="font-medium">Retours après coup sur des tours absents du journal</p>
                  {session.adminComments.map((line, index) => <p key={index}>{line}</p>)}
                </div>
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </div>
  );
}

/** What could not be read, or was read empty. */
export function ReportMessages({ report, loading, failed }: { report: VideoDecisionReport | null; loading: boolean; failed: string | null }) {
  return (
    <>
      {loading && <p className="text-sm text-muted-foreground">Lecture du journal…</p>}
      {failed && <p role="alert" className="text-sm text-destructive">{failed}</p>}
      {report?.error && <p role="alert" className="text-sm text-destructive">{report.error}</p>}
      {report?.zeroRows && !report.error && (
        <p className="text-sm text-amber-700 dark:text-amber-300" data-testid="video-decisions-empty">
          Aucune ligne renvoyée sur cette période. Une lecture bloquée par les règles d'accès renvoie aussi zéro ligne, sans erreur.
        </p>
      )}
      {report?.catalogUnreadable && <p className="text-sm text-amber-700 dark:text-amber-300">Les titres de vidéos n'ont pas pu être lus : les identifiants sont affichés tels quels.</p>}
      {report?.themesUnreadable && <p className="text-sm text-amber-700 dark:text-amber-300">Les thèmes du Game Master n'ont pas pu être lus pour ces sessions.</p>}
      {report?.vocabularyError && <p role="alert" className="text-sm text-destructive">{report.vocabularyError}</p>}
      {report?.truncated && <p className="text-sm text-muted-foreground">Journal tronqué aux 5 000 événements les plus anciens de la période.</p>}
    </>
  );
}

export default function VideoDecisionsTab() {
  const {
    days, setDays, mechanism, setMechanism, sessionId, setSessionId, flow, setFlow, setDimension, unrated, setUnrated,
    report, loading, failed, reload, reloadKey, sessions, dimensions, activeDimension, dimensionWord, drawnFlow, criteria, outcomes,
  } = useVideoDecisions();

  return (
    <div className="space-y-4" data-testid="video-decisions-tab">
      <div>
        <h2 className="text-lg font-semibold">Décisions vidéo</h2>
        <p className="text-sm text-muted-foreground">Pourquoi une vidéo a été jouée ou écartée, et ce qu'en pensent les testeurs. Rien ne change en jeu : les notes et commentaires ne vont ni aux personnages ni au Game Master.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={days === 7 ? "default" : "outline"} onClick={() => setDays(7)}>7 jours</Button>
        <Button size="sm" variant={days === 30 ? "default" : "outline"} onClick={() => setDays(30)}>30 jours</Button>
        <Select value={mechanism} onValueChange={(value) => setMechanism(value as MechanismFilter)}>
          <SelectTrigger className="w-44" aria-label="Mécanisme"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes</SelectItem>
            <SelectItem value="cinematic">Cinématiques</SelectItem>
            <SelectItem value="extract">Extraits</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant={unrated ? "default" : "outline"} aria-pressed={unrated} onClick={() => setUnrated((value) => !value)} data-testid="video-decisions-unrated">
          Non notées
        </Button>
        <Select value={sessionId} onValueChange={setSessionId}>
          <SelectTrigger className="w-[min(40rem,100%)]" aria-label="Session"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les sessions</SelectItem>
            {(report?.sessions ?? []).map((session) => (
              <SelectItem key={session.sessionId} value={session.sessionId}>
                {session.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <ReportMessages report={report} loading={loading} failed={failed} />

      <Tabs defaultValue="sessions">
        <TabsList>
          <TabsTrigger value="sessions">Par session</TabsTrigger>
          <TabsTrigger value="themes">Par thèmes</TabsTrigger>
          <TabsTrigger value="criteria">Synthèse</TabsTrigger>
          <TabsTrigger value="feedback">Retours cinématiques</TabsTrigger>
        </TabsList>
        <TabsContent value="sessions" className="mt-3">
          <SessionList sessions={sessions} vocabulary={report?.vocabulary ?? null} onFeedbackSaved={reload} />
        </TabsContent>
        <TabsContent value="themes" className="mt-3 space-y-3">
          {(dimensions.emotion || dimensions.stake) && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={activeDimension === "themes" ? "default" : "outline"} onClick={() => setDimension("themes")}>Thèmes</Button>
              {dimensions.emotion && <Button size="sm" variant={activeDimension === "emotions" ? "default" : "outline"} onClick={() => setDimension("emotions")}>Émotion</Button>}
              {dimensions.stake && <Button size="sm" variant={activeDimension === "stakes" ? "default" : "outline"} onClick={() => setDimension("stakes")}>Enjeu</Button>}
            </div>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant={flow === "videos" ? "default" : "outline"} onClick={() => setFlow("videos")}>
              {activeDimension === "themes" ? "Thèmes → vidéos" : `${dimensionWord[0].toUpperCase()}${dimensionWord.slice(1)} → vidéos`}
            </Button>
            <Button size="sm" variant={flow === "themes" ? "default" : "outline"} onClick={() => setFlow("themes")}>
              {activeDimension === "themes" ? "Évolution des thèmes" : `Évolution des ${dimensionWord}`}
            </Button>
          </div>
          <Sankey
            evolution={flow === "themes"}
            flow={drawnFlow}
          />
        </TabsContent>
        <TabsContent value="criteria" className="mt-3 space-y-4">
          <p className="text-sm">
            {criteria.turns === 0
              ? "Aucune décision à résumer."
              : `${criteria.played} jouée${criteria.played > 1 ? "s" : ""} · ${criteria.skipped} écartée${criteria.skipped > 1 ? "s" : ""} sur ${criteria.turns}`}
          </p>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Par motif</h3>
            {outcomes.map((entry) => <Bar key={entry.key} label={entry.label} count={entry.count} total={criteria.turns} />)}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Confiance</h3>
            {criteria.confidence.filter((bucket) => bucket.count > 0).map((bucket) => (
              <Bar key={bucket.label} label={bucket.label} count={bucket.count} total={criteria.turns} />
            ))}
          </div>
          {criteria.linkDetails.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Liens</h3>
              {criteria.linkDetails.map((entry) => <Bar key={entry.detail} label={entry.label} count={entry.count} total={criteria.turns} />)}
            </div>
          )}
        </TabsContent>
        <TabsContent value="feedback" className="mt-3">
          <CinematicFeedbackPanel days={days} reloadKey={reloadKey} decisionTurns={report?.turns ?? []} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
