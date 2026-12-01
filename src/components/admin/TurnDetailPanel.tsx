import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, ScanSearch } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { adminTabPath } from "@/services/adminNavigation";
import { describePromptSections } from "@/services/promptSectionsDigest";
import { emotionLabel, formatModelRequest, tracesForTurn, type TtsReading, type TurnTraceView } from "@/services/sessionTurnReading";
import {
  formatSeconds,
  pipelineSummary,
  inputLabel,
  readSouvenirs,
  outputLabel,
  serviceLabel,
  statusLabel,
  stepLabel,
  type TurnAlert,
  type TurnTimings,
  type VoiceTurnReading,
} from "@/services/turnDetailReading";
import type { PromptSectionsDigest } from "@/types";

export type TraceStatus = "idle" | "untraced" | "loading" | "ready" | "error";


export interface TurnGmView {
  status?: string | null;
  reason?: string | null;
  latencyMs?: number | null;
  model?: string | null;
  toCharacter?: string | null;
  guidance?: string | null;
  topics?: string[];
}

const TONE_CLASSES: Record<TurnAlert["tone"], string> = {
  error: "border-destructive/50 bg-destructive/20 text-red-200",
  warning: "border-amber-400/40 bg-amber-400/10 text-amber-200",
  info: "border-border bg-muted/40 text-muted-foreground",
};

