/**
 * What a long call really keeps when its session summary is late (`npm run eval:measure:summary-lag`).
 *
 *   npm run eval:measure:summary-lag -- [--min 21] [--since 2026-12-01] [--reserve 2026-12-29] [--out FILE.json]
 *
 * Read-only, four sandboxes, no model call, production refused. Every reply of every long call is rebuilt with the live
 * functions: the history sent (`selectOptimizedConversation`), the summary known at that turn, and the past exchanges
 * found in neither. Words are the ones the game keeps: a cut reply nobody confirmed hearing is out, as in the live turn.
 * It replays every call with today's history, whatever ran that day, and with the summary cadence in force until
 * 2 January 2027 (since then no summary is asked for while the history is whole: `docs/constat_resume_en_double_20270102.md`). Summaries are overwritten in the database, so their progress is replayed from the recorded refusals
 * (`summarize_session_failed`), then checked against the last turn the database kept. Prints counts only, never a word said.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import { sliceConversationForCharacter } from "@/services/characterConversation";
import { isCharacterKey } from "@/services/characterRegistry";
import { selectOptimizedConversation, selectUnsummarizedConversation } from "@/services/conversationMemory";
import { projectDeliveredConversation } from "@/services/responseDelivery";
import type { ConversationMessage, RuntimeCharacter } from "@/types";

const SANDBOXES = ["sandbox-ulrich", "sandbox-romed", "sandbox-benoit", "sandbox-julien"] as const;
/** The window in force until 28 December 2026: 1 200 characters, 8 messages. */
const FORMER_WINDOW = [1_200, 8] as const;

interface TurnCoverage {
  turn: number; character: RuntimeCharacter; historyMessages: number; historyChars: number;
  summaryTurn: number; late: boolean; attempt: "none" | "accepted" | "refused" | "empty";
  /** Past messages in neither the history sent nor the summary. */
  lost: number; lostFormerWindow: number;
}

