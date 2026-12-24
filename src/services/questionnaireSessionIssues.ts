/**
 * Admin › Données › Questionnaires: what went wrong during the session a questionnaire talks about.
 *
 * Reads the traces already written for every session (failed model calls, voice and video errors,
 * failed or very slow replies, fallbacks) and turns them into plain sentences, so a « il y a eu des
 * bugs » in an answer can be found and fixed. Same exclusions as the festival alerts
 * (`private.incident_errors`): cancellations, interruptions and refused content are not bugs.
 * Classification is pure; `fetchSessionIssues` is the only reader.
 */
import { supabase } from "@/integrations/supabase/client";

export type IssueKind = "failure" | "fallback" | "slow";

export interface SessionIssue {
  sessionId: string;
  /** ISO time, null when only known for the whole session. */
  at: string | null;
  kind: IssueKind;
  title: string;
  detail: string | null;
  turnIndex: number | null;
}

export interface LlmErrorRow {
  session_id: string | null;
  created_at: string;
  feature_key: string | null;
  model?: string | null;
  error_message: string | null;
}

export interface VoiceErrorRow {
  session_id: string | null;
  created_at: string;
  component: string | null;
  provider?: string | null;
  error_type: string | null;
  error_message: string | null;
  turn_index?: number | null;
}

export interface TurnEventRow {
  session_id: string | null;
  created_at: string;
  event_name: string;
  severity: string;
  turn_index: number | null;
  status?: string | null;
  error_type?: string | null;
  error_detail?: unknown;
  blocker_step?: string | null;
  voice_ready_ms?: number | string | null;
}

export interface TtsErrorRow {
  session_id: string | null;
  created_at: string;
  error_type: string | null;
  error_message: string | null;
}

/** Facts known on the session itself (questionnaire context, conversation log). */
export interface SessionFacts {
  sessionId: string;
  micErrors?: number | null;
  avatarFallback?: boolean | null;
  avatarFallbackReason?: string | null;
  gmFallbacks?: Array<{ kind?: string; elapsed_ms?: number; turn?: number }>;
}

export interface IssueSources {
  llm: readonly LlmErrorRow[];
  voice: readonly VoiceErrorRow[];
  turns: readonly TurnEventRow[];
  tts: readonly TtsErrorRow[];
  facts: readonly SessionFacts[];
}

const NOT_A_BUG = /abort|cancel|blocked the request|moderation|speech interrupted|previous[_ ]room/i;
const PLAYER_MICROPHONE = /microphone|permission (denied|dismissed)|not allowed|notallowederror|device not found|audio source/i;

const FEATURE_LABELS: Record<string, string> = {
  prd4_chat: "réponse du personnage",
  chat: "réponse du personnage",
  prd4_gm_post_turn: "directeur de jeu",
  prd4_gm_label: "directeur de jeu",
  prd4_extract_selection: "choix de la vidéo",
  prd4_overlay_video_selection: "choix de la vidéo",
  prd4_told_moment: "moments racontés",
  questionnaire_score: "note proposée du questionnaire",
  questionnaire_follow_up: "relance du questionnaire",
  questionnaire_translation: "traduction du questionnaire",
};

const COMPONENT_LABELS: Record<string, string> = {
  stt: "Transcription de la parole",
  tts: "Voix du personnage",
  video: "Avatar vidéo",
  llm: "Modèle de langage",
  mic: "Micro",
  microphone: "Micro",
};

const STEP_LABELS: Record<string, string> = {
  stt: "transcription",
  rag: "recherche dans les connaissances",
  llm: "réponse du modèle",
  gm: "directeur de jeu",
  tts: "voix",
  video: "avatar vidéo",
  audio: "lecture du son",
  max_llm: "réponse du modèle",
  gm_llm: "directeur de jeu",
};

/** Voice error types written for a named feature (prefix of `error_type`). */
const ERROR_TYPE_SUBJECTS: Array<[string, string]> = [
  ["summarize_session", "Résumé de la session"],
  ["questionnaire_score", "Note proposée du questionnaire"],
  ["questionnaire_follow_up", "Relance du questionnaire"],
];

export function featureLabel(key: string | null | undefined): string {
  if (!key) return "appel inconnu";
  return FEATURE_LABELS[key] ?? key.replace(/_/g, " ");
}

/** A short readable cause from a raw error message. */
export function readableCause(message: string | null | undefined): string | null {
  const text = (message ?? "").trim();
  if (!text) return null;
  if (/\b429\b|rate limit/i.test(text)) return "limite de débit du fournisseur atteinte (429)";
  if (/timed out|timeout/i.test(text)) return "délai dépassé";
  if (/failed to fetch|load failed|networkerror/i.test(text)) return "réseau coupé ou serveur injoignable";
  if (/stream failed|no response body/i.test(text)) return "réponse interrompue en cours de route";
  const http = text.match(/^(?:HTTP|LLM error:?)\s*(\d{3})/i);
  if (http) return `erreur du fournisseur (HTTP ${http[1]})`;
  return null;
}

