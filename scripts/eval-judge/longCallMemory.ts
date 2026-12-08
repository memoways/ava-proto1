/**
 * S5 lot 1 — memory of long calls, measure first (`npm run eval:measure:long-calls`).
 *
 *   npm run eval:measure:long-calls -- --list [--min 25]                 longest calls per sandbox and character
 *   npm run eval:measure:long-calls -- --env sandbox-ulrich --session ID --facts FILE.json
 *
 * Read-only. `--list` reads `sessions` in the four sandboxes and counts, per
 * character, the exchanges the player really heard (a player line followed by a
 * delivered reply). With `--session`, every reply of the call is rebuilt as the
 * character received it (`buildReplayTurns`, the S1 replay): the message window
 * the prompt keeps (legacy: last 10 messages; optimized_v3: at most 8 messages
 * and 1 200 characters), the structured memory rebuilt from the Game Master
 * deltas, the session summary when it can be known (only the last summary is
 * kept in `session_summaries`), and the GM guidance. Since S5 lot 2 the memory is
 * measured as the prompt sends it (established facts block first) and the summary
 * as sent (`inSentSummary`, 800 characters). Each fact of FILE.json
 * (`[{ "id", "label", "turn", "character", "patterns": ["regex", …] }]`) is then
 * looked up, turn by turn, in each channel. A fact found nowhere is « absent »
 * from what the character received; a distortion is never decided by the
 * script, only by reading the replies (report lists them for that).
 *
 * No model call, no write. Production refused.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs, uuidRange } from "./session";
import { buildReplayTurns, type RecordedCall, type RecordedSummary } from "@/services/callReplay";
import { selectRecentConversation, selectOptimizedConversation } from "@/services/conversationMemory";
import { projectDeliveredConversation } from "@/services/responseDelivery";
import { formatConversationMemoryForPrompt } from "@/services/conversationMemoryV1";
import { formatSessionSummaryForPrompt } from "@/agents/maxOptimizedPromptCompiler";
import type { ConversationMessage } from "@/types";

const SANDBOXES = ["sandbox-ulrich", "sandbox-romed", "sandbox-benoit", "sandbox-julien"] as const;

interface Fact { id: string; label: string; turn: number; character: "max" | "emma"; patterns: string[] }

type LogMessage = ConversationMessage & { delivery?: { status?: string | null; turnIndex?: number } };

/** Heard exchanges per character: a player line followed by a reply the player heard. */
function heardExchanges(log: LogMessage[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (let index = 1; index < log.length; index += 1) {
    const message = log[index];
    if (message.role !== "max" && message.role !== "emma") continue;
    if (log[index - 1]?.role !== "user") continue;
    const heard = projectDeliveredConversation([message]).at(0)?.content ?? "";
    if (!heard.trim()) continue;
    counts[message.role] = (counts[message.role] ?? 0) + 1;
  }
  return counts;
}

async function list(min: number): Promise<void> {
  const rows: Array<{ env: string; id: string; startedAt: string; max: number; emma: number; total: number; summaries: string; gmMemory: boolean }> = [];
  for (const env of SANDBOXES) {
    const evalSession = await openEvalSession(env).catch(() => null);
    if (!evalSession) { log(`✖ ${env} illisible`); continue; }
    const { supabase } = evalSession;
    // Page through the sandbox, newest first; only the columns needed.
    for (let from = 0; ; from += 200) {
      const { data, error } = await supabase.from("sessions")
        .select("id, environment_id, started_at, conversation_log, gm_post_turn_log")
        .eq("environment_id", env).order("started_at", { ascending: false }).range(from, from + 199);
      if (error) { log(`✖ ${env} : ${error.message}`); break; }
      for (const row of data ?? []) {
        const logRows = Array.isArray(row.conversation_log) ? row.conversation_log as LogMessage[] : [];
        const counts = heardExchanges(logRows);
        const total = (counts.max ?? 0) + (counts.emma ?? 0);
        if (total < Math.min(min, 10)) continue;
        const gmLog = Array.isArray(row.gm_post_turn_log) ? row.gm_post_turn_log as Array<{ memory_delta?: unknown }> : [];
        rows.push({ env, id: row.id, startedAt: row.started_at, max: counts.max ?? 0, emma: counts.emma ?? 0, total, summaries: "", gmMemory: gmLog.some((entry) => entry && entry.memory_delta) });
      }
      if (!data || data.length < 200) break;
    }
    const mine = rows.filter((row) => row.env === env);
    for (let index = 0; index < mine.length; index += 50) {
      const { data: summaries } = await supabase.from("session_summaries").select("session_id, character_key, last_turn")
        .in("session_id", mine.slice(index, index + 50).map((row) => row.id));
      for (const summary of summaries ?? []) {
        const row = mine.find((item) => item.id === summary.session_id);
        if (row) row.summaries = [row.summaries, `${summary.character_key} ${summary.last_turn}`].filter(Boolean).join(", ");
      }
    }
    await evalSession.close();
  }
  rows.sort((a, b) => b.total - a.total);
  process.stdout.write("| Environnement | Session | Début (UTC) | Échanges entendus | Max | Emma | Résumé gardé (dernier tour) | Mémoire GM écrite |\n|---|---|---|---:|---:|---:|---|---|\n");
  for (const row of rows.slice(0, 40)) {
    process.stdout.write(`| ${row.env} | \`${row.id.slice(0, 8)}\` | ${row.startedAt.slice(0, 16).replace("T", " ")} | ${row.total} | ${row.max} | ${row.emma} | ${row.summaries || "aucun"} | ${row.gmMemory ? "oui" : "non"} |\n`);
  }
  const atLeast = (key: "max" | "emma") => rows.filter((row) => row[key] >= min).length;
  log(`Sans résumé : ${rows.filter((row) => !row.summaries).length}/${rows.length} ; sans mémoire GM : ${rows.filter((row) => !row.gmMemory).length}/${rows.length}.`);
  log(`\nAppels ≥ ${min} échanges entendus avec un seul personnage : Max ${atLeast("max")}, Emma ${atLeast("emma")} (sur ${rows.length} appels ≥ ${Math.min(min, 10)}).`);
}

function matches(text: string | null | undefined, fact: Fact): boolean {
  if (!text) return false;
  return fact.patterns.some((pattern) => new RegExp(pattern, "iu").test(text));
}

function windowFor(history: ConversationMessage[], variant: string, memoryLastTurn: number, character: string): ConversationMessage[] {
  if (variant !== "optimized_v3") return selectRecentConversation(history);
  const userTurns = history.filter((message) => message.role === "user").length;
  return selectOptimizedConversation(history, character === "max" && memoryLastTurn < userTurns ? memoryLastTurn : 0);
}

async function measure(env: string, sessionArg: string, factsFile: string | undefined, outFile: string | undefined): Promise<void> {
  const facts: Fact[] = factsFile ? JSON.parse(readFileSync(factsFile, "utf8")) : [];
  const evalSession = await openEvalSession(env);
  const { supabase } = evalSession;
  const range = sessionArg.length >= 36 ? [sessionArg, sessionArg] as const : uuidRange(sessionArg);
  if (!range) fail(`Identifiant illisible : ${sessionArg}`);
  const { data: rows, error } = await supabase.from("sessions")
    .select("id, environment_id, started_at, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode")
    .gte("id", range[0]).lte("id", range[1]).limit(2);
  if (error || !rows?.length) fail(`Session illisible : ${error?.message ?? "aucune"}`);
  if (rows.length > 1) fail(`Préfixe ambigu : ${rows.map((row) => row.id).join(", ")}`);
  const call = rows[0] as unknown as RecordedCall;
  const { data: summaries } = await supabase.from("session_summaries")
    .select("character_key, summary, last_turn, updated_at").eq("session_id", call.id);
  const { getGameplaySettings } = await import("@/services/settingsService");
  const gameplay = getGameplaySettings();
  const variant = String(gameplay.MAX_PROMPT_VARIANT ?? "legacy");
  const summaryEvery = gameplay.RAG_SUMMARY_EVERY_N_TURNS ?? 4;
  const turns = buildReplayTurns(call, { summaries: (summaries ?? []) as RecordedSummary[], summaryEvery });
  // Summary failures are logged as voice errors (`summarize_session_failed`), never silent.
  const { data: errors, error: errorsError } = await supabase.from("voice_error_events" as never)
    .select("error_type, error_message, created_at").eq("session_id", call.id).eq("error_type", "summarize_session_failed");
  const summaryFailures = errorsError ? null : ((errors ?? []) as Array<{ error_message: string; created_at: string }>);
  await evalSession.close();

  // What the call recorded of the prompt it sent (variant, system size, sections), per reply.
  const digests = new Map<string, { variant?: string; systemChars?: number; limitChars?: number; sections?: Array<{ key: string; chars: number; included: boolean; truncated?: boolean }> }>();
  let userTurns = 0;
  for (const message of (Array.isArray(call.conversation_log) ? call.conversation_log as Array<LogMessage & { pipeline?: { prompt?: unknown } }> : [])) {
    if (message.role === "user") { userTurns += 1; continue; }
    const prompt = message.pipeline?.prompt as typeof digests extends Map<string, infer V> ? V : never;
    if (prompt) digests.set(`${message.delivery?.turnIndex ?? userTurns}:${message.role}`, prompt);
  }
  const sectionOf = (digest: ReturnType<typeof digests.get>, key: string) => digest?.sections?.find((section) => section.key === key) ?? null;

  const out = {
    session: call.id, env, startedAt: call.started_at, variantNow: variant, summaryEvery,
    transcript: (Array.isArray(call.conversation_log) ? call.conversation_log as LogMessage[] : [])
      .map((message) => ({ role: message.role, text: message.role === "user" ? message.content : projectDeliveredConversation([message]).at(0)?.content ?? "" }))
      .filter((message) => message.text.trim()),
    summaryFailures: summaryFailures === null ? "illisible" : summaryFailures.map((item) => ({ at: item.created_at, message: item.error_message })),
    finalSummaries: (summaries ?? []).map((item) => ({ character: item.character_key, lastTurn: item.last_turn, updatedAt: item.updated_at, chars: item.summary.length, summary: item.summary })),
    turns: turns.map((turn) => {
      const memoryText = JSON.stringify(turn.memory ?? {});
      // As the optimized_v3 prompt receives it (S5 lot 2): established facts block, then the
      // rest cut at 1 200 characters; the summary known at this turn, capped as sent.
      const memoryPrompt = formatConversationMemoryForPrompt(turn.memory, turn.character === "max" ? "Max" : "Emma");
      const summarySent = formatSessionSummaryForPrompt(turn.summary?.summary);
      const memoryLastTurn = (turn.memory as { lastTurn?: number } | null)?.lastTurn ?? 0;
      const windows = {
        legacy: windowFor(turn.history, "legacy", memoryLastTurn, turn.character),
        optimized_v3: windowFor(turn.history, "optimized_v3", memoryLastTurn, turn.character),
      };
      const summaryNote = turn.notes.find((note) => note.key === "summary");
      const digest = digests.get(`${turn.turn}:${turn.character}`);
      return {
        turn: turn.turn, character: turn.character, question: turn.userMessage, reply: turn.original.heard || turn.original.generated,
        recordedPrompt: digest ? {
          variant: digest.variant ?? null, systemChars: digest.systemChars ?? null,
          memory: sectionOf(digest, "conversation_memory"), summary: sectionOf(digest, "session_summary"),
          sectionKeys: (digest.sections ?? []).filter((section) => section.included).map((section) => section.key),
        } : null,
        historyMessages: turn.history.length,
        windowLegacy: { messages: windows.legacy.length, chars: windows.legacy.reduce((sum, m) => sum + m.content.length, 0) },
        windowOptimized: { messages: windows.optimized_v3.length, chars: windows.optimized_v3.reduce((sum, m) => sum + m.content.length, 0) },
        summary: { status: summaryNote?.status ?? null, detail: summaryNote?.detail ?? null, chars: turn.summary?.summary.length ?? 0, sentChars: summarySent.length },
        memoryChars: memoryText.length,
        memoryPromptChars: memoryPrompt.length,
        memoryPrompt,
        memory: turn.memory,
        gmGuidance: turn.injected.text,
        facts: facts.filter((fact) => fact.character === turn.character && fact.turn < turn.turn).map((fact) => ({
          id: fact.id,
          inWindowLegacy: windows.legacy.some((m) => matches(m.content, fact)),
          inWindowOptimized: windows.optimized_v3.some((m) => matches(m.content, fact)),
          inMemory: matches(memoryText, fact),
          inMemoryPrompt: matches(memoryPrompt, fact),
          inGuidance: matches(turn.injected.text, fact),
          inSentSummary: matches(summarySent, fact),
          inFinalSummary: (summaries ?? []).some((item) => item.character_key === turn.character && item.last_turn < turn.turn && matches(item.summary, fact)),
          inReply: matches(turn.original.heard || turn.original.generated, fact),
          inQuestion: matches(turn.userMessage, fact),
        })),
      };
    }),
  };
  const target = path.resolve(process.cwd(), outFile ?? `output/eval-judge/long-call-${call.id.slice(0, 8)}.json`);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`, "utf8");
  log(`✓ ${turns.length} réplique(s) relevée(s) · variante actuelle ${variant} · résumé tous les ${summaryEvery} tours · ${path.relative(process.cwd(), target)}`);
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("list")) return list(Number(args.get("min") ?? 25));
  const session = args.get("session");
  if (!session) fail("--list ou --session ID requis.");
  return measure(args.get("env") ?? "sandbox-ulrich", session, args.get("facts"), args.get("out"));
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
