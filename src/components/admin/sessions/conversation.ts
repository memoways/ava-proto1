import { displayNameForCharacter } from "@/services/characterRegistry";
import { describeStateLevels } from "@/services/characterState";
import { describeGmToCharacter, findGmEntryForReply } from "@/services/gmInjectedView";
import { isQuestionLike } from "@/services/ragQuestionCorpus";
import { labelSummary } from "@/services/sessionTurnReading";
import { turnAlerts, voiceForCharacter, type TurnAlert, type VoiceTurnReading } from "@/services/turnDetailReading";
import type { PromptSectionsDigest } from "@/types";
import type { AdminConversationMessage, FaceCueRow, GmPostTurnEntry, SessionRow } from "./sessionTypes";
import type { TurnGmView } from "./turnDetail";

export interface ConversationItem { msg: AdminConversationMessage; index: number }
interface ConversationGroup {
  turn: number | null;
  items: ConversationItem[];
}

export const sessionLog = (session: Pick<SessionRow, "conversation_log">): AdminConversationMessage[] => (Array.isArray(session.conversation_log) ? session.conversation_log : []);
export const sessionGmLog = (session: Pick<SessionRow, "gm_post_turn_log">): GmPostTurnEntry[] => (Array.isArray(session.gm_post_turn_log) ? session.gm_post_turn_log : []);

export function conversationGroups(log: AdminConversationMessage[]): ConversationGroup[] {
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

export function faceForReply(rows: FaceCueRow[], turn: number, character: string): string | null {
  const row = rows.find((item) => (
    item.turn_index === turn
    && (item.character ?? "").toLowerCase() === character.toLowerCase()
    && item.cue
    && typeof item.cue.cue === "string"
  ));
  if (!row?.cue) return null;
  return row.cue.emotion ? `${row.cue.cue} · ${row.cue.emotion}` : row.cue.cue;
}

/** What one character did at a turn; `item` is null when nobody answered. */
export interface ReplyView {
  item: ConversationItem | null;
  role: string | null;
  label: string;
  entry: GmPostTurnEntry | null;
  voice?: VoiceTurnReading;
  digest: PromptSectionsDigest | null;
  alerts: TurnAlert[];
}

export interface TurnView {
  key: number | string;
  /** Null: the character spoke first. */
  turn: number | null;
  items: ConversationItem[];
  reply?: ConversationItem;
  twoCharacters: boolean;
  labels: string | null;
  voice?: VoiceTurnReading;
  details: ReplyView[];
  alerts: TurnAlert[];
  /** The player's message, when it can be kept for the laboratory. */
  question: ConversationItem | null;
}

/** The character written with the message; a turn without reply is named Max, as before. */
const writtenSpeaker = (item: ConversationItem | null) => displayNameForCharacter(item && item.msg.role !== "user" ? item.msg.role : "max");

/** The conversation turn by turn, with the alerts and the Game Master entry of each reply. */
export function turnViews(
  log: AdminConversationMessage[],
  gmLog: GmPostTurnEntry[],
  voiceByTurn: ReadonlyMap<number, VoiceTurnReading>,
  nameOf: (item: ConversationItem | null) => string = writtenSpeaker,
): TurnView[] {
  return conversationGroups(log).map((group) => {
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
    const details = (replies.length ? replies : [null]).map((item): ReplyView => {
      const role = item?.msg.role ?? null;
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
      return { item, role, label: nameOf(item), entry, voice: ownVoice, digest: ownDigest, alerts: ownAlerts };
    });
    const alerts = twoCharacters
      ? details.flatMap((detail) => detail.alerts.map((alert) => ({ ...alert, text: `${detail.label} · ${alert.text}` })))
      : details[0]?.alerts ?? [];
    const question = userItem && typeof userItem.msg.content === "string" && isQuestionLike(userItem.msg.content)
      ? userItem
      : null;
    return { key: group.items[0]?.index ?? "ouverture", turn, items: group.items, reply, twoCharacters, labels, voice, details, alerts, question };
  });
}

/** What the Game Master did for one reply; null when the session has no entry at all. */
export function gmOfReply(detail: ReplyView, gmLog: GmPostTurnEntry[]): TurnGmView | null {
  if (!detail.entry && !gmLog.length) return null;
  return {
    status: detail.entry?.execution_status ?? null,
    reason: detail.entry?.execution_reason ?? null,
    latencyMs: detail.entry?.latency_ms ?? null,
    model: detail.entry?.model ?? null,
    toCharacter: detail.item ? describeGmToCharacter(detail.entry) : null,
    guidance: detail.entry?.next_turn_guidance ?? null,
    topics: Array.isArray(detail.entry?.topics_covered) ? detail.entry.topics_covered : [],
  };
}

export const playedState = (detail: ReplyView): string | null => (detail.entry?.character_state_used ? describeStateLevels(detail.entry.character_state_used) : null);

export interface FallbackPoint {
  index: number;        // index du message Max dans le log
  turnLabel: string;    // ex "T3" : n-ième message de personnage
  /** Turn of the conversation: messages of the player so far. */
  turn: number;
  elapsed_ms: number;
  timeout_ms: number;
  kind: string;
  exceeded: boolean;
}

/** Replies written without the Game Master, with the time it took against its limit. */
export function gmFallbackPoints(log: AdminConversationMessage[]): FallbackPoint[] {
  let turnCount = 0;
  let turn = 0;
  const points: FallbackPoint[] = [];
  for (let i = 0; i < log.length; i++) {
    const m = log[i];
    if (m?.role === "user") { turn += 1; continue; }
    turnCount += 1;
    const fb = m.gmFallback;
    if (!fb || typeof fb.elapsed_ms !== "number") continue;
    const timeout_ms = typeof fb.timeout_ms === "number" ? fb.timeout_ms : 4000;
    points.push({
      index: i,
      turnLabel: `T${turnCount}`,
      turn,
      elapsed_ms: fb.elapsed_ms,
      timeout_ms,
      kind: fb.kind || "?",
      exceeded: fb.elapsed_ms >= timeout_ms,
    });
  }
  return points;
}