function detailOf(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    try { return detailOf(JSON.parse(value)); } catch { return value; }
  }
  if (typeof value === "object") {
    const record = value as { name?: unknown; message?: unknown };
    const parts = [record.name, record.message].filter((part): part is string => typeof part === "string" && part.length > 0);
    return parts.length ? parts.join(" : ") : JSON.stringify(value).slice(0, 300);
  }
  return String(value);
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;

/** Every issue of the given sessions, by session, oldest first. */
export function classifySessionIssues(sources: IssueSources): Map<string, SessionIssue[]> {
  const issues: SessionIssue[] = [];

  for (const row of sources.llm) {
    if (!row.session_id || NOT_A_BUG.test(row.error_message ?? "")) continue;
    const cause = readableCause(row.error_message);
    issues.push({
      sessionId: row.session_id,
      at: row.created_at,
      kind: "failure",
      title: `Le modèle n'a pas répondu (${featureLabel(row.feature_key)})${cause ? ` : ${cause}` : ""}`,
      detail: [row.model, row.error_message].filter(Boolean).join(" · ") || null,
      turnIndex: null,
    });
  }

  for (const row of sources.voice) {
    const message = row.error_message ?? "";
    if (!row.session_id || NOT_A_BUG.test(message)) continue;
    const component = (row.component ?? "").toLowerCase();
    const playerMic = PLAYER_MICROPHONE.test(message);
    const named = ERROR_TYPE_SUBJECTS.find(([prefix]) => (row.error_type ?? "").startsWith(prefix))?.[1];
    const subject = named ?? (playerMic ? "Micro de la personne" : COMPONENT_LABELS[component] ?? (row.component || "Service vocal"));
    const cause = readableCause(message);
    issues.push({
      sessionId: row.session_id,
      at: row.created_at,
      kind: "failure",
      title: `${subject} en échec${cause ? ` : ${cause}` : ""}`,
      detail: [row.provider, row.error_type, message].filter(Boolean).join(" · ") || null,
      turnIndex: row.turn_index ?? null,
    });
  }

  for (const row of sources.tts) {
    if (!row.session_id || NOT_A_BUG.test(row.error_message ?? "")) continue;
    const cause = readableCause(row.error_message);
    issues.push({
      sessionId: row.session_id,
      at: row.created_at,
      kind: "failure",
      title: `Voix du personnage en échec${cause ? ` : ${cause}` : ""}`,
      detail: [row.error_type, row.error_message].filter(Boolean).join(" · ") || null,
      turnIndex: null,
    });
  }

  // A failed reply leaves a `voice_turn_completed` (with its error) and a `voice_turn_finished`:
  // the finished event only counts when the completed one said nothing.
  const failedTurns = new Set<string>();
  const turns = [...sources.turns].sort((a, b) => (a.event_name === "voice_turn_completed" ? -1 : 0) - (b.event_name === "voice_turn_completed" ? -1 : 0));
  for (const row of turns) {
    if (!row.session_id) continue;
    const turnKey = `${row.session_id}:${row.turn_index ?? "?"}`;
    const number = row.turn_index != null ? ` ${row.turn_index}` : "";
    if (row.severity === "failed") {
      if (failedTurns.has(turnKey)) continue;
      failedTurns.add(turnKey);
      const detail = [row.error_type, detailOf(row.error_detail)].filter(Boolean).join(" · ") || null;
      // An interruption by the person is not a bug: the turn is consumed without an issue.
      if (detail && NOT_A_BUG.test(detail)) continue;
      if (row.event_name === "voice_turn_finished" && row.status && row.status !== "failed" && row.status !== "timeout") continue;
      const avatar = row.error_type === "streaming_avatar";
      issues.push({
        sessionId: row.session_id,
        at: row.created_at,
        kind: avatar ? "fallback" : "failure",
        title: avatar
          ? `Réplique${number} : l'avatar vidéo a décroché`
          : row.status === "timeout" ? `Réplique${number} sans réponse dans le délai` : `Réplique${number} en échec`,
        detail,
        turnIndex: row.turn_index,
      });
    } else if (row.severity === "critical" && row.event_name === "voice_turn_completed") {
      const ms = Number(row.voice_ready_ms);
      const step = row.blocker_step ? STEP_LABELS[row.blocker_step] ?? row.blocker_step : null;
      issues.push({
        sessionId: row.session_id,
        at: row.created_at,
        kind: "slow",
        title: `Réplique${number} lente${Number.isFinite(ms) && ms > 0 ? ` : ${seconds(ms)} avant la voix` : ""}${step ? ` (étape la plus longue : ${step})` : ""}`,
        detail: null,
        turnIndex: row.turn_index,
      });
    }
  }

  for (const facts of sources.facts) {
    if (facts.avatarFallback) {
      issues.push({
        sessionId: facts.sessionId,
        at: null,
        kind: "fallback",
        title: "Avatar vidéo remplacé par la voix seule",
        detail: facts.avatarFallbackReason ?? null,
        turnIndex: null,
      });
    }
    if (facts.micErrors && facts.micErrors > 0) {
      issues.push({
        sessionId: facts.sessionId,
        at: null,
        kind: "failure",
        title: `${facts.micErrors} erreur${facts.micErrors > 1 ? "s" : ""} de micro (refusé, coupé ou en échec)`,
        detail: null,
        turnIndex: null,
      });
    }
    for (const fallback of facts.gmFallbacks ?? []) {
      issues.push({
        sessionId: facts.sessionId,
        at: null,
        kind: "fallback",
        title: `Directeur de jeu en repli${fallback.kind ? ` (${fallback.kind})` : ""}${fallback.elapsed_ms ? ` après ${seconds(fallback.elapsed_ms)}` : ""}`,
        detail: null,
        turnIndex: fallback.turn ?? null,
      });
    }
  }

  const bySession = new Map<string, SessionIssue[]>();
  for (const issue of issues) {
    const list = bySession.get(issue.sessionId) ?? [];
    list.push(issue);
    bySession.set(issue.sessionId, list);
  }
  for (const list of bySession.values()) {
    list.sort((a, b) => (a.at ?? "9999").localeCompare(b.at ?? "9999"));
  }
  return bySession;
}

