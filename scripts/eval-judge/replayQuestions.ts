/**
 * Player questions of sandbox sessions, shared by the two search replays
 * (`eval:replay:pool`, `eval:replay:query`). Read-only on `sessions`.
 */
import { fail, type openEvalSession } from "./session";
import type { ConversationMessage } from "@/types";

export interface ReplayQuestion {
  session: string;
  turn: number;
  character: "Max" | "Emma";
  question: string;
  /** The last two messages heard before the question, as the live search reads them. */
  recent: Array<{ role: string; content: string }>;
  /** Raw history before the question, with its delivery receipts. */
  history: ConversationMessage[];
}

function uuidRange(prefix: string): [string, string] {
  const hex = prefix.toLowerCase().replace(/[^0-9a-f]/g, "");
  if (!hex || hex.length > 32) fail(`Identifiant de session illisible : ${prefix}`);
  const pad = (fill: string) => {
    const full = hex.padEnd(32, fill);
    return `${full.slice(0, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}-${full.slice(16, 20)}-${full.slice(20)}`;
  };
  return [pad("0"), pad("f")];
}

export async function loadReplayQuestions(
  evalSession: Awaited<ReturnType<typeof openEvalSession>>,
  sessions: string[],
  minChars: number,
): Promise<ReplayQuestion[]> {
  const [{ selectRecentConversation }, { projectDeliveredConversation }] = await Promise.all([
    import("@/services/conversationMemory"),
    import("@/services/responseDelivery"),
  ]);
  const questions: ReplayQuestion[] = [];
  for (const prefix of sessions) {
    const range = uuidRange(prefix);
    const { data: rows, error } = await evalSession.supabase.from("sessions")
      .select("id, environment_id, conversation_log").gte("id", range[0]).lte("id", range[1]).limit(2);
    if (error) fail(`Lecture de la session refusée : ${error.message}`);
    if (rows?.length !== 1) fail(`Session ${prefix} introuvable ou préfixe ambigu dans ${evalSession.environment}.`);
    const row = rows[0];
    if (row.environment_id && row.environment_id !== evalSession.environment) fail(`La session ${prefix} appartient à ${row.environment_id}.`);
    const raw = (Array.isArray(row.conversation_log) ? row.conversation_log : []) as unknown as ConversationMessage[];
    const history = projectDeliveredConversation(raw);
    const rawUsers = raw.flatMap((message, index) => message.role === "user" ? [index] : []);
    let turn = 0;
    history.forEach((message, index) => {
      if (message.role !== "user") return;
      turn += 1;
      if (message.content.trim().length < minChars) return;
      const answer = history.slice(index + 1).find((next) => next.role !== "user");
      const key = message.spokenWith ?? (answer?.role === "emma" ? "emma" : "max");
      const rawIndex = rawUsers[turn - 1];
      if (rawIndex === undefined || raw[rawIndex].content !== message.content) fail(`Historique non aligné (${prefix} tour ${turn}).`);
      questions.push({
        session: row.id.slice(0, 8),
        turn,
        character: key === "emma" ? "Emma" : "Max",
        question: message.content,
        recent: selectRecentConversation(history.slice(0, index)).slice(-2).map((item) => ({ role: item.role, content: item.content })),
        history: raw.slice(0, rawIndex),
      });
    });
  }
  return questions;
}
