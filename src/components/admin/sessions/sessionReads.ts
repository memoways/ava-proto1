import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AVATAR_VIDEO_EVENTS, readAvatarVideo, type VideoSessionReading } from "@/services/avatarVideoReading";
import { indexTtsByTurn, readTurnTrace, type TtsReading, type TurnTraceView } from "@/services/sessionTurnReading";
import { alignFinishedTurns, indexVoiceTurns, souvenirTitle, type VoiceTurnReading } from "@/services/turnDetailReading";
import type { AvatarAvSyncRecord } from "@/services/voiceTelemetry";
import type { AvatarCueObservation } from "@/services/voiceTurnTelemetryV2";
import { sessionLog } from "./conversation";
import type { FaceCueRow, SessionRow } from "./sessionTypes";
import type { TraceStatus } from "./turnDetail";

type Rows = Array<Record<string, unknown>>;
interface Answer { data: unknown; error?: { message: string } | null }
const ROWS = 500;

/** What a read says besides its rows: why it failed, or that it stops at its limit. The current admin shows neither. */
const problemOf = (what: string, { data, error }: Answer, limit: number): string | null => {
  if (error) return `${what} : lecture refusée (${error.message}).`;
  return Array.isArray(data) && data.length >= limit ? `${what} : seules les ${limit} premières lignes sont lues.` : null;
};

/** Only telemetry already written per turn, read through narrow JSON paths. */
export async function readVoiceTurns(sessionId: string): Promise<{ faceRows: FaceCueRow[]; voiceByTurn: Map<number, VoiceTurnReading>; problems: string[] }> {
  const finished = supabase.from("voice_turn_events" as never)
    .select("turn_index,event_name,created_at,character:metadata_json->>character,cue:metadata_json->avatar_cue,status:metadata_json->>status,input_mode:metadata_json->>input_mode,services:metadata_json->services,first_sound:metadata_json->durations->origin_to_output_estimated_ms,capture_error:metadata_json->capture_error,output_stream:metadata_json->output_stream")
    .eq("session_id", sessionId).eq("event_name", "voice_turn_finished")
    .order("created_at", { ascending: true }).limit(ROWS);
  const completed = supabase.from("voice_turn_events" as never)
    .select("turn_index,event_name,created_at,severity,blocker_step,character:metadata_json->>character,trigger:metadata_json->>stt_trigger,error_type:metadata_json->>error_type,had_fallback:metadata_json->had_fallback,rag_matches:metadata_json->rag->matches_count,tts_failed:metadata_json->tts_segments_failed,stt_ms:metadata_json->t_stt_total_ms,tts_first_byte_ms:metadata_json->t_tts_first_byte_ms,video_wait_ms:metadata_json->t_video_wait_ms")
    .eq("session_id", sessionId).eq("event_name", "voice_turn_completed")
    .order("created_at", { ascending: true }).limit(ROWS);
  const [finishedResult, completedResult] = await Promise.all([finished, completed]);
  const completedRows = (completedResult.data ?? []) as unknown as Rows;
  // Lot 4: a reply's finished row can carry the next turn_index; read it at its completed row's turn.
  const finishedRows = alignFinishedTurns((finishedResult.data ?? []) as unknown as Rows, completedRows);
  return {
    faceRows: finishedRows as unknown as FaceCueRow[],
    voiceByTurn: indexVoiceTurns([...finishedRows, ...completedRows]),
    problems: [problemOf("Mesures de la voix", finishedResult, ROWS), problemOf("Étapes des tours", completedResult, ROWS)].filter((text): text is string => text !== null),
  };
}

export interface SessionTelemetry {
  faceRows: FaceCueRow[];
  ttsByTurn: Map<number, TtsReading>;
  voiceByTurn: Map<number, VoiceTurnReading>;
  video: VideoSessionReading | null;
  souvenirTitles: { titles: Map<string, string>; ready: boolean };
  turnTraces: TurnTraceView[];
  traceStatus: TraceStatus;
  /** Session these measures belong to, reads still running, and what could not be read. */
  sessionId: string | null;
  pending: number;
  problems: string[];
}

