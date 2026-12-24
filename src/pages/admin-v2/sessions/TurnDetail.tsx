import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { gmOfReply, playedState, type ReplyView } from "@/components/admin/sessions/conversation";
import type { GmPostTurnEntry } from "@/components/admin/sessions/sessionTypes";
import type { SessionTelemetry } from "@/components/admin/sessions/sessionReads";
import { gmRunText, promptSummary, ragFoundText, tracesOfReply } from "@/components/admin/sessions/turnDetail";
import { Fold } from "@/components/adminV2/Levels";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { describePromptSections } from "@/services/promptSectionsDigest";
import { emotionLabel, formatModelRequest, type TtsReading } from "@/services/sessionTurnReading";
import { formatSeconds, inputLabel, outputLabel, pipelineSummary, readSouvenirs, serviceLabel, statusLabel, stepLabel } from "@/services/turnDetailReading";
import { AlertTags, Rows, type Row } from "./sessionParts";

function Part({ title, rows, children }: { title: string; rows: readonly Row[]; children?: ReactNode }) {
  if (!children && !rows.some(([, value]) => value)) return null;
  return <section aria-label={title}><h4>{title}</h4><Rows rows={rows} />{children}</section>;
}

interface Props {
  sessionId: string;
  turn: number;
  detail: ReplyView;
  /** Two characters answered this turn: this detail reads one of them. */
  two: boolean;
  gmLog: GmPostTurnEntry[];
  tts: TtsReading | null;
  face: string | null;
  hasLabels: boolean;
  telemetry: SessionTelemetry;
  /** What can be done with the question of the turn. */
  children?: ReactNode;
}

function Traces({ sessionId, turn, detail, two, telemetry: { traceStatus, turnTraces } }: Props) {
  if (traceStatus === "untraced") return null;
  if (traceStatus === "loading" || traceStatus === "idle") return <p>Lecture des traces…</p>;
  if (traceStatus === "error") return <p>Traces illisibles pour cette session.</p>;
  const rows = tracesOfReply(turnTraces, turn, two ? detail.role : null);
  return (
    <>
      {rows.length ? null : <p>Aucun enregistrement de trace pour ce tour.</p>}
      {rows.map((row, index) => (
        <div key={index} className="adm2-lines">
          {row.characterName && rows.length > 1 ? <strong>{row.characterName}</strong> : null}
          {row.search ? <p>Recherche : {row.search}</p> : null}
          {row.chunks.length ? null : <p>Aucun chunk injecté pour ce tour.</p>}
          {row.chunks.map((chunk, at) => <p key={at}><span className="adm2-mono">{chunk.sourceId}</span> · {chunk.scoreLabel}{chunk.excerpt ? ` · ${chunk.excerpt}` : ""}</p>)}
          <p>{formatModelRequest(row.model) ?? "Modèle demandé non enregistré pour ce tour."}</p>
        </div>
      ))}
      <p><Link className="adm2-goto" to={`${adminV2TabPath("pipeline")}?session=${encodeURIComponent(sessionId)}&turn=${turn}`}>Analyser ce tour</Link></p>
    </>
  );
}

/** What happened during a turn, in the order it ran. */
export function TurnDetail(props: Props) {
  const { detail, two, gmLog, tts, face, hasLabels, telemetry } = props;
  const { voice, digest, item } = detail;
  const gm = gmOfReply(detail, gmLog);
  const timings = item?.msg.pipeline;
  const sound = formatSeconds(voice?.firstSoundMs);
  const received = describePromptSections(digest);
  const souvenirs = readSouvenirs(digest?.souvenirs, telemetry.souvenirTitles.titles);
  return (
    <Fold title={`Détail du tour${two ? ` · ${detail.label}` : ""}`} note={sound ? `${sound} avant la voix` : undefined}>
      <div className="adm2-party-detail">
        <AlertTags alerts={detail.alerts} />
        <Part title="Écoute" rows={[
          ["Statut du tour", statusLabel(voice?.status)],
          ["Entrée", inputLabel(voice)],
          ["Transcription", serviceLabel(voice?.stt)],
          ["Micro", voice?.captureError],
        ]} />
        <Part title="Game Master" rows={[
          ["Exécution", gmRunText(gm)],
          ["GM → personnage", gm?.toCharacter],
          ["Conseil pour la suite", gm?.guidance],
          ["Sujets couverts", gm?.topics?.join(", ")],
        ]} />
        <Part title="Ce que le personnage a reçu" rows={[
          ["Prompt", promptSummary(digest)],
          ["Souvenirs (RAG)", ragFoundText(voice)],
          ["État joué", playedState(detail)],
        ]}>{hasLabels ? null : <p className="adm2-help">Aucun thème ni mot-clé enregistré pour ce tour.</p>}</Part>
        <Part title="Réponse" rows={item ? [
          ["Modèle", serviceLabel(voice?.llm)],
          ["Émotion de jeu", emotionLabel(tts)],
          ["Parole TTS", tts?.speechState],
          ["Voix", tts?.model],
          ["Visage", face],
          ["Sortie", outputLabel(voice?.outputMode)],
        ] : []} />
        <Part title="Temps" rows={[
          ["Premier son", sound],
          ["Étapes", pipelineSummary(timings, voice)],
          ["Étape la plus longue", stepLabel(timings?.blocker ?? voice?.blocker)],
        ]} />
        {received || souvenirs.length || telemetry.traceStatus !== "untraced" ? (
          <details className="adm2-party-fine">
            <summary>Sections, souvenirs et chunks</summary>
            {received ? <><p>{received.sent}</p>{received.dropped ? <p className="adm2-party-dropped">{received.dropped}</p> : null}</> : null}
            {souvenirs.length ? (
              <>
                <p>Souvenirs envoyés :</p>
                <ol>{souvenirs.map(({ id, title }) => <li key={id}>{title ?? (telemetry.souvenirTitles.ready ? "Introuvable dans l’index actuel (réindexé depuis, ou titres non lus)" : "Lecture…")} <span className="adm2-mono">{id}</span></li>)}</ol>
              </>
            ) : null}
            <Traces {...props} />
          </details>
        ) : null}
        {props.children}
      </div>
    </Fold>
  );
}