export interface IssueCounts {
  failures: number;
  fallbacks: number;
  slow: number;
}

export function countIssues(issues: readonly SessionIssue[] | undefined): IssueCounts {
  const counts: IssueCounts = { failures: 0, fallbacks: 0, slow: 0 };
  for (const issue of issues ?? []) {
    if (issue.kind === "failure") counts.failures += 1;
    else if (issue.kind === "fallback") counts.fallbacks += 1;
    else counts.slow += 1;
  }
  return counts;
}

/** The database never serves more rows at once, whatever the limit asked. */
const ROWS_SERVED = 1000;

/** Reads the traces of the given sessions (admin rights). A table that cannot be read gives no issue, and is named. */
export async function fetchSessionIssues(
  sessionIds: readonly string[],
  facts: readonly SessionFacts[],
): Promise<{ issues: Map<string, SessionIssue[]>; unreadable: string[]; cut?: string[] }> {
  if (sessionIds.length === 0) return { issues: new Map(), unreadable: [] };
  const ids = [...sessionIds];
  const [llm, voice, turns, tts] = await Promise.all([
    supabase.from("llm_usage")
      .select("session_id,created_at,feature_key,model,error_message")
      .eq("status", "error").in("session_id", ids).limit(2000),
    supabase.from("voice_error_events" as never)
      .select("session_id,created_at,component,provider,error_type,error_message,turn_index")
      .in("session_id", ids).limit(2000),
    supabase.from("voice_turn_events" as never)
      .select("session_id,created_at,event_name,severity,turn_index,status:metadata_json->>status,error_type:metadata_json->>error_type,error_detail:metadata_json->error_detail,blocker_step:metadata_json->>blocker_step,voice_ready_ms:metadata_json->>t_turn_voice_ready_ms")
      .in("session_id", ids).in("severity", ["failed", "critical"])
      .in("event_name", ["voice_turn_completed", "voice_turn_finished"]).limit(4000),
    supabase.from("audio_latencies" as never)
      .select("session_id,created_at,error_type:metadata_json->>error_type,error_message:metadata_json->>error_message")
      .in("session_id", ids).eq("direction", "out")
      .not("metadata_json->>error_type", "is", null).neq("metadata_json->>error_type", "ok").limit(2000),
  ]);
  const unreadable = [
    llm.error ? "appels au modèle" : null,
    voice.error ? "erreurs voix et vidéo" : null,
    turns.error ? "répliques" : null,
    tts.error ? "voix" : null,
  ].filter((name): name is string => name !== null);
  return {
    issues: classifySessionIssues({
      llm: (llm.data ?? []) as unknown as LlmErrorRow[],
      voice: (voice.data ?? []) as unknown as VoiceErrorRow[],
      turns: (turns.data ?? []) as unknown as TurnEventRow[],
      tts: (tts.data ?? []) as unknown as TtsErrorRow[],
      facts,
    }),
    unreadable,
    cut: ([["appels au modèle", llm], ["erreurs voix et vidéo", voice], ["répliques", turns], ["voix", tts]] as const)
      .filter(([, { data }]) => (data?.length ?? 0) >= ROWS_SERVED).map(([name]) => name),
  };
}