/** The measures shown beside the conversation of the open session. */
export function useSessionTelemetry(selected: SessionRow | null): SessionTelemetry {
  const [faceRows, setFaceRows] = useState<FaceCueRow[]>([]);
  const [ttsByTurn, setTtsByTurn] = useState<Map<number, TtsReading>>(new Map());
  const [voiceByTurn, setVoiceByTurn] = useState<Map<number, VoiceTurnReading>>(new Map());
  const [video, setVideo] = useState<VideoSessionReading | null>(null);
  const [souvenirTitles, setSouvenirTitles] = useState<SessionTelemetry["souvenirTitles"]>({ titles: new Map(), ready: true });
  const [turnTraces, setTurnTraces] = useState<TurnTraceView[]>([]);
  const [traceStatus, setTraceStatus] = useState<TraceStatus>("idle");
  const [reading, setReading] = useState<Pick<SessionTelemetry, "sessionId" | "pending" | "problems">>({ sessionId: null, pending: 0, problems: [] });

  useEffect(() => {
    setFaceRows([]);
    setTtsByTurn(new Map());
    setVoiceByTurn(new Map());
    setVideo(null);
    setTurnTraces([]);
    if (!selected) {
      setTraceStatus("idle");
      setReading({ sessionId: null, pending: 0, problems: [] });
      return;
    }
    let active = true;
    const sessionId = selected.id;
    setTraceStatus(selected.diagnostic_trace_enabled ? "loading" : "untraced");
    // Turn detail lot 3: headings of the souvenirs sent, from the readable RAG index (public read).
    const souvenirIds = [...new Set(sessionLog(selected).flatMap((msg) => msg.pipeline?.prompt?.souvenirs ?? []))].slice(0, 300);
    setSouvenirTitles({ titles: new Map(), ready: souvenirIds.length === 0 });
    setReading({ sessionId, pending: 3 + (souvenirIds.length ? 1 : 0) + (selected.diagnostic_trace_enabled ? 1 : 0), problems: [] });
    const done = (...problems: Array<string | null>) => {
      const said = problems.filter((text): text is string => text !== null);
      setReading((current) => ({ ...current, pending: current.pending - 1, problems: [...current.problems, ...said] }));
    };
    if (souvenirIds.length) {
      void supabase.from("embeddings").select("id,content").in("id", souvenirIds)
        .then(({ data, error }) => {
          if (!active) return;
          const titles = new Map<string, string>();
          for (const row of data ?? []) {
            const title = souvenirTitle(row.content);
            if (title) titles.set(row.id, title);
          }
          setSouvenirTitles({ titles, ready: true });
          done(problemOf("Titres des souvenirs", { data, error }, Infinity));
        });
    }
    void readVoiceTurns(sessionId).then((voice) => {
      if (!active) return;
      setFaceRows(voice.faceRows);
      setVoiceByTurn(voice.voiceByTurn);
      done(...voice.problems);
    });
    void supabase.from("voice_turn_events" as never)
      .select("event_name,turn_index,metadata_json")
      .eq("session_id", sessionId).in("event_name", [...AVATAR_VIDEO_EVENTS])
      .order("created_at", { ascending: true }).limit(ROWS)
      .then((answer) => {
        if (!active) return;
        setVideo(readAvatarVideo(answer.data ?? []));
        done(problemOf("Flux vidéo", answer, ROWS));
      });
    void supabase.from("audio_latencies" as never)
      .select("turn_index,metadata_json")
      .eq("session_id", sessionId).eq("direction", "out")
      .order("created_at", { ascending: true }).limit(ROWS)
      .then((answer) => {
        if (!active) return;
        setTtsByTurn(indexTtsByTurn((answer.data ?? []) as Array<{ turn_index?: unknown; metadata_json?: unknown }>));
        done(problemOf("Voix et émotion de jeu", answer, ROWS));
      });
    if (selected.diagnostic_trace_enabled) {
      void supabase.from("conversation_turn_traces" as never)
        .select("turn_index,character_name,matches:trace->rag->matches,settings:trace->maxCall->requestedSettings,search:trace->rag->request")
        .eq("session_id", sessionId)
        .order("turn_index", { ascending: true }).limit(200)
        .then((answer) => {
          if (!active) return;
          done(problemOf("Traces", answer, 200));
          if (answer.error) {
            setTurnTraces([]);
            setTraceStatus("error");
            return;
          }
          setTurnTraces(((answer.data ?? []) as Array<{ turn_index?: unknown; character_name?: unknown; matches?: unknown; settings?: unknown; search?: unknown }>)
            .map(readTurnTrace)
            .filter((row): row is TurnTraceView => row != null));
          setTraceStatus("ready");
        });
    }
    return () => { active = false; };
  }, [selected]);

  return { faceRows, ttsByTurn, voiceByTurn, video, souvenirTitles, turnTraces, traceStatus, ...reading };
}

