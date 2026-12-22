import { END_CALL_SIGNAL_LABEL, repliedWithEndCall, stripEndCallMarkersDeep } from "@/services/endCallMarker";
import type { PromptSectionsDigest } from "@/types";
import { AvatarVideoSession, AvatarVideoTurn } from "@/components/admin/AvatarVideoDiagnostics";
import { AVATAR_VIDEO_EVENTS, readAvatarVideo, type VideoSessionReading } from "@/services/avatarVideoReading";
import { TurnAlertChips, TurnDetailPanel, type TraceStatus } from "@/components/admin/TurnDetailPanel";
import { alignFinishedTurns, indexVoiceTurns, souvenirTitle, turnAlerts, voiceForCharacter, type TurnAlert, type TurnTimings, type VoiceTurnReading } from "@/services/turnDetailReading";
import { useEffect, useMemo, useState } from "react";
import { readSessionEffectiveSettings } from "@/services/sessionEffectiveSettings";
import { supabase } from "@/integrations/supabase/client";
import type { AvatarCueObservation } from "@/services/voiceTurnTelemetryV2";
import type { AvatarAvSyncRecord } from "@/services/voiceTelemetry";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { autoSessionTitle } from "./sessionTitle";
import { prepareSessionsMarkdown, downloadSessionMarkdown } from "@/services/sessionMarkdownDownload";
import { sessionCharacterLabel, sessionCharacterMetadata, sessionCharacterOptions } from "@/services/sessionCharacters";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { Trash2, Pencil, MessageSquare, Check, X, ExternalLink, Activity, ScanSearch, Download, Loader2 } from "lucide-react";
import { describeGmToCharacter, findGmEntryForReply, sessionGmModeLabel } from "@/services/gmInjectedView";
import {
  MISSING_CHARACTER_REPLY,
  UNTRACED_CHUNKS_SENTENCE,
  indexTtsByTurn,
  labelSummary,
  readTurnTrace,
  type TtsReading,
  type TurnTraceView,
} from "@/services/sessionTurnReading";
import { CharacterStateHistory } from "@/components/admin/CharacterStateHistory";
import { describeStateLevels } from "@/services/characterState";
import { Link } from "react-router-dom";
import { isQuestionLike } from "@/services/ragQuestionCorpus";
import { adminTabPath } from "@/services/adminNavigation";
import type { QuestionnaireData } from "@/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS, UNKNOWN_DEVICE, sessionDeviceKey, sessionDeviceLabel } from "@/services/deviceClass";
import { LOCALES, LOCALE_ADMIN_NAMES, UNKNOWN_LOCALE, sessionLocaleAdminLabel, sessionLocaleKey } from "@/services/locale/locales";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";

/** Onglet admin où corriger la cause racine selon le type de fallback GM. */
const FALLBACK_TARGET_TAB: Record<string, { tab: string; label: string }> = {
  timeout: { tab: "llm", label: "Ouvrir LLM Config (modèle / max_tokens GM)" },
  llm_error: { tab: "llm", label: "Ouvrir LLM Config (modèle GM)" },
  orchestrator_error: { tab: "llm", label: "Ouvrir LLM Config (modèle GM)" },
  no_json: { tab: "gamemaster", label: "Ouvrir prompt Game Master (forcer JSON)" },
};

export interface SessionRow {
  id: string;
  started_at: string | null;
  ended_at: string | null;
  trust_level: number | null;
  game_over_reason: string | null;
  duration_seconds: number | null;
  branch: string | null;
  triggers_activated: string[] | null;
  conversation_log: AdminConversationMessage[] | null;
  questionnaire_responses: (Partial<QuestionnaireData> & { suggestions?: string }) | null;
  name: string | null;
  admin_note: string | null;
  player_role?: { summary_for_user?: string; summary_for_max?: string } | null;
  gm_post_turn_log?: GmPostTurnEntry[] | null;
  personnage_appele?: string | null;
  modalite_voix?: string | null;
  diagnostic_trace_enabled?: boolean;
  environment_id: string;
  context_type: "public" | "user_test" | "sandbox" | "internal";
  campaign_id: string | null;
  tester_label: string | null;
  test_invitation_id: string | null;
  started_by_user_id: string | null;
  /** Absent or null on sessions recorded before the device class existed. */
  device_class?: string | null;
  /** Device snapshot; since the per-device settings lot 1 it carries `effective_settings`. */
  device_info?: unknown;
  /** Session language (multilingual lot M1); absent until the migration is applied. */
  locale?: string | null;
  account_display_name?: string;
}

interface AdminConversationMessage {
  role: "user" | "max" | "emma";
  spokenWith?: string;
  content: string;
  gmFallback?: {
    kind?: string;
    elapsed_ms?: number;
    timeout_ms?: number;
    reason?: string;
    model?: string;
    error_excerpt?: string;
  };
  pipeline?: TurnTimings & { prompt?: PromptSectionsDigest };
  labels?: { themes?: string[]; topics?: string[]; intentions?: string[] };
}

type FaceCueRow = { turn_index: number | null; character: string | null; cue: AvatarCueObservation | null };

interface ConversationGroup {
  turn: number | null;
  items: Array<{ msg: AdminConversationMessage; index: number }>;
}

function conversationGroups(log: AdminConversationMessage[]): ConversationGroup[] {
  const groups: ConversationGroup[] = [];
  let turn = 0;
  for (let index = 0; index < log.length; index++) {
    const msg = log[index];
    if (msg.role === "user" || groups.length === 0) {
      if (msg.role === "user") turn += 1;
      groups.push({ turn: msg.role === "user" ? turn : null, items: [] });
    }
    groups[groups.length - 1].items.push({ msg, index });
  }
  return groups;
}

function faceForReply(rows: FaceCueRow[], turn: number, character: string): string | null {
  const row = rows.find((item) => (
    item.turn_index === turn
    && (item.character ?? "").toLowerCase() === character.toLowerCase()
    && item.cue
    && typeof item.cue.cue === "string"
  ));
  if (!row?.cue) return null;
  return row.cue.emotion ? `${row.cue.cue} · ${row.cue.emotion}` : row.cue.cue;
}