/** Replays one call, turn by turn. `refusedAt`: times of the recorded refusals. */
function coverCall(conversation: ConversationMessage[], refusedAt: number[], every: number): TurnCoverage[] {
  const summarized = new Map<RuntimeCharacter, number>();
  /** Messages each summary has really been given. */
  const inSummary = new Map<RuntimeCharacter, Set<ConversationMessage>>();
  const turns: TurnCoverage[] = [];
  // One object per message for the whole call, so that a message is recognised from one turn to the next.
  const heardMessages = new Map(conversation.map((item) => [item, projectDeliveredConversation([item])] as const));
  const asHeard = (messages: ConversationMessage[]) => messages.flatMap((item) => heardMessages.get(item) ?? []);
  let userTurn = 0;
  for (let index = 0; index < conversation.length; index += 1) {
    const message = conversation[index];
    if (message.role !== "user") continue;
    userTurn += 1;
    const reply = conversation[index + 1];
    if (!reply || !isCharacterKey(reply.role)) continue;
    const character = reply.role;
    const history = asHeard(sliceConversationForCharacter(conversation.slice(0, index), character));
    const known = inSummary.get(character) ?? new Set<ConversationMessage>();
    const missing = (window: ConversationMessage[]) => {
      const sent = new Set(window);
      return history.filter((past) => !sent.has(past) && !known.has(past)).length;
    };
    const summaryTurn = summarized.get(character) ?? 0;
    const nextUser = conversation.slice(index + 1).find((item) => item.role === "user");
    const until = nextUser?.timestamp ?? Infinity;
    let attempt: TurnCoverage["attempt"] = "none";
    const refused = refusedAt.some((at) => at >= message.timestamp && at < until);
    // A cut or unheard reply asks for no summary. A recorded refusal is a fact, whatever the replayed cadence says.
    const heard = asHeard([reply]).length > 0 && (!reply.delivery || reply.delivery.status === "completed");
    if (refused || (heard && userTurn - summaryTurn >= every)) {
      const pending = selectUnsummarizedConversation([...history, message, ...asHeard([reply])], summaryTurn);
      attempt = refused ? "refused" : pending.length ? "accepted" : "empty";
      if (attempt === "accepted") {
        summarized.set(character, userTurn);
        inSummary.set(character, new Set([...known, ...pending]));
      }
    }
    turns.push({
      turn: userTurn, character, historyMessages: history.length,
      historyChars: history.reduce((sum, past) => sum + past.content.length, 0),
      summaryTurn, late: userTurn - summaryTurn > every && history.length > every * 2, attempt,
      lost: missing(selectOptimizedConversation(history)),
      lostFormerWindow: missing(selectOptimizedConversation(history, ...FORMER_WINDOW)),
    });
  }
  return turns;
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const min = Number(args.get("min") ?? 21);
  const since = args.get("since") ?? "2026-12-01";
  const reserve = args.get("reserve") ?? "2026-12-29";
  const calls: Array<{ id: string; env: string; day: string; reserved: boolean; turns: TurnCoverage[]; check: string[] }> = [];
  for (const env of SANDBOXES) {
    const { supabase, close } = await openEvalSession(env);
    const { getGameplaySettings } = await import("@/services/settingsService");
    const { RAG_SUMMARY_EVERY_N_TURNS: every = 4, MAX_PROMPT_VARIANT: variant } = getGameplaySettings();
    if (variant !== "optimized_v3") fail(`${env} joue la variante ${variant} : elle n'envoie pas tout l'appel.`);
    for (let from = 0; ; from += 100) {
      const { data, error } = await supabase.from("sessions").select("id, started_at, conversation_log")
        .eq("environment_id", env).gte("started_at", since).order("started_at").range(from, from + 99);
      if (error) fail(`${env} : ${error.message}`);
      for (const row of data ?? []) {
        const conversation = (Array.isArray(row.conversation_log) ? row.conversation_log : []) as unknown as ConversationMessage[];
        if (conversation.filter((item) => item.role === "user").length < min) continue;
        const [{ data: errors, error: errorsFailed }, { data: summaries, error: summariesFailed }] = await Promise.all([
          supabase.from("voice_error_events" as never).select("created_at").eq("session_id", row.id)
            .eq("error_type", "summarize_session_failed").like("error_message", "429%"),
          supabase.from("session_summaries").select("character_key, last_turn").eq("session_id", row.id),
        ]);
        if (errorsFailed || summariesFailed) fail(`${row.id.slice(0, 8)} : ${(errorsFailed ?? summariesFailed)!.message}`);
        const refusedAt = ((errors ?? []) as Array<{ created_at: string }>).map((item) => Date.parse(item.created_at));
        const turns = coverCall(conversation, refusedAt, every);
        // The last accepted attempt must be the turn the database kept.
        const check = (summaries ?? []).map((item) => {
          const replayed = turns.filter((turn) => turn.character === item.character_key && turn.attempt === "accepted").at(-1)?.turn ?? 0;
          return `${item.character_key} ${item.last_turn}${replayed === item.last_turn ? "" : `≠${replayed}`}`;
        });
        calls.push({ id: row.id.slice(0, 8), env, day: row.started_at.slice(0, 10), reserved: row.started_at >= reserve, turns, check });
      }
      if (!data || data.length < 100) break;
    }
    await close();
  }
  calls.sort((a, b) => a.day.localeCompare(b.day));
  const count = (turns: TurnCoverage[], test: (turn: TurnCoverage) => boolean) => turns.filter(test).length;
  process.stdout.write("| Appel | Jour | Réservé | Répliques | Car. max | Refus | Demandes vides | En retard | Perte, fenêtre d'avant | Perte, aujourd'hui | Résumé en base |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|\n");
  for (const { id, day, reserved, turns, check } of calls) {
    process.stdout.write(`| \`${id}\` | ${day} | ${reserved ? "oui" : ""} | ${turns.length} | ${Math.max(...turns.map((turn) => turn.historyChars))} | ${count(turns, (t) => t.attempt === "refused")} | ${count(turns, (t) => t.attempt === "empty")} | ${count(turns, (t) => t.late)} | ${count(turns, (t) => t.lostFormerWindow > 0)} | ${count(turns, (t) => t.lost > 0)} | ${check.join(", ") || "aucun"} |\n`);
  }
  for (const reserved of [false, true]) {
    const turns = calls.filter((call) => call.reserved === reserved).flatMap((call) => call.turns);
    log(`${reserved ? "Réservés" : "Étude"} : ${calls.filter((call) => call.reserved === reserved).length} appels, ${turns.length} répliques, ${count(turns, (t) => t.attempt === "refused")} refusées, ${count(turns, (t) => t.attempt === "empty")} vides, ${count(turns, (t) => t.late)} en retard, perte ${count(turns, (t) => t.lostFormerWindow > 0)} avant → ${count(turns, (t) => t.lost > 0)} aujourd'hui.`);
  }
  const out = args.get("out");
  if (out) { mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); writeFileSync(out, `${JSON.stringify(calls, null, 2)}\n`, "utf8"); }
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