/** Rows of one session, with what went wrong. `load` is a function of this module: stable. */
function useSessionRows<T>(sessionId: string, load: (sessionId: string) => PromiseLike<Answer>, what: string, limit: number) {
  const [state, setState] = useState<{ sessionId: string; rows: T[]; ready: boolean; problem: string | null }>({ sessionId, rows: [], ready: false, problem: null });
  useEffect(() => {
    let active = true;
    setState({ sessionId, rows: [], ready: false, problem: null });
    void load(sessionId).then((answer) => {
      if (active) setState({ sessionId, rows: (answer.data ?? []) as T[], ready: true, problem: problemOf(what, answer, limit) });
    });
    return () => { active = false; };
  }, [sessionId, load, what, limit]);
  return state;
}

export const HANDOFF_STAGES: Record<string, string> = {
  handoff_validated: 'Moteur : consentement validé', handoff_proposed: 'Offre disponible',
  handoff_accepted: 'Joueur : clic', handoff_executed: 'Personnage connecté',
  handoff_refused: 'Joueur : rester', handoff_revoked: 'Offre révoquée', handoff_blocked: 'Passage bloqué',
};
export interface HandoffEvent {
  event_key: string; event_type: string; turn_index: number | null;
  payload: { stage?: string; blockedReason?: string; gmRecommends?: boolean };
}
const loadHandoffs = (sessionId: string) => supabase.from('experience_events' as never).select('event_key,event_type,turn_index,payload')
  .eq('session_id', sessionId).order('created_at', { ascending: true }).limit(500);

export function useHandoffs(sessionId: string) {
  const { rows, ready, problem } = useSessionRows<HandoffEvent>(sessionId, loadHandoffs, "Passages entre personnages", 500);
  return { handoffs: rows.filter(e => HANDOFF_STAGES[e.event_type]), ready, problem };
}

const loadCues = (sessionId: string) => supabase.from('voice_turn_events' as never)
  .select('turn_index,character:metadata_json->>character,cue:metadata_json->avatar_cue')
  .eq('session_id', sessionId).eq('event_name', 'voice_turn_finished')
  .order('created_at', { ascending: true }).limit(500);

/** Face cue per line of a streaming avatar session (Anam AN2, Tavus Ava audio), from the turn telemetry. */
export function useAvatarCues(sessionId: string) {
  const { rows, ready, problem } = useSessionRows<FaceCueRow>(sessionId, loadCues, "Émotion du visage", 500);
  const cues = rows.filter((row) => row.cue && typeof row.cue.cue === 'string');
  return { cues, distinct: new Set(cues.map((row) => row.cue!.cue)).size, ready, problem };
}

/** Older rows (Anam AN2) carry no other provider; an unknown value stays Anam. */
export function cueProviderLabel(rows: Array<{ cue: AvatarCueObservation | null }>): string {
  const providers = new Set(rows.map((row) => (row.cue?.provider === 'tavus' ? 'Tavus' : 'Anam')));
  return [...providers].join(', ');
}

const loadSync = (sessionId: string) => supabase.from('voice_turn_events' as never)
  .select('metadata_json')
  .eq('session_id', sessionId).eq('event_name', 'avatar_av_sync')
  .order('created_at', { ascending: true }).limit(300);

/**
 * Anam lip sync per line (`avatar_av_sync` rows): offset while the voice was audible, + when the
 * image is ahead, − when the voice is ahead; spread = floating inside the line itself.
 */
export function useAvatarSync(sessionId: string) {
  const { rows, ready, problem } = useSessionRows<{ metadata_json?: AvatarAvSyncRecord | null }>(sessionId, loadSync, "Synchro audio/vidéo", 300);
  return { rows: rows.map((row) => row.metadata_json).filter((row): row is AvatarAvSyncRecord => typeof row?.line_index === 'number'), ready, problem };
}

export const signedMs = (ms: number | null) => (ms == null ? '—' : `${ms > 0 ? '+' : ''}${ms} ms`);
