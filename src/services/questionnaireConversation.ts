/**
 * Answers go to the last real conversation (C10, 22 Dec 2026): a tester who comes back only to answer opens an empty
 * session, and their questionnaire used to land on it. The rule is `public.questionnaire_conversation`; whatever
 * fails here (function not deployed, slow network, unreadable row) keeps today's behaviour: the current session.
 */
import { supabase } from "@/integrations/supabase/client";
import type { ConversationalSessionContext, ConversationMessage, UserRoleProfile } from "@/types";
import { withTimeout } from "./asyncUtils";
import { buildSessionContext } from "./conversationalQuestionnaire";

/** From this many player sentences, a session is a real conversation and keeps its own questionnaire. */
export const REAL_CONVERSATION_MIN_SENTENCES = 2;
const RESOLVE_TIMEOUT_MS = 2_500;

const isSpeaker = (value: unknown): value is "max" | "emma" => value === "max" || value === "emma";

async function readConversationContext(current: ConversationalSessionContext): Promise<ConversationalSessionContext | null> {
  const { data: targetId, error } = await supabase.rpc("questionnaire_conversation", { p_session_id: current.session_id! });
  if (error || !targetId) return null;
  const { data: row, error: rowError } = await supabase.from("sessions")
    .select("id, conversation_log, duration_seconds, has_seen_film, teaser_shown, active_character, game_over_reason, device_class, output_mode, streaming_avatar_fallback_reason, player_role")
    .eq("id", targetId).maybeSingle();
  if (rowError || !row || !Array.isArray(row.conversation_log)) return null;
  const conversation = (row.conversation_log as unknown as ConversationMessage[]).filter((message) => typeof message?.content === "string");
  const first = conversation.find((message) => isSpeaker(message.role))?.role ?? row.active_character;
  const device = row.device_class;
  return {
    ...buildSessionContext({
      sessionId: row.id,
      film: row.has_seen_film === "vu" || row.has_seen_film === "pas_vu" || row.has_seen_film === "rappel" ? row.has_seen_film : null,
      teaserSeen: row.teaser_shown === true,
      teaserSkipped: false,
      startingCharacter: isSpeaker(first) ? first : current.starting_character,
      conversation,
      // Not stored per session: left empty rather than borrowed from the session that only opened the questionnaire.
      watchedVideos: [],
      turnLatenciesMs: [],
      micErrors: 0,
      durationSeconds: row.duration_seconds ?? 0,
      handsFree: current.hands_free,
      endReason: row.game_over_reason,
      deviceClass: device === "smartphone" || device === "tablet" || device === "desktop" ? device : current.device_class,
      callMode: row.output_mode === "streaming_avatar" ? "streaming_avatar" : "tts",
      avatarFallback: Boolean(row.streaming_avatar_fallback_reason),
      roleProfile: row.player_role as unknown as UserRoleProfile | null,
      posture: null,
    }),
    filled_from_session_id: current.session_id!,
  };
}

/** The session facts the answers are about: an earlier real conversation, else the current session as it is. Never throws. */
export async function resolveQuestionnaireContext(current: ConversationalSessionContext): Promise<ConversationalSessionContext> {
  if (!current.session_id || current.turn_count >= REAL_CONVERSATION_MIN_SENTENCES) return current;
  try {
    return await withTimeout("questionnaire conversation", readConversationContext(current), RESOLVE_TIMEOUT_MS) ?? current;
  } catch (error) {
    console.warn("[Conversational questionnaire] earlier conversation not read, current session kept:", error);
    return current;
  }
}