/** Colored chips next to the turn number: problems are seen without opening the detail. */
export function TurnAlertChips({ alerts }: { alerts: TurnAlert[] }) {
  if (!alerts.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" data-testid="turn-alerts" aria-label="Alertes du tour">
      {alerts.map((alert, index) => (
        <li
          key={`${alert.text}-${index}`}
          className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${TONE_CLASSES[alert.tone]}`}
          data-tone={alert.tone}
          role={alert.tone === "error" ? "alert" : undefined}
        >
          {alert.text}
        </li>
      ))}
    </ul>
  );
}

type Row = [label: string, value: ReactNode, testId?: string];

function Section({ title, rows, children }: { title: string; rows: Row[]; children?: ReactNode }) {
  const visible = rows.filter(([, value]) => value !== null && value !== undefined && value !== false && value !== "");
  if (!visible.length && !children) return null;
  return (
    <section className="space-y-1.5" aria-label={title}>
      <h4 className="text-[11px] font-semibold uppercase tracking-wide text-violet-300/90">{title}</h4>
      {visible.length > 0 && (
        <dl className="grid grid-cols-[minmax(7rem,10rem)_1fr] gap-x-3 gap-y-1">
          {visible.map(([label, value, testId]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words text-foreground/90" data-testid={testId}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </section>
  );
}

function promptSummary(digest: PromptSectionsDigest | null | undefined): string | null {
  if (!digest?.sections?.length) return null;
  const dropped = digest.sections.filter((section) => !section.included).length;
  const souvenirs = digest.souvenirs?.length ?? 0;
  return [
    `${digest.systemChars} / ${digest.limitChars} car.`,
    `${souvenirs} souvenir${souvenirs > 1 ? "s" : ""} entier${souvenirs > 1 ? "s" : ""}`,
    dropped ? `${dropped} section${dropped > 1 ? "s" : ""} retirée${dropped > 1 ? "s" : ""}` : "aucune section retirée",
  ].join(" · ");
}

function TraceRows({ sessionId, turn, status, traces, character }: { sessionId: string; turn: number; status: TraceStatus; traces: TurnTraceView[]; character?: string | null }) {
  const link = (
    <Link
      to={`${adminTabPath("pipeline")}?session=${encodeURIComponent(sessionId)}&turn=${turn}`}
      className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:underline"
    >
      <ScanSearch className="h-3 w-3" /> Analyser ce tour
    </Link>
  );
  if (status === "untraced") return null;
  if (status === "loading" || status === "idle") return <p className="text-muted-foreground">Lecture des traces…</p>;
  if (status === "error") return <p className="text-muted-foreground">Traces illisibles pour cette session.</p>;
  const all = tracesForTurn(traces, turn);
  // Lot 3: in a turn answered by two characters, each detail shows its own trace.
  const rows = character && all.length > 1
    ? all.filter((row) => (row.characterName ?? "").toLowerCase() === character.toLowerCase())
    : all;
  return (
    <div className="space-y-1" data-testid="turn-trace">
      {rows.length === 0 && <p className="text-muted-foreground">Aucun enregistrement de trace pour ce tour.</p>}
      {rows.map((row) => (
        <div key={`${row.turnIndex}-${row.characterName || "personnage"}`} className="space-y-0.5">
          {row.characterName && rows.length > 1 && <p className="font-semibold text-foreground">{row.characterName}</p>}
          {row.search && <p className="break-words text-muted-foreground" data-testid="turn-search">Recherche : {row.search}</p>}
          {row.chunks.length === 0 && <p className="text-muted-foreground">Aucun chunk injecté pour ce tour.</p>}
          {row.chunks.map((chunk, index) => (
            <p key={`${chunk.sourceId}-${index}`} className="break-words text-muted-foreground" data-testid="turn-chunk">
              <span className="font-mono text-foreground/80">{chunk.sourceId}</span>
              {` · ${chunk.scoreLabel}`}
              {chunk.excerpt ? ` · ${chunk.excerpt}` : ""}
            </p>
          ))}
          <p className="text-muted-foreground" data-testid="turn-model">
            {formatModelRequest(row.model) ?? "Modèle demandé non enregistré pour ce tour."}
          </p>
        </div>
      ))}
      {link}
    </div>
  );
}

export interface TurnDetailPanelProps {
  sessionId: string;
  turn: number;
  hasReply: boolean;
  alerts: TurnAlert[];
  voice?: VoiceTurnReading;
  gm: TurnGmView | null;
  playedState?: string | null;
  tts?: TtsReading | null;
  face?: string | null;
  timings?: TurnTimings;
  digest?: PromptSectionsDigest | null;
  hasLabels: boolean;
  traceStatus: TraceStatus;
  traces: TurnTraceView[];
  /** Lot 3 — set when two characters answered this turn: the detail reads one of them. */
  character?: { key: string; label: string } | null;
  /** Lot 3 — souvenir id → readable heading, from the readable RAG index. */
  souvenirTitles?: ReadonlyMap<string, string>;
  /** False while the souvenir headings are being read. */
  souvenirTitlesReady?: boolean;
  pin?: { checked: boolean; disabled: boolean; storageMissing: boolean; onChange: (checked: boolean) => void } | null;
}

/**
 * « Détail du tour », grouped in the order the turn ran: what was heard, what the
 * Game Master decided, what the character received, how it answered, how long it
 * took. Lists of sections, souvenirs and chunks stay in a nested fold.
 */
export function TurnDetailPanel(props: TurnDetailPanelProps) {
  const { voice, gm, tts, digest } = props;
  const received = describePromptSections(digest);
  const timings = pipelineSummary(props.timings, voice);
  const souvenirs = readSouvenirs(digest?.souvenirs, props.souvenirTitles ?? new Map());
  const blocker = stepLabel(props.timings?.blocker ?? voice?.blocker);
  const emotion = emotionLabel(tts);
  const gmStatus = gm?.status
    ? [gm.status, gm.reason && gm.reason !== gm.status ? gm.reason : null, typeof gm.latencyMs === "number" ? `${gm.latencyMs} ms` : null, gm.model]
      .filter(Boolean).join(" · ")
    : null;
  const ragFound = typeof voice?.ragMatches === "number" ? `${voice.ragMatches} trouvé${voice.ragMatches > 1 ? "s" : ""}` : null;
  const hasFineDetail = Boolean(received || digest?.souvenirs?.length || props.traceStatus !== "untraced");

  return (
    <details className="rounded-md border border-border/60 bg-muted/10 text-xs" data-testid="turn-detail">
      <summary className="cursor-pointer select-none px-3 py-2 font-medium text-foreground/80">
        <span>Détail du tour{props.character ? ` · ${props.character.label}` : ""}</span>
      </summary>
      <div className="space-y-4 border-t border-border/60 px-3 pb-3 pt-3">
        {props.alerts.length > 0 && <TurnAlertChips alerts={props.alerts} />}

        <Section
          title="Écoute"
          rows={[
            ["Statut du tour", statusLabel(voice?.status)],
            ["Entrée", inputLabel(voice)],
            ["Transcription", serviceLabel(voice?.stt)],
            ["Micro", voice?.captureError ?? null],
          ]}
        />

        <Section
          title="Game Master"
          rows={[
            ["Exécution", gmStatus],
            ["GM → personnage", gm?.toCharacter ?? null, "gm-to-character-reply"],
            ["Conseil pour la suite", gm?.guidance ?? null],
            ["Sujets couverts", gm?.topics?.length ? gm.topics.join(", ") : null],
          ]}
        />

        <Section
          title="Ce que le personnage a reçu"
          rows={[
            ["Prompt", promptSummary(digest), "turn-prompt-summary"],
            ["Souvenirs (RAG)", ragFound],
            ["État joué", props.playedState ?? null],
          ]}
        >
          {!props.hasLabels && <p className="text-muted-foreground">Aucun thème ni mot-clé enregistré pour ce tour.</p>}
        </Section>

        <Section
          title="Réponse"
          rows={props.hasReply ? [
            ["Modèle", serviceLabel(voice?.llm)],
            ["Émotion de jeu", emotion, "turn-emotion"],
            ["Parole TTS", tts?.speechState ?? null],
            ["Voix", tts?.model ?? null],
            ["Visage", props.face ?? null, "turn-face"],
            ["Sortie", outputLabel(voice?.outputMode)],
          ] : []}
        />

        <Section
          title="Temps"
          rows={[
            ["Premier son", formatSeconds(voice?.firstSoundMs)],
            ["Étapes", timings, "turn-pipeline"],
            ["Étape la plus longue", blocker],
          ]}
        />

        {hasFineDetail && (
          <details className="rounded border border-border/50 bg-background/40" data-testid="turn-fine-detail">
            <summary className="cursor-pointer select-none px-2 py-1.5 text-muted-foreground">Sections, souvenirs et chunks</summary>
            <div className="space-y-2 px-2 pb-2">
              {received && (
                <div data-testid="turn-prompt-sections" className="space-y-0.5 text-muted-foreground">
                  <p>{received.sent}</p>
                  {received.dropped && <p className="text-amber-200/90">{received.dropped}</p>}
                </div>
              )}
              {souvenirs.length > 0 && (
                <div className="space-y-0.5 text-muted-foreground" data-testid="turn-souvenirs">
                  <p>Souvenirs envoyés :</p>
                  <ol className="list-decimal space-y-0.5 pl-5">
                    {souvenirs.map((souvenir) => (
                      <li key={souvenir.id} className="break-words" data-testid="turn-souvenir">
                        <span className="text-foreground/90">
                          {souvenir.title ?? (props.souvenirTitlesReady === false ? "Lecture…" : "Introuvable dans l'index actuel (réindexé depuis)")}
                        </span>
                        <span className="ml-1 font-mono text-[10px] text-muted-foreground/70">{souvenir.id}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <TraceRows sessionId={props.sessionId} turn={props.turn} status={props.traceStatus} traces={props.traces} character={props.character?.key} />
            </div>
          </details>
        )}

        {props.pin && (
          <div className="space-y-1">
            <label className="flex w-fit items-center gap-1.5 text-[11px] text-muted-foreground/80">
              <Checkbox
                checked={props.pin.checked}
                disabled={props.pin.disabled}
                onCheckedChange={(checked) => props.pin?.onChange(checked === true)}
                aria-label="Épingler pour le laboratoire RAG"
              />
              <FlaskConical className="h-3 w-3" />
              <span>{props.pin.storageMissing ? "Migration Laboratoire RAG requise" : "Épingler pour le laboratoire RAG"}</span>
            </label>
            <p className="text-[11px] text-muted-foreground/70">
              Propose cette question (★) dans les « Questions fréquentes » du{" "}
              <Link to={adminTabPath("max-test")} className="text-primary hover:underline">Laboratoire RAG</Link>
              , pour tester les souvenirs qu'elle fait remonter. Sans effet sur les conversations.
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