function ConversationColumn({
  session,
  pinnedMessageIndexes,
  pinningMessageIndexes,
  pinnedStorageReady,
  onToggleRag,
  traceStatus,
  turnTraces,
  ttsByTurn,
  faceRows,
  voiceByTurn,
  video,
  souvenirTitles,
}: {
  session: SessionRow;
  pinnedMessageIndexes: Set<number>;
  pinningMessageIndexes: Set<number>;
  pinnedStorageReady: boolean | null;
  onToggleRag: (messageIndex: number, question: string, checked: boolean) => void;
  traceStatus: TraceStatus;
  turnTraces: TurnTraceView[];
  ttsByTurn: Map<number, TtsReading>;
  faceRows: FaceCueRow[];
  voiceByTurn: Map<number, VoiceTurnReading>;
  video: VideoSessionReading | null;
  souvenirTitles: { titles: Map<string, string>; ready: boolean };
}) {
  const log = Array.isArray(session.conversation_log) ? session.conversation_log : [];
  if (!log.length) {
    return (
      <div>
        <p className="text-sm text-muted-foreground">Aucun échange enregistré.</p>
        {traceStatus === "untraced" && (
          <p className="mt-3 text-xs text-muted-foreground" data-testid="turn-trace-missing">{UNTRACED_CHUNKS_SENTENCE}</p>
        )}
      </div>
    );
  }
  const gmLog = Array.isArray(session.gm_post_turn_log) ? session.gm_post_turn_log : [];
  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-6">
        {traceStatus === "untraced" && (
          <p className="text-xs leading-relaxed text-muted-foreground" data-testid="turn-trace-missing">{UNTRACED_CHUNKS_SENTENCE}</p>
        )}
        {conversationGroups(log).map((group) => {
          const turn = group.turn;
          const reply = group.items.find(({ msg }) => msg.role !== "user");
          // Lot 3: one detail per character who answered (Max → Emma hand-over turns).
          const replies = group.items.filter(({ msg }, position, items) => (
            msg.role !== "user" && items.findIndex((other) => other.msg.role === msg.role) === position
          ));
          const twoCharacters = replies.length > 1;
          const userItem = group.items.find(({ msg }) => msg.role === "user");
          const gmEntry = turn != null && turn > 0 && gmLog.length
            ? findGmEntryForReply(gmLog, turn, reply?.msg.role ?? null)
            : null;
          const labels = labelSummary(userItem?.msg.labels ?? gmEntry?.labels ?? null);
          const voice = turn != null ? voiceByTurn.get(turn) : undefined;
          const details = (replies.length ? replies : [null]).map((item) => {
            const role = item?.msg.role ?? null;
            const label = role === "emma" ? "Emma" : "Max";
            const entry = turn != null && turn > 0 && gmLog.length
              ? (item === reply ? gmEntry : findGmEntryForReply(gmLog, turn, role))
              : null;
            const ownVoice = role ? voiceForCharacter(voice, role, twoCharacters) : voice;
            const ownDigest = item?.msg.pipeline?.prompt ?? null;
            const ownAlerts: TurnAlert[] = turn != null && turn > 0 ? turnAlerts({
              voice: ownVoice,
              hasReply: Boolean(item),
              gmFallbackKind: item?.msg.gmFallback ? item.msg.gmFallback.kind ?? "inconnu" : null,
              gmStatus: entry?.execution_status ?? null,
              gmReason: entry?.execution_reason ?? null,
              moderation: entry?.moderation_flag === true,
              digest: ownDigest,
            }) : [];
            return { item, role, label, entry, voice: ownVoice, digest: ownDigest, alerts: ownAlerts };
          });
          const alerts = twoCharacters
            ? details.flatMap((detail) => detail.alerts.map((alert) => ({ ...alert, text: `${detail.label} · ${alert.text}` })))
            : details[0]?.alerts ?? [];
          const question = userItem && typeof userItem.msg.content === "string" && isQuestionLike(userItem.msg.content)
            ? userItem
            : null;
          return (
            <article key={group.items[0]?.index ?? "ouverture"} data-testid={turn == null ? undefined : "conversation-turn"} className="border-b border-border/50 pb-5 last:border-b-0">
              {turn != null && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tour {turn}</h3>
                  <TurnAlertChips alerts={alerts} />
                </div>
              )}
              {group.items.map(({ msg, index }) => {
                const fb = msg.gmFallback;
                const speaker = msg.role === "user" ? "User" : msg.role === "emma" ? "Emma" : "Max";
                const color = msg.role === "user" ? "text-green-300" : msg.role === "emma" ? "text-fuchsia-300" : "text-blue-300";
                return (
                  <div key={index} className="mb-3">
                    <p className={`whitespace-pre-wrap text-base leading-relaxed ${color}`}>
                      <span className="font-semibold">{speaker} :</span> {msg.role === "user" ? msg.content : stripEndCallMarkersDeep(msg.content)}
                    </p>
                    {repliedWithEndCall(msg) && (
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{END_CALL_SIGNAL_LABEL}</p>
                    )}
                    {msg.role === "user" && labels && (
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground" data-testid="turn-labels">{labels}</p>
                    )}
                    {msg.role !== "user" && fb && (
                      <div className="mt-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help rounded border border-destructive/40 bg-destructive/20 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-destructive">
                              GM fallback · {fb.kind}
                              {typeof fb.elapsed_ms === "number" ? ` · ${fb.elapsed_ms}ms` : ""}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" align="start" className="max-w-[420px] border bg-popover p-0 text-popover-foreground">
                            <div className="space-y-1.5 p-2.5 text-xs">
                              <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
                                <span className="font-semibold uppercase tracking-wide text-destructive">GM fallback · {fb.kind}</span>
                                {typeof fb.elapsed_ms === "number" && (
                                  <span className="font-mono text-[10px] text-muted-foreground">
                                    {fb.elapsed_ms} ms
                                    {typeof fb.timeout_ms === "number" ? ` / ${fb.timeout_ms} ms seuil` : ""}
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-[80px_1fr] gap-x-2 gap-y-1">
                                <span className="text-muted-foreground">Raison</span>
                                <span className="break-words">{fb.reason || "—"}</span>
                                <span className="text-muted-foreground">Modèle</span>
                                <span className="break-all font-mono">{fb.model || "—"}</span>
                                <span className="text-muted-foreground">Timeout</span>
                                <span className="font-mono">{typeof fb.timeout_ms === "number" ? `${fb.timeout_ms} ms` : "—"}</span>
                                <span className="text-muted-foreground">Écoulé</span>
                                <span className="font-mono">{typeof fb.elapsed_ms === "number" ? `${fb.elapsed_ms} ms` : "—"}</span>
                              </div>
                              {fb.error_excerpt && (
                                <div className="border-t border-border pt-1.5">
                                  <p className="mb-1 text-muted-foreground">Extrait erreur (200 c.)</p>
                                  <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-words rounded bg-muted/40 p-1.5 font-mono text-[10px]">{fb.error_excerpt}</pre>
                                </div>
                              )}
                              {FALLBACK_TARGET_TAB[fb.kind ?? ""] && (
                                <div className="border-t border-border pt-1.5">
                                  <Link to={adminTabPath(FALLBACK_TARGET_TAB[fb.kind ?? ""].tab)} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                                    <ExternalLink className="h-3 w-3" />
                                    {FALLBACK_TARGET_TAB[fb.kind ?? ""].label}
                                  </Link>
                                </div>
                              )}
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                );
              })}
              {turn != null && !reply && (voice?.status === "interrupted" || voice?.status === "cancelled" ? (
                <p className="mb-3 text-sm text-muted-foreground" data-testid="missing-character-reply">
                  Pas de réponse : tour {voice.status === "interrupted" ? "interrompu" : "annulé"} avant la réponse du personnage.
                </p>
              ) : (
                <p className="mb-3 text-sm text-amber-200/90" data-testid="missing-character-reply">{MISSING_CHARACTER_REPLY}</p>
              ))}
              {turn != null && details.map((detail, position) => (
                <div key={detail.role ?? "aucun"} className={position > 0 ? "mt-2" : undefined}>
                <TurnDetailPanel
                  sessionId={session.id}
                  turn={turn}
                  hasReply={Boolean(detail.item)}
                  alerts={detail.alerts}
                  voice={detail.voice}
                  gm={detail.entry || gmLog.length ? {
                    status: detail.entry?.execution_status ?? null,
                    reason: detail.entry?.execution_reason ?? null,
                    latencyMs: detail.entry?.latency_ms ?? null,
                    model: detail.entry?.model ?? null,
                    toCharacter: detail.item ? describeGmToCharacter(detail.entry) : null,
                    guidance: detail.entry?.next_turn_guidance ?? null,
                    topics: Array.isArray(detail.entry?.topics_covered) ? detail.entry.topics_covered : [],
                  } : null}
                  playedState={detail.entry?.character_state_used ? describeStateLevels(detail.entry.character_state_used) : null}
                  // audio_latencies does not name the character: emotion and voice stay unshown when two answered.
                  tts={detail.item && turn > 0 && !twoCharacters ? ttsByTurn.get(turn) ?? null : null}
                  face={detail.item && turn > 0 ? faceForReply(faceRows, turn, detail.item.msg.role) : null}
                  timings={detail.item?.msg.pipeline}
                  digest={detail.digest}
                  hasLabels={Boolean(labels)}
                  traceStatus={traceStatus}
                  traces={turnTraces}
                  character={twoCharacters && detail.role ? { key: detail.role, label: detail.label } : null}
                  souvenirTitles={souvenirTitles.titles}
                  souvenirTitlesReady={souvenirTitles.ready}
                  pin={position === 0 && question ? {
                    checked: pinnedMessageIndexes.has(question.index),
                    disabled: pinnedStorageReady !== true || pinningMessageIndexes.has(question.index),
                    storageMissing: pinnedStorageReady === false,
                    onChange: (checked) => void onToggleRag(question.index, question.msg.content, checked),
                  } : null}
                />
                {position === 0 && <AvatarVideoTurn reading={video} turn={turn} />}
                </div>
              ))}
            </article>
          );
        })}
      </div>
    </TooltipProvider>
  );
}

interface GmPostTurnEntry {
  execution_status?: import("@/types").PRD4PostTurnEvaluation["execution_status"];
  execution_reason?: import("@/types").PRD4PostTurnEvaluation["execution_reason"];
  validation_issues?: import("@/types").PRD4PostTurnEvaluation["validation_issues"];
  turn_index?: number;
  engagement_delta?: number;
  role_usage_quality?: string;
  confusion_detected?: boolean;
  end_recommended?: boolean;
  moderation_flag?: boolean;
  latency_ms?: number;
  next_turn_guidance?: string;
  topics_covered?: string[];
  speech_guidance?: "on" | "off";
  gm_mode?: import("@/types").GmMode;
  injected?: import("@/types").GmInjectedToCharacter;
  model?: string;
  labels?: { themes?: string[]; topics?: string[]; intentions?: string[] };
  character_state_used?: import("@/services/characterState").StateLevels | null;
  character_state_applied?: Partial<Record<import("@/services/characterState").StateAxis, number>> | null;
  character_key?: string;
}

const HANDOFF_STAGES: Record<string, string> = {
  handoff_validated: 'Moteur : consentement validé', handoff_proposed: 'Offre disponible',
  handoff_accepted: 'Joueur : clic', handoff_executed: 'Personnage connecté',
  handoff_refused: 'Joueur : rester', handoff_revoked: 'Offre révoquée', handoff_blocked: 'Passage bloqué',
};
function HandoffAuditTimeline({ sessionId }: { sessionId: string }) {
  const [events, setEvents] = useState<Array<{ event_key: string; event_type: string; turn_index: number | null;
    payload: { stage?: string; blockedReason?: string; gmRecommends?: boolean } }>>([]);
  useEffect(() => {
    let active = true;
    setEvents([]);
    void supabase.from('experience_events' as never).select('event_key,event_type,turn_index,payload')
      .eq('session_id', sessionId).order('created_at', { ascending: true }).limit(500)
      .then(({ data }) => { if (active) setEvents((data ?? []) as unknown as typeof events); });
    return () => { active = false; };
  }, [sessionId]);
  const handoffs = events.filter(e => HANDOFF_STAGES[e.event_type]);
  return <details className="mb-3 rounded border p-3 text-xs">
    <summary>Passages entre personnages ({handoffs.length} événements)</summary>
    <p className="my-2 text-muted-foreground">GM exécuté décrit une évaluation. Seul « Personnage connecté » atteste un transfert.</p>
    {handoffs.map(e => <p key={e.event_key} className="my-1">
      {e.turn_index != null ? `T${e.turn_index} · ` : ''}{HANDOFF_STAGES[e.event_type]}
      {e.payload.gmRecommends === true ? ' · GM recommande' : ''}
      {e.payload.stage ? ` · ${e.payload.stage}` : ''}{e.payload.blockedReason ? ` · ${e.payload.blockedReason}` : ''}
    </p>)}
  </details>;
}

/** Face cue per line of a streaming avatar session (Anam AN2, Tavus Ava audio), from the turn telemetry. */
function AvatarCueTrajectory({ sessionId }: { sessionId: string }) {
  const [rows, setRows] = useState<Array<{ turn_index: number | null; character: string | null; cue: AvatarCueObservation | null }>>([]);
  useEffect(() => {
    let active = true;
    setRows([]);
    void supabase.from('voice_turn_events' as never)
      .select('turn_index,character:metadata_json->>character,cue:metadata_json->avatar_cue')
      .eq('session_id', sessionId).eq('event_name', 'voice_turn_finished')
      .order('created_at', { ascending: true }).limit(500)
      .then(({ data }) => { if (active) setRows((data ?? []) as unknown as typeof rows); });
    return () => { active = false; };
  }, [sessionId]);
  const cues = rows.filter((row) => row.cue && typeof row.cue.cue === 'string');
  if (!cues.length) return null;
  const distinct = new Set(cues.map((row) => row.cue!.cue)).size;
  return <details className="mb-3 rounded border p-3 text-xs">
    <summary>Émotion du visage ({providerLabel(cues)}) : {cues.length} répliques, {distinct} balise{distinct > 1 ? 's' : ''}</summary>
    <p className="my-2 text-muted-foreground">Balise envoyée au visage par réplique et intention de jeu d'origine (état de parole du Game Master, mémoire ou réplique).</p>
    {cues.map((row, index) => {
      const cue = row.cue!;
      return <p key={index} className="my-1 font-mono">
        {row.turn_index != null ? `T${row.turn_index} · ` : ''}{row.character ? `${row.character} · ` : ''}
        [{cue.cue}]{cue.sent ? '' : cue.cue === 'none' ? ' (style de base)' : ' (non envoyée)'}
        {cue.origin !== 'intent' ? ` · ${cue.origin === 'fixed' ? 'fixe' : 'repli'}` : ''}
        {cue.emotion ? ` · ${cue.emotion}${cue.intensity != null ? ` ${cue.intensity}` : ''}` : ''}
        {cue.source ? ` · ${cue.source}` : ''}{cue.speech_state ? ` · « ${cue.speech_state} »` : ''}
        {cue.tempered ? ' · tempéré' : ''}
      </p>;
    })}
  </details>;
}

/**
 * Anam lip sync per line (`avatar_av_sync` rows): offset while the voice was audible, + when the
 * image is ahead, − when the voice is ahead; spread = floating inside the line itself.
 */
function AvatarSyncByLine({ sessionId }: { sessionId: string }) {
  const [rows, setRows] = useState<AvatarAvSyncRecord[]>([]);
  useEffect(() => {
    let active = true;
    setRows([]);
    void supabase.from('voice_turn_events' as never)
      .select('metadata_json')
      .eq('session_id', sessionId).eq('event_name', 'avatar_av_sync')
      .order('created_at', { ascending: true }).limit(300)
      .then(({ data }) => {
        if (!active) return;
        const records = ((data ?? []) as unknown as Array<{ metadata_json?: AvatarAvSyncRecord | null }>).map((row) => row.metadata_json);
        setRows(records.filter((row): row is AvatarAvSyncRecord => typeof row?.line_index === 'number'));
      });
    return () => { active = false; };
  }, [sessionId]);
  if (!rows.length) return null;
  const signed = (ms: number | null) => (ms == null ? '—' : `${ms > 0 ? '+' : ''}${ms} ms`);
  return <details className="mb-3 rounded border p-3 text-xs">
    <summary>Synchro audio/vidéo (Anam) : {rows.length} répliques mesurées</summary>
    <p className="my-2 text-muted-foreground">Écart pendant que la voix est audible : + image en avance, − voix en avance. Étendue = flottement à l'intérieur de la réplique. Tampons audio/vidéo en fin de réplique.</p>
    {rows.map((row, index) => <p key={index} className="my-1 font-mono">
      R{row.line_index} · {row.voiced_samples ? `médiane ${signed(row.offset_median_ms)} · de ${signed(row.offset_min_ms)} à ${signed(row.offset_max_ms)} (étendue ${row.offset_spread_ms} ms)` : 'non mesurée'}
      {' '}· {row.lip_sync_mode === 'browser' ? 'navigateur seul' : `tampons A ${row.audio_target_end_ms} / V ${row.video_target_end_ms} ms`}{row.lip_sync_mode === 'manual' ? ` (manuel ${row.manual_shift_ms} ms)` : ''}{row.corrections ? ` · ${row.corrections} correction${row.corrections > 1 ? 's' : ''}` : ''}{row.sync_stopped ? ' · correction arrêtée' : ''}
    </p>)}
  </details>;
}

/** Older rows (Anam AN2) carry no other provider; an unknown value stays Anam. */
function providerLabel(rows: Array<{ cue: AvatarCueObservation | null }>): string {
  const providers = new Set(rows.map((row) => (row.cue?.provider === 'tavus' ? 'Tavus' : 'Anam')));
  return [...providers].join(', ');
}

const fmt = (d: string | null) => d ? new Date(d).toLocaleString("fr-CH") : "—";

const SETTINGS_SOURCE_LABELS: Record<string, string> = {
  database: "base (admin_settings)",
  fallback: "repli : copie locale ou défauts du code",
};

/** What really ran for this call, pinned at call start (per-device settings lot 1). */
function EffectiveSettingsSummary({ deviceInfo }: { deviceInfo: unknown }) {
  const record = readSessionEffectiveSettings(deviceInfo);
  if (!record) {
    return <p className="mb-4 text-xs text-muted-foreground" data-testid="session-effective-settings-missing">Réglages effectifs : non enregistrés (session antérieure au 8 novembre 2026).</p>;
  }
  const source = SETTINGS_SOURCE_LABELS[record.settings_source] ?? record.settings_source;
  return (
    <div className="mb-4 rounded border p-3 text-sm" data-testid="session-effective-settings">
      <p className="mb-2 text-xs font-semibold text-muted-foreground">Réglages effectifs au début de l’appel</p>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Modèle Max" value={record.max_model} />
        <Stat label="Modèle MJ" value={record.gm_model} />
        <Stat label="Sortie" value={record.output_mode === "streaming_avatar" ? `Avatar ${record.avatar_provider ?? ""}`.trim() : "Voix seule"} />
        <Stat label="Moteur TTS" value={[record.tts_provider, record.tts_model].filter(Boolean).join(" · ")} />
        <Stat label="Voix" value={record.voice_id ? `${record.voice_id} (${record.voice_source})` : record.voice_source} />
        <Stat label="Réglages" value={`${source}${record.settings_fallback_reason ? ` (${record.settings_fallback_reason})` : ""} · ${record.settings_environment} · ${fmt(record.settings_updated_at)}`} />
      </div>
      <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
        <p><span className="font-medium text-foreground">Max :</span> {record.characters.max.summary}</p>
        <p><span className="font-medium text-foreground">Emma :</span> {record.characters.emma.summary}</p>
        {record.settings_inherited_from_prod.length ? <p>Hérités de la production : {record.settings_inherited_from_prod.join(", ")}</p> : null}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-all font-medium">{value}</p>
    </div>
  );
}

interface FallbackPoint {
  index: number;        // index du message Max dans le log
  turnLabel: string;    // ex "T3"
  elapsed_ms: number;
  timeout_ms: number;
  kind: string;
  exceeded: boolean;
}

/** Mini bar chart SVG : elapsed_ms vs timeout_ms sur les N derniers fallbacks GM. */
function GmFallbackChart({ log }: { log: AdminConversationMessage[] }) {
  // Construire la liste des fallbacks (uniquement messages Max avec gmFallback)
  let turnCount = 0;
  const points: FallbackPoint[] = [];
  for (let i = 0; i < log.length; i++) {
    const m = log[i];
    if (m?.role === "user") continue;
    turnCount += 1;
    const fb = m.gmFallback;
    if (!fb || typeof fb.elapsed_ms !== "number") continue;
    const timeout_ms = typeof fb.timeout_ms === "number" ? fb.timeout_ms : 4000;
    points.push({
      index: i,
      turnLabel: `T${turnCount}`,
      elapsed_ms: fb.elapsed_ms,
      timeout_ms,
      kind: fb.kind || "?",
      exceeded: fb.elapsed_ms >= timeout_ms,
    });
  }

  if (points.length === 0) {
    return (
      <div className="mb-3 border rounded p-3 bg-muted/20 text-xs text-muted-foreground">
        Aucun fallback GM sur cette session.
      </div>
    );
  }

  const recent = points.slice(-20); // les 20 derniers
  const maxTimeout = Math.max(...recent.map((p) => p.timeout_ms));
  const maxValue = Math.max(maxTimeout, ...recent.map((p) => p.elapsed_ms));
  const yMax = Math.ceil((maxValue * 1.1) / 500) * 500 || 500; // arrondi 500ms

  const W = 480;
  const H = 140;
  const padL = 32;
  const padR = 8;
  const padT = 8;
  const padB = 22;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const slot = innerW / recent.length;
  const barW = Math.max(4, slot * 0.55);

  const yFor = (v: number) => padT + innerH - (v / yMax) * innerH;
  const exceededCount = recent.filter((p) => p.exceeded).length;

  // Ligne timeout (on prend le max — quasi tjrs constant) tracée en repère
  const timeoutY = yFor(maxTimeout);

  return (
    <div className="mb-3 border rounded p-3 bg-muted/20">
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-xs font-semibold text-muted-foreground">
          Fallbacks GM — elapsed vs timeout ({recent.length} dernier{recent.length > 1 ? "s" : ""})
        </p>
        <p className="text-[10px] text-muted-foreground">
          <span className="text-destructive font-medium">{exceededCount}</span> dépassement{exceededCount > 1 ? "s" : ""} ·
          seuil {maxTimeout} ms
        </p>
      </div>
      <TooltipProvider delayDuration={100}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto"
          role="img"
          aria-label="Graphique elapsed_ms vs timeout_ms des derniers fallbacks GM"
        >
          {/* Axe Y simplifié : 3 graduations */}
          {[0, 0.5, 1].map((r) => {
            const v = Math.round(yMax * r);
            const y = yFor(v);
            return (
              <g key={r}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="hsl(var(--border))" strokeDasharray="2 3" strokeWidth={0.5} />
                <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="9" fill="hsl(var(--muted-foreground))">
                  {v}
                </text>
              </g>
            );
          })}

          {/* Ligne seuil timeout */}
          <line
            x1={padL}
            y1={timeoutY}
            x2={W - padR}
            y2={timeoutY}
            stroke="hsl(var(--destructive))"
            strokeWidth={1}
            strokeDasharray="4 3"
            opacity={0.7}
          />
          <text x={W - padR} y={timeoutY - 3} textAnchor="end" fontSize="9" fill="hsl(var(--destructive))">
            timeout
          </text>

          {/* Barres elapsed_ms */}
          {recent.map((p, idx) => {
            const x = padL + idx * slot + (slot - barW) / 2;
            const y = yFor(p.elapsed_ms);
            const h = padT + innerH - y;
            const fill = p.exceeded
              ? "hsl(var(--destructive))"
              : p.kind === "no_json"
                ? "hsl(var(--primary))"
                : "hsl(var(--muted-foreground))";
            return (
              <Tooltip key={idx}>
                <TooltipTrigger asChild>
                  <g className="cursor-help">
                    <rect x={x} y={y} width={barW} height={Math.max(1, h)} fill={fill} opacity={0.85} rx={1} />
                    {/* zone hover plus large */}
                    <rect x={padL + idx * slot} y={padT} width={slot} height={innerH} fill="transparent" />
                  </g>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  <div className="font-semibold">{p.turnLabel} · {p.kind}</div>
                  <div>elapsed: <span className="font-mono">{p.elapsed_ms} ms</span></div>
                  <div>timeout: <span className="font-mono">{p.timeout_ms} ms</span></div>
                  {p.exceeded && <div className="text-destructive font-medium">⚠ dépassement</div>}
                </TooltipContent>
              </Tooltip>
            );
          })}

          {/* Labels X (1 sur 2 si trop dense) */}
          {recent.map((p, idx) => {
            if (recent.length > 10 && idx % 2 !== 0) return null;
            const x = padL + idx * slot + slot / 2;
            return (
              <text key={`xl-${idx}`} x={x} y={H - 6} textAnchor="middle" fontSize="9" fill="hsl(var(--muted-foreground))">
                {p.turnLabel}
              </text>
            );
          })}
        </svg>
      </TooltipProvider>
    </div>
  );
}

interface Props {
  sessions: SessionRow[];
  selectedSessionId: string | null;
  onSelectSession: (sessionId: string | null) => void;
  onRefresh: () => void;
}

export default function SessionsTab({ sessions, selectedSessionId, onSelectSession, onRefresh }: Props) {
  const [selected, setSelected] = useState<SessionRow | null>(null);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const confirmLeave = useConfirmLeave();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pinnedMessageIndexes, setPinnedMessageIndexes] = useState<Set<number>>(new Set());
  const [pinningMessageIndexes, setPinningMessageIndexes] = useState<Set<number>>(new Set());
  const [pinnedStorageReady, setPinnedStorageReady] = useState<boolean | null>(null);
  const [faceRows, setFaceRows] = useState<FaceCueRow[]>([]);
  const [ttsByTurn, setTtsByTurn] = useState<Map<number, TtsReading>>(new Map());
  const [voiceByTurn, setVoiceByTurn] = useState<Map<number, VoiceTurnReading>>(new Map());
  const [video, setVideo] = useState<VideoSessionReading | null>(null);
  const [souvenirTitles, setSouvenirTitles] = useState<{ titles: Map<string, string>; ready: boolean }>({ titles: new Map(), ready: true });
  const [turnTraces, setTurnTraces] = useState<TurnTraceView[]>([]);
  const [traceStatus, setTraceStatus] = useState<TraceStatus>("idle");
  const [environmentFilter, setEnvironmentFilter] = useState("all");
  const [contextFilter, setContextFilter] = useState("all");
  const [characterFilter, setCharacterFilter] = useState("all");
  const [deviceFilter, setDeviceFilter] = useState("all");
  const [localeFilter, setLocaleFilter] = useState("all");
  const characterOptions = useMemo(() => sessionCharacterOptions(sessions), [sessions]);
  const visibleSessions = useMemo(() => sessions.filter((session) => (
    (environmentFilter === "all" || session.environment_id === environmentFilter)
    && (contextFilter === "all" || session.context_type === contextFilter)
    && (characterFilter === "all" || sessionCharacterMetadata(session).character_keys.includes(characterFilter))
    && (deviceFilter === "all" || sessionDeviceKey(session) === deviceFilter)
    && (localeFilter === "all" || sessionLocaleKey(session) === localeFilter)
  )), [characterFilter, contextFilter, deviceFilter, environmentFilter, localeFilter, sessions]);

  useEffect(() => {
    if (!selectedSessionId) {
      setSelected(null);
      return;
    }
    const session = sessions.find((candidate) => candidate.id === selectedSessionId);
    if (session) setSelected(session);
  }, [selectedSessionId, sessions]);

  useEffect(() => {
    if (!selected) {
      setPinnedMessageIndexes(new Set());
      setPinnedStorageReady(null);
      return;
    }
    let active = true;
    setPinnedStorageReady(null);
    void supabase
      .from("rag_lab_pinned_questions")
      .select("message_index")
      .eq("session_id", selected.id)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setPinnedMessageIndexes(new Set());
          setPinnedStorageReady(false);
          return;
        }
        setPinnedMessageIndexes(new Set((data || []).map((row) => row.message_index)));
        setPinnedStorageReady(true);
      });
    return () => { active = false; };
  }, [selected]);

  useEffect(() => {
    if (!selected) {
      setFaceRows([]);
      setTtsByTurn(new Map());
      setVoiceByTurn(new Map());
      setVideo(null);
      setTurnTraces([]);
      setTraceStatus("idle");
      return;
    }
    let active = true;
    const sessionId = selected.id;
    setFaceRows([]);
    setTtsByTurn(new Map());
    setVoiceByTurn(new Map());
    setVideo(null);
    setTurnTraces([]);
    setTraceStatus(selected.diagnostic_trace_enabled ? "loading" : "untraced");
    // Turn detail lot 3: headings of the souvenirs sent, from the readable RAG index (public read).
    const souvenirIds = [...new Set((Array.isArray(selected.conversation_log) ? selected.conversation_log : [])
      .flatMap((msg) => (msg as AdminConversationMessage).pipeline?.prompt?.souvenirs ?? []))].slice(0, 300);
    setSouvenirTitles({ titles: new Map(), ready: souvenirIds.length === 0 });
    if (souvenirIds.length) {
      void supabase.from("embeddings").select("id,content").in("id", souvenirIds)
        .then(({ data }) => {
          if (!active) return;
          const titles = new Map<string, string>();
          for (const row of data ?? []) {
            const title = souvenirTitle(row.content);
            if (title) titles.set(row.id, title);
          }
          setSouvenirTitles({ titles, ready: true });
        });
    }
    // Turn detail lot 2: only telemetry already written per turn, read through narrow JSON paths.
    const finished = supabase.from("voice_turn_events" as never)
      .select("turn_index,event_name,created_at,character:metadata_json->>character,cue:metadata_json->avatar_cue,status:metadata_json->>status,input_mode:metadata_json->>input_mode,services:metadata_json->services,first_sound:metadata_json->durations->origin_to_output_estimated_ms,capture_error:metadata_json->capture_error,output_stream:metadata_json->output_stream")
      .eq("session_id", sessionId).eq("event_name", "voice_turn_finished")
      .order("created_at", { ascending: true }).limit(500);
    const completed = supabase.from("voice_turn_events" as never)
      .select("turn_index,event_name,created_at,severity,blocker_step,character:metadata_json->>character,trigger:metadata_json->>stt_trigger,error_type:metadata_json->>error_type,had_fallback:metadata_json->had_fallback,rag_matches:metadata_json->rag->matches_count,tts_failed:metadata_json->tts_segments_failed,stt_ms:metadata_json->t_stt_total_ms,tts_first_byte_ms:metadata_json->t_tts_first_byte_ms,video_wait_ms:metadata_json->t_video_wait_ms")
      .eq("session_id", sessionId).eq("event_name", "voice_turn_completed")
      .order("created_at", { ascending: true }).limit(500);
    void Promise.all([finished, completed]).then(([finishedResult, completedResult]) => {
      if (!active) return;
      const completedRows = (completedResult.data ?? []) as unknown as Array<Record<string, unknown>>;
      // Lot 4: a reply's finished row can carry the next turn_index; read it at its completed row's turn.
      const finishedRows = alignFinishedTurns((finishedResult.data ?? []) as unknown as Array<Record<string, unknown>>, completedRows);
      setFaceRows(finishedRows as unknown as FaceCueRow[]);
      setVoiceByTurn(indexVoiceTurns([...finishedRows, ...completedRows]));
    });
    void supabase.from("voice_turn_events" as never)
      .select("event_name,turn_index,metadata_json")
      .eq("session_id", sessionId).in("event_name", [...AVATAR_VIDEO_EVENTS])
      .order("created_at", { ascending: true }).limit(500)
      .then(({ data }) => { if (active) setVideo(readAvatarVideo(data ?? [])); });
    void supabase.from("audio_latencies" as never)
      .select("turn_index,metadata_json")
      .eq("session_id", sessionId).eq("direction", "out")
      .order("created_at", { ascending: true }).limit(500)
      .then(({ data }) => {
        if (active) setTtsByTurn(indexTtsByTurn((data ?? []) as Array<{ turn_index?: unknown; metadata_json?: unknown }>));
      });
    if (selected.diagnostic_trace_enabled) {
      void supabase.from("conversation_turn_traces" as never)
        .select("turn_index,character_name,matches:trace->rag->matches,settings:trace->maxCall->requestedSettings,search:trace->rag->request")
        .eq("session_id", sessionId)
        .order("turn_index", { ascending: true }).limit(200)
        .then(({ data, error }) => {
          if (!active) return;
          if (error) {
            setTurnTraces([]);
            setTraceStatus("error");
            return;
          }
          setTurnTraces(((data ?? []) as Array<{ turn_index?: unknown; character_name?: unknown; matches?: unknown; settings?: unknown; search?: unknown }>)
            .map(readTurnTrace)
            .filter((row): row is TurnTraceView => row != null));
          setTraceStatus("ready");
        });
    }
    return () => { active = false; };
  }, [selected]);

  async function toggleRAGLabQuestion(messageIndex: number, question: string, checked: boolean) {
    if (!selected || pinningMessageIndexes.has(messageIndex)) return;
    setPinningMessageIndexes((current) => new Set(current).add(messageIndex));
    try {
      const request = checked
        ? supabase.from("rag_lab_pinned_questions").insert({
            session_id: selected.id,
            message_index: messageIndex,
            question: question.trim().slice(0, 600),
            character_name: selected.personnage_appele || "Max",
          })
        : supabase.from("rag_lab_pinned_questions").delete().eq("session_id", selected.id).eq("message_index", messageIndex);
      const { error } = await request;
      if (error) throw new Error(error.message);
      setPinnedMessageIndexes((current) => {
        const next = new Set(current);
        if (checked) next.add(messageIndex);
        else next.delete(messageIndex);
        return next;
      });
      toast.success(checked ? "Question envoyée au Laboratoire RAG" : "Question retirée du Laboratoire RAG");
    } catch (error) {
      setPinnedStorageReady(false);
      toast.error(`Laboratoire RAG indisponible : ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setPinningMessageIndexes((current) => {
        const next = new Set(current);
        next.delete(messageIndex);
        return next;
      });
    }
  }

  // window.confirm() est bloqué silencieusement dans l'iframe de prévisualisation :
  // confirmation par double clic (le 1er clic arme, le 2e dans les 4 s supprime).
  const [armedDelete, setArmedDelete] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [armedBulk, setArmedBulk] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [preparedExport, setPreparedExport] = useState<{ blob: Blob; filename: string } | null>(null);
  const selectionKey = [...checkedIds].sort().join(",");
  useEffect(() => { setPreparedExport(null); }, [selectionKey]);
  async function exportChecked() {
    if (preparedExport) {
      await downloadSessionMarkdown(preparedExport.blob, preparedExport.filename);
      return;
    }
    const selection = sessions.filter(session => checkedIds.has(session.id));
    if (!selection.length) return;
    setExporting(true);
    try {
      const result = await prepareSessionsMarkdown(selection);
      setPreparedExport(result);
      if (result.warningCount) toast.warning("Export prêt ; certains diagnostics sont indisponibles et signalés dans le document.");
      else toast.success("Export Markdown prêt à télécharger");
    } catch (error) {
      toast.error(`Export impossible : ${error instanceof Error ? error.message : String(error)}`);
    } finally { setExporting(false); }
  }
  function toggleChecked(id: string, on: boolean) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }
  async function deleteChecked() {
    if (!armedBulk) {
      setArmedBulk(true);
      toast.warning("Cliquez à nouveau pour confirmer la suppression");
      setTimeout(() => setArmedBulk(false), 4000);
      return;
    }
    setArmedBulk(false);
    setBulkDeleting(true);
    const ids = [...checkedIds];
    let failed = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await supabase.from("sessions").delete().in("id", ids.slice(i, i + 100));
      if (error) { failed += 1; toast.error("Erreur suppression: " + error.message); }
    }
    if (!failed) toast.success(`${ids.length} session(s) supprimée(s)`);
    if (selected && checkedIds.has(selected.id)) onSelectSession(null);
    setCheckedIds(new Set());
    setBulkDeleting(false);
    onRefresh();
  }
  async function deleteSession(id: string) {
    if (armedDelete !== id) {
      setArmedDelete(id);
      toast.warning("Cliquez à nouveau sur Supprimer pour confirmer");
      setTimeout(() => setArmedDelete((cur) => (cur === id ? null : cur)), 4000);
      return;
    }
    setArmedDelete(null);
    setDeleting(id);
    const { error } = await supabase.from("sessions").delete().eq("id", id);
    if (error) {
      toast.error("Erreur suppression: " + error.message);
    } else {
      toast.success("Session supprimée");
      if (selected?.id === id) onSelectSession(null);
      onRefresh();
    }
    setDeleting(null);
  }

  async function saveName(id: string) {
    const { error } = await supabase.from("sessions").update({ name: nameInput || null }).eq("id", id);
    if (error) {
      return toastSaveError(error);
    }
    toast.success("Nom mis à jour");
    if (selected?.id === id) setSelected({ ...selected, name: nameInput || null });
    onRefresh();
    setEditingName(null);
  }

  async function saveNote(id: string) {
    const { error } = await supabase.from("sessions").update({ admin_note: noteInput || null }).eq("id", id);
    if (error) {
      return toastSaveError(error);
    }
    toast.success("Note mise à jour");
    if (selected?.id === id) setSelected({ ...selected, admin_note: noteInput || null });
    onRefresh();
    setEditingNote(null);
  }

  const noteDirty = editingNote !== null && noteInput !== (sessions.find((s) => s.id === editingNote)?.admin_note || "");
  const nameDirty = editingName !== null && nameInput !== (sessions.find((s) => s.id === editingName)?.name || "");
  useUnsavedChanges({
    dirty: noteDirty, label: "Note de session", save: () => saveNote(editingNote!), discard: () => setEditingNote(null),
  });
  useUnsavedChanges({
    dirty: nameDirty, label: "Nom de session", save: () => saveName(editingName!), discard: () => setEditingName(null),
  });

  return (
    <div data-testid="sessions-layout" className="grid grid-cols-1 items-stretch gap-4 lg:h-[calc(100dvh-15rem)] lg:min-h-[32rem] lg:grid-cols-[22rem_minmax(0,1fr)_22rem]">
      <section data-testid="session-list" className="flex h-[40vh] min-h-0 flex-col lg:h-full">
        <div className="mb-2 flex shrink-0 items-center justify-between">
          <h2 className="text-lg font-semibold">Sessions</h2>
          <Button size="sm" variant="outline" onClick={onRefresh}>Rafraîchir</Button>
        </div>
        <div className="mb-2 grid shrink-0 grid-cols-2 gap-1.5 [&_button[role=combobox]]:h-8 [&_button[role=combobox]]:px-2 [&_button[role=combobox]]:text-xs">
          <Select value={environmentFilter} onValueChange={setEnvironmentFilter}>
            <SelectTrigger aria-label="Filtrer par environnement"><SelectValue placeholder="Environnement" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous environnements</SelectItem>
              <SelectItem value="prod">Production</SelectItem>
              <SelectItem value="sandbox-ulrich">Sandbox — Ulrich</SelectItem>
              <SelectItem value="sandbox-romed">Sandbox — Romed</SelectItem>
              <SelectItem value="sandbox-benoit">Sandbox — Benoît</SelectItem>
              <SelectItem value="sandbox-julien">Sandbox — Julien</SelectItem>
            </SelectContent>
          </Select>
          <Select value={contextFilter} onValueChange={setContextFilter}>
            <SelectTrigger aria-label="Filtrer par contexte"><SelectValue placeholder="Contexte" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les contextes</SelectItem>
              <SelectItem value="public">Public</SelectItem>
              <SelectItem value="user_test">Test utilisateur</SelectItem>
              <SelectItem value="sandbox">Sandbox</SelectItem>
              <SelectItem value="internal">Interne</SelectItem>
            </SelectContent>
          </Select>
          <Select value={characterFilter} onValueChange={setCharacterFilter}>
            <SelectTrigger aria-label="Filtrer les sessions par personnage"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les personnages</SelectItem>
              {characterOptions.map(({ key, label }) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={deviceFilter} onValueChange={setDeviceFilter}>
            <SelectTrigger aria-label="Filtrer par appareil"><SelectValue placeholder="Appareil" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les appareils</SelectItem>
              {DEVICE_CLASSES.map((device) => <SelectItem key={device} value={device}>{DEVICE_CLASS_LABELS[device]}</SelectItem>)}
              <SelectItem value={UNKNOWN_DEVICE}>Inconnu</SelectItem>
            </SelectContent>
          </Select>
          <Select value={localeFilter} onValueChange={setLocaleFilter}>
            <SelectTrigger aria-label="Filtrer par langue"><SelectValue placeholder="Langue" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les langues</SelectItem>
              {LOCALES.map((locale) => <SelectItem key={locale} value={locale}>{LOCALE_ADMIN_NAMES[locale]}</SelectItem>)}
              <SelectItem value={UNKNOWN_LOCALE}>Inconnue</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="mb-2 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
          <Checkbox
            aria-label="Tout sélectionner"
            disabled={exporting}
            checked={visibleSessions.length > 0 && visibleSessions.every((s) => checkedIds.has(s.id))}
            onCheckedChange={(v) => setCheckedIds(v === true ? new Set(visibleSessions.map((s) => s.id)) : new Set())}
          />
          <span className="text-muted-foreground">{checkedIds.size} sélectionnée(s) · {visibleSessions.length} affichées sur {sessions.length}</span>
        </div>
        <div className="mb-2 grid shrink-0 grid-cols-2 gap-1.5">
          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={checkedIds.size === 0 || exporting || bulkDeleting} onClick={() => void exportChecked()}>
            {exporting ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Download className="mr-1 h-3 w-3" />}
            {exporting ? "Préparation…" : preparedExport ? "Télécharger Markdown" : "Exporter en Markdown"}
          </Button>
          <Button
            size="sm"
            variant={armedBulk ? "destructive" : "outline"}
            className="h-7 px-2 text-xs"
            disabled={checkedIds.size === 0 || bulkDeleting || exporting}
            onClick={deleteChecked}
          >
            <Trash2 className="mr-1 h-3 w-3" />
            {armedBulk ? `Confirmer (${checkedIds.size})` : "Supprimer la sélection"}
          </Button>
        </div>
        <ScrollArea className="min-h-0 flex-1 rounded-lg border">
          {visibleSessions.map((s) => (
            <div
              key={s.id}
              className={`relative group w-full text-left p-3 border-b hover:bg-accent/50 transition-colors cursor-pointer ${
                selected?.id === s.id ? "bg-accent" : ""
              }`}
              onClick={() => {
                setSelected(s);
                onSelectSession(s.id);
              }}
            >
              <div className="flex gap-2 pr-14">
                <div onClick={(e) => e.stopPropagation()} className="pt-0.5">
                  <Checkbox
                    aria-label="Sélectionner la session"
                    disabled={exporting}
                    checked={checkedIds.has(s.id)}
                    onCheckedChange={(v) => toggleChecked(s.id, v === true)}
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-semibold">{s.name || autoSessionTitle(s)}</span>
                  <p className="text-xs text-muted-foreground">{fmt(s.started_at)}</p>
                  {/* The automatic title already names the characters; only a custom name needs this line. */}
                  {!(s.name || autoSessionTitle(s)).includes(sessionCharacterLabel(s)) && (
                    <p className="text-xs text-muted-foreground">{sessionCharacterLabel(s)}</p>
                  )}
                </div>
              </div>
              {/* Action buttons on hover */}
              <div className="absolute right-2 top-2 hidden group-hover:flex gap-1">
                <Link
                  to={`${adminTabPath("latency")}?session=${encodeURIComponent(s.id)}`}
                  onClick={(e) => e.stopPropagation()}
                  className="p-1 rounded bg-muted/80 hover:bg-muted text-muted-foreground"
                  title="Voir latences & blocages"
                >
                  <Activity className="w-3 h-3" />
                </Link>
                <button
                  onClick={(e) => { e.stopPropagation(); confirmLeave(() => { setEditingName(s.id); setNameInput(s.name || ""); }); }}
                  className="p-1 rounded bg-muted/80 hover:bg-muted text-muted-foreground"
                  title="Renommer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); confirmLeave(() => { setEditingNote(s.id); setNoteInput(s.admin_note || ""); }); }}
                  className="p-1 rounded bg-muted/80 hover:bg-muted text-muted-foreground"
                  title="Note"
                >
                  <MessageSquare className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); deleteSession(s.id); }}
                  className="p-1 rounded bg-destructive/20 hover:bg-destructive/40 text-destructive"
                  title="Supprimer"
                  disabled={deleting === s.id}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {/* Inline edit: name */}
              {editingName === s.id && (
                <div className="mt-2 flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <Input
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Nom de la session..."
                    className="h-7 text-xs"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && saveName(s.id)}
                  />
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => saveName(s.id)}><Check className="w-3 h-3" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingName(null)}><X className="w-3 h-3" /></Button>
                </div>
              )}

              {/* Inline edit: note */}
              {editingNote === s.id && (
                <div className="mt-2 space-y-1" onClick={(e) => e.stopPropagation()}>
                  <Textarea
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Note / commentaire..."
                    className="text-xs min-h-[60px]"
                    autoFocus
                  />
                  <div className="flex gap-1">
                    <SaveButton dirty={noteDirty} className="h-6 text-xs" onClick={() => void saveNote(s.id)} />
                    <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setEditingNote(null)}>Annuler</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {visibleSessions.length === 0 && (
            <p className="p-4 text-muted-foreground text-sm">Aucune session</p>
          )}
        </ScrollArea>
      </section>

      <section data-testid="session-conversation" className="flex min-h-[24rem] min-w-0 flex-col lg:h-full lg:min-h-0">
        {selected ? (
          <>
            <div className="mb-2 flex shrink-0 items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{selected.name || autoSessionTitle(selected)}</h2>
              <span className="text-xs text-muted-foreground">
                {Array.isArray(selected.conversation_log) ? selected.conversation_log.length : 0} messages
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border p-4">
              <ConversationColumn
                session={selected}
                pinnedMessageIndexes={pinnedMessageIndexes}
                pinningMessageIndexes={pinningMessageIndexes}
                pinnedStorageReady={pinnedStorageReady}
                onToggleRag={(messageIndex, question, checked) => void toggleRAGLabQuestion(messageIndex, question, checked)}
                traceStatus={traceStatus}
                turnTraces={turnTraces}
                ttsByTurn={ttsByTurn}
                voiceByTurn={voiceByTurn}
                video={video}
                souvenirTitles={souvenirTitles}
                faceRows={faceRows}
              />
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center rounded-lg border p-8 text-center text-muted-foreground">
            Sélectionne une session pour lire la conversation
          </div>
        )}
      </section>

      <section data-testid="session-details" className="min-h-0 lg:h-full">
        {selected ? (
          <div className="rounded-lg border p-4 lg:h-full lg:overflow-y-auto">
            <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
              <h2 className="text-lg font-semibold">
                {selected.name || autoSessionTitle(selected)}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {selected.diagnostic_trace_enabled && (
                  <Link to={`${adminTabPath("pipeline")}?session=${encodeURIComponent(selected.id)}`}>
                    <Button size="sm" variant="outline">
                      <ScanSearch className="mr-1 h-3 w-3" /> Analyser les tours
                    </Button>
                  </Link>
                )}
                <Link to={`${adminTabPath("latency")}?session=${encodeURIComponent(selected.id)}`}>
                  <Button size="sm" variant="outline">
                    <Activity className="w-3 h-3 mr-1" /> Voir latences
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => deleteSession(selected.id)}
                  disabled={deleting === selected.id}
                >
                  <Trash2 className="w-3 h-3 mr-1" /> Supprimer
                </Button>
              </div>
            </div>

            {selected.admin_note && (
              <p className="text-sm italic text-muted-foreground mb-3 bg-muted/20 rounded p-2">💬 {selected.admin_note}</p>
            )}

            <div className="grid grid-cols-2 gap-2 text-sm mb-4">
              <Stat label="Début" value={fmt(selected.started_at)} />
              <Stat label="Fin" value={fmt(selected.ended_at)} />
              <Stat label="Trust" value={String(selected.trust_level ?? 0)} />
              <Stat label="Durée" value={`${selected.duration_seconds ?? "—"}s`} />
              <Stat label="Branch" value={selected.branch || "—"} />
              <Stat label="Raison fin" value={selected.game_over_reason || "—"} />
              <Stat label="Personnages rencontrés" value={sessionCharacterMetadata(selected).character_keys.map(displayNameForCharacter).join(", ") || "Aucune conversation"} />
              <Stat label="Parcours des personnages" value={sessionCharacterLabel(selected)} />
              <Stat label="Changements de personnage" value={String(sessionCharacterMetadata(selected).character_switch_count)} />
              <Stat label="Compte" value={selected.account_display_name ?? "public"} />
              <Stat label="Environnement" value={selected.environment_id} />
              <Stat label="Contexte" value={selected.context_type} />
              <Stat label="Appareil" value={sessionDeviceLabel(selected)} />
              <Stat label="Langue" value={sessionLocaleAdminLabel(selected)} />
              <Stat label="Campagne" value={selected.campaign_id || "—"} />
              <Stat label="Testeur" value={selected.tester_label || "—"} />
              <Stat label="Invitation" value={selected.test_invitation_id?.slice(0, 8) || "—"} />
              <Stat label="Statut" value={selected.ended_at ? "Terminée" : "En cours"} />
              <Stat label="Trace" value={selected.diagnostic_trace_enabled ? "Tracée" : "Non enregistrée"} />
              <Stat label="Identifiant" value={selected.id} />
            </div>

            <EffectiveSettingsSummary deviceInfo={selected.device_info} />

            {selected.triggers_activated?.length ? (
              <div className="mb-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Triggers activés</p>
                <div className="flex flex-wrap gap-1">
                  {selected.triggers_activated.map((t) => (
                    <span key={t} className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded">{t}</span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* PRD4 — Rôle utilisateur */}
            {selected.player_role && typeof selected.player_role === "object" && (
              <div className="mb-3 border rounded p-3 bg-muted/20">
                <p className="text-xs font-semibold text-muted-foreground mb-2">
                  Rôle utilisateur (PRD4)
                </p>
                {selected.player_role.summary_for_user && (
                  <p className="text-sm mb-1">
                    <span className="text-muted-foreground">Pour le joueur : </span>
                    {selected.player_role.summary_for_user}
                  </p>
                )}
                {selected.player_role.summary_for_max && (
                  <p className="text-sm mb-2 italic">
                    <span className="text-muted-foreground not-italic">Pour Max : </span>
                    {selected.player_role.summary_for_max}
                  </p>
                )}
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                    JSON complet
                  </summary>
                  <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[10px] bg-background/40 rounded p-2 max-h-48 overflow-auto">
{JSON.stringify(selected.player_role, null, 2)}
                  </pre>
                </details>
              </div>
            )}

            <HandoffAuditTimeline sessionId={selected.id} />
            <AvatarVideoSession reading={video} />
            <AvatarSyncByLine sessionId={selected.id} />
            <AvatarCueTrajectory sessionId={selected.id} />

            {/* PRD4 — Timeline GM post-turn */}
            {Array.isArray(selected.gm_post_turn_log) && selected.gm_post_turn_log.length > 0 && (
              <div className="mb-3 border rounded p-3 bg-muted/20">
                <p className="text-xs font-semibold text-muted-foreground mb-2">
                  Game Master post-turn ({selected.gm_post_turn_log.length} évaluations)
                  {" · "}mode GM : {sessionGmModeLabel(selected.gm_post_turn_log)}
                </p>
                <CharacterStateHistory log={selected.gm_post_turn_log} />
                <div className="space-y-1.5">
                    {selected.gm_post_turn_log.map((evalEntry, i) => (
                      <div
                        key={i}
                        className="text-[11px] border-l-2 border-primary/40 pl-2 py-1"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-muted-foreground">
                            T{evalEntry.turn_index ?? i + 1}
                          </span>
                          <span className={evalEntry.engagement_delta >= 0 ? "text-green-400" : "text-red-400"}>
                            engagement {evalEntry.engagement_delta >= 0 ? "+" : ""}
                            {evalEntry.engagement_delta ?? 0}
                          </span>
                          {evalEntry.role_usage_quality && (
                            <span className="bg-muted/60 px-1.5 rounded text-[10px]">
                              rôle: {evalEntry.role_usage_quality}
                            </span>
                          )}
                          {evalEntry.confusion_detected && (
                            <span className="text-amber-400">⚠ confusion</span>
                          )}
                          {evalEntry.end_recommended && (
                            <span className="text-red-400 font-semibold">END</span>
                          )}
                          {evalEntry.moderation_flag && (
                            <span className="text-red-400 font-semibold">MOD</span>
                          )}
                          {typeof evalEntry.latency_ms === "number" && (
                            <span className="font-mono text-muted-foreground">
                              {evalEntry.latency_ms}ms
                            </span>
                          )}
                        </div>
                        {evalEntry.execution_reason && (
                          <p className="font-mono mt-0.5">GM : {evalEntry.execution_status} / {evalEntry.execution_reason}</p>
                        )}
                        {evalEntry.validation_issues?.map((issue, index) => (
                          <p key={index} className="text-amber-400 mt-0.5">
                            {issue.code}{issue.reason ? ` : ${issue.reason}` : ""}
                            {issue.missing_fields?.length ? ` — champs manquants : ${issue.missing_fields.join(", ")}` : ""}
                            {issue.output_shape ? ` — forme : ${issue.output_shape}${issue.finish_reason ? `, fin ${issue.finish_reason}` : ""}${issue.completion_tokens != null ? `, ${issue.completion_tokens} tokens` : ""}` : ""}
                          </p>
                        ))}
                        {evalEntry.next_turn_guidance && (
                          <p className="text-muted-foreground mt-0.5 italic">
                            → {evalEntry.next_turn_guidance}
                            {evalEntry.speech_guidance === "off" && " (mode GM léger : conseil non transmis au personnage)"}
                          </p>
                        )}
                        <p className="mt-0.5" data-testid="gm-to-character">
                          <span className="font-semibold">GM → personnage :</span> {describeGmToCharacter(evalEntry)}
                        </p>
                        {evalEntry.character_state_used && (
                          <p className="mt-0.5 text-muted-foreground" data-testid="character-state-line">
                            <span className="font-semibold">État joué :</span> {describeStateLevels(evalEntry.character_state_used)}
                            {evalEntry.character_state_applied && Object.keys(evalEntry.character_state_applied).length > 0
                              && ` (GM → ${Object.entries(evalEntry.character_state_applied).map(([k, v]) => `${k} ${Number(v) > 0 ? "+" : ""}${v}`).join(", ")} au tour suivant)`}
                          </p>
                        )}
                        {Array.isArray(evalEntry.topics_covered) && evalEntry.topics_covered.length > 0 && (
                          <p className="text-muted-foreground/70 mt-0.5">
                            sujets: {evalEntry.topics_covered.join(", ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
              </div>
            )}

            {Array.isArray(selected.conversation_log) && selected.conversation_log.length > 0 && (
              <GmFallbackChart log={selected.conversation_log} />
            )}

            {selected.questionnaire_responses && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-1">Questionnaire</p>
                <div className="grid grid-cols-2 gap-2 text-sm bg-muted/30 rounded p-3">
                  <Stat label="Note expérience" value={`${selected.questionnaire_responses.experience_rating}/10`} />
                  <Stat label="NPS" value={`${selected.questionnaire_responses.nps}/10`} />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="border rounded-lg p-8 text-center text-muted-foreground">
            Sélectionne une session pour voir les détails
          </div>
        )}
      </section>
    </div>
  );
}
