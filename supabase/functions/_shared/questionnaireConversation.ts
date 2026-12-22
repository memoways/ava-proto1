/**
 * Which session a questionnaire row belongs to (C10, 22 Dec 2026). The page sends its own session (the one the guard
 * accepts) and, when the answers are about an earlier conversation, that conversation. The rule itself lives in SQL
 * (`public.questionnaire_conversation`); here the claim is only checked, before and after the answers are saved.
 */
export interface QuestionnaireSessionRow {
  id: string;
  user_id: string | null;
  test_invitation_id: string | null;
  environment_id: string | null;
  started_at: string | null;
  questionnaire_responses: unknown;
}

const MAX_GAP_MS = 7 * 24 * 60 * 60 * 1000;

export function claimedConversationId(payload: { sessionId?: unknown; conversationSessionId?: unknown }): string | null {
  const id = typeof payload?.conversationSessionId === "string" ? payload.conversationSessionId.trim() : "";
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) && id !== payload.sessionId ? id : null;
}

/** True when both sessions are the same tester's, in order, and no other questionnaire already answers the conversation. */
export function isQuestionnaireConversation(current: QuestionnaireSessionRow | null, target: QuestionnaireSessionRow | null): boolean {
  if (!current || !target || !current.user_id || !current.test_invitation_id) return false;
  if (target.user_id !== current.user_id || target.test_invitation_id !== current.test_invitation_id
    || target.environment_id !== current.environment_id) return false;
  const gap = Date.parse(current.started_at ?? "") - Date.parse(target.started_at ?? "");
  if (!(gap > 0 && gap <= MAX_GAP_MS)) return false;
  if (target.questionnaire_responses == null) return true;
  const context = (target.questionnaire_responses as { session_context?: { filled_from_session_id?: unknown } }).session_context;
  return context?.filled_from_session_id === current.id;
}
