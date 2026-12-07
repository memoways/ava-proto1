/**
 * S4 lot 3 — measure only: can the « CONTINUITÉ PRIVÉE » block be read from the log's receipts instead of the second
 * copy kept in `conversation_memory.deliveryByCharacter`? (plan: docs/plan_etat_appel.md, lot 3).
 *
 *   npm run eval:measure:delivery-copy -- --env sandbox-ulrich [--limit 60] [--session 176f605c]
 *
 * For each recorded session and character, at every turn index k where the character has a receipt, the block built
 * today (`formatPrivateDeliveryContext` on the stored copy, receipts of turn ≤ k) is compared with the block built
 * from the log's receipts (same character, same normalisation, last 16 by turn, turn ≤ k). The stored copy is the
 * session's final one: a receipt is kept there once written, so a prefix by turn index is what the turn saw, except
 * receipts written after the turn (the comparison then over-counts in favour of the copy, never against it). Also the
 * bench's frozen scenarios (memory copy as frozen, against their log). Read-only: `sessions`. Production refused.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs, uuidRange } from "./session";
import { formatPrivateDeliveryContext, normalizeDeliveries, type ResponseDeliveryReceipt } from "@/services/responseDelivery";
import type { ConversationMessage, RuntimeCharacter } from "@/types";

const CHARACTERS: RuntimeCharacter[] = ["max", "emma"];

/** The log's receipts of one character, normalised and ordered like the copy (dedup by turn id, by turn index). */
function journalReceipts(logMessages: ConversationMessage[], character: RuntimeCharacter): ResponseDeliveryReceipt[] {
  const raw = logMessages.flatMap((m) => (m.role !== "user" && m.delivery && m.delivery.character === character ? [m.delivery] : []));
  const byId = new Map<string, ResponseDeliveryReceipt>();
  // normalizeDeliveries keeps the 16 last entries only: normalise all of them through chunks of 16.
  for (let i = 0; i < raw.length; i += 16) {
    for (const receipt of normalizeDeliveries({ [character]: raw.slice(i, i + 16) })[character] ?? []) byId.set(receipt.turnId, receipt);
  }
  return [...byId.values()].sort((a, b) => a.turnIndex - b.turnIndex).slice(-16);
}

interface Gap { where: string; turn: number; kind: string }

function compare(where: string, logMessages: ConversationMessage[], memory: unknown, gaps: Gap[]): { compared: number; same: number } {
  const copy = normalizeDeliveries((memory as { deliveryByCharacter?: unknown } | null)?.deliveryByCharacter);
  let compared = 0; let same = 0;
  for (const character of CHARACTERS) {
    const fromCopy = copy[character] ?? [];
    const fromLog = journalReceipts(logMessages, character);
    const turns = [...new Set([...fromCopy, ...fromLog].map((r) => r.turnIndex))].sort((a, b) => a - b);
    for (const k of turns) {
      const a = formatPrivateDeliveryContext(fromCopy.filter((r) => r.turnIndex <= k));
      const b = formatPrivateDeliveryContext(fromLog.filter((r) => r.turnIndex <= k));
      compared += 1;
      if (a === b) { same += 1; continue; }
      const inCopy = new Set(fromCopy.filter((r) => r.turnIndex <= k).map((r) => r.turnId));
      const inLog = new Set(fromLog.filter((r) => r.turnIndex <= k).map((r) => r.turnId));
      const onlyCopy = [...inCopy].filter((id) => !inLog.has(id)).length;
      const onlyLog = [...inLog].filter((id) => !inCopy.has(id)).length;
      const kind = onlyCopy || onlyLog ? `${character} : ${onlyCopy} reçu(s) seulement dans la copie, ${onlyLog} seulement au journal`
        : `${character} : mêmes reçus, contenu différent`;
      gaps.push({ where, turn: k, kind });
    }
  }
  return { compared, same };
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const env = args.get("env") ?? "sandbox-ulrich";
  const limit = Number(args.get("limit") ?? 60);
  const gaps: Gap[] = [];
  let compared = 0; let same = 0;

  const bench = JSON.parse(readFileSync(path.resolve("scripts/eval-judge/benchScenarios.json"), "utf8")) as {
    scenarios: { id: string; history?: ConversationMessage[]; conversationHistory?: ConversationMessage[]; memory?: unknown; conversationMemory?: unknown }[];
  };
  for (const scenario of bench.scenarios ?? []) {
    const history = scenario.history ?? scenario.conversationHistory ?? [];
    const r = compare(`banc ${scenario.id}`, history, scenario.memory ?? scenario.conversationMemory ?? null, gaps);
    compared += r.compared; same += r.same;
  }
  log(`Banc : ${bench.scenarios?.length ?? 0} scénarios, blocs comparés ${compared}, identiques ${same}`);
  const benchCompared = compared; const benchSame = same;

  const { supabase, environment } = await openEvalSession(env);
  const sessionArg = args.get("session");
  let query = supabase.from("sessions").select("id, started_at, conversation_log, conversation_memory").eq("environment_id", environment);
  if (sessionArg) {
    const range = sessionArg.length >= 36 ? [sessionArg, sessionArg] as const : uuidRange(sessionArg);
    if (!range) fail(`Identifiant illisible : ${sessionArg}`);
    query = query.gte("id", range[0]).lte("id", range[1]);
  }
  const { data, error } = await query.order("started_at", { ascending: false }).limit(sessionArg ? 2 : limit);
  if (error) fail(`Lecture refusée : ${error.message}`);
  let withReceipts = 0;
  for (const row of data ?? []) {
    const logMessages = (Array.isArray(row.conversation_log) ? row.conversation_log : []) as ConversationMessage[];
    const r = compare(`session ${String(row.id).slice(0, 8)}`, logMessages, row.conversation_memory, gaps);
    if (r.compared) withReceipts += 1;
    compared += r.compared; same += r.same;
  }
  log(`Sessions ${env} : ${data?.length ?? 0} lues, ${withReceipts} avec des reçus, blocs comparés ${compared - benchCompared}, identiques ${same - benchSame}`);
  log(`Blocs « CONTINUITÉ PRIVÉE » comparés : ${compared}, identiques : ${same}, différents : ${compared - same}`);
  const byKind = new Map<string, number>();
  for (const gap of gaps) byKind.set(`${gap.where.split(" ")[0]} · ${gap.kind.replace(/\d+/g, "n")}`, (byKind.get(`${gap.where.split(" ")[0]} · ${gap.kind.replace(/\d+/g, "n")}`) ?? 0) + 1);
  for (const [kind, n] of byKind) log(`  ${n} × ${kind}`);
  for (const gap of gaps.slice(0, 40)) log(`  - ${gap.where} · tour ≤ ${gap.turn} · ${gap.kind}`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
