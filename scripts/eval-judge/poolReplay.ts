/**
 * Memories lot 5 — runs the real `query-rag` search twice for each player
 * question of sandbox sessions, with two candidate pools, and compares the
 * souvenirs returned, the server duration and the estimated rerank volume.
 *
 *   npm run eval:replay:pool -- --env sandbox-benoit --sessions 8ce352f4,78c8cee7 --pool 11,30 --out docs/eval/x [--dry-run]
 *
 * Read-only: `sessions` and `query-rag`; nothing is written and no setting is
 * changed. `--dry-run` only lists the questions. Writes `<out>.json` and
 * `<out>.md`. The search paid per call goes through the embedding and rerank
 * provider: announce the cost before running.
 *
 * Approximation: the extra results a live follow-up of an account asks for
 * (souvenirs already received) are not replayed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import type { PoolRun } from "@/services/ragPoolComparison";
import type { ServerObservation } from "@/services/voiceTurnTelemetryV2";
import type { ConversationMessage } from "@/types";

const MIN_QUESTION_CHARS = 8;
const PAUSE_MS = 700;

function uuidRange(prefix: string): [string, string] {
  const hex = prefix.toLowerCase().replace(/[^0-9a-f]/g, "");
  if (!hex || hex.length > 32) fail(`Identifiant de session illisible : ${prefix}`);
  const pad = (fill: string) => {
    const full = hex.padEnd(32, fill);
    return `${full.slice(0, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}-${full.slice(16, 20)}-${full.slice(20)}`;
  };
  return [pad("0"), pad("f")];
}

function rerankDuration(observation: ServerObservation | undefined): number | null {
  const span = observation?.spans.find((item) => item.name === "rerank");
  return span ? span.end_ms - span.start_ms : null;
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const sessions = (args.get("sessions") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const pools = (args.get("pool") ?? "11,30").split(",").map(Number);
  const out = args.get("out");
  if (!sessions.length || !out) fail("--sessions <ids ou préfixes> et --out <chemin sans extension> sont requis.");
  if (pools.length !== 2 || pools.some((pool) => !Number.isInteger(pool) || pool < 1 || pool > 60)) fail("--pool : deux entiers entre 1 et 60.");
  const evalSession = await openEvalSession(args.get("env") ?? "sandbox-ulrich");

  const [
    { resolveEvalCharacterContext },
    { queryRAGDetailed },
    { getGameplaySettings },
    { characterRagTopKForVariant },
    { selectRecentConversation },
    { projectDeliveredConversation },
    comparison,
  ] = await Promise.all([
    import("@/services/evalJudgePipeline"),
    import("@/services/ragService"),
    import("@/services/settingsService"),
    import("@/services/characterRagTopK"),
    import("@/services/conversationMemory"),
    import("@/services/responseDelivery"),
    import("@/services/ragPoolComparison"),
  ]);
  const gameplay = getGameplaySettings();
  const topK = characterRagTopKForVariant("optimized_v3", gameplay.RAG_TOP_K);

  const questions: Array<{ session: string; turn: number; character: "Max" | "Emma"; question: string; recent: string }> = [];
  for (const prefix of sessions) {
    const range = uuidRange(prefix);
    const { data: rows, error } = await evalSession.supabase.from("sessions")
      .select("id, environment_id, conversation_log").gte("id", range[0]).lte("id", range[1]).limit(2);
    if (error) fail(`Lecture de la session refusée : ${error.message}`);
    if (rows?.length !== 1) fail(`Session ${prefix} introuvable ou préfixe ambigu dans ${evalSession.environment}.`);
    const row = rows[0];
    if (row.environment_id && row.environment_id !== evalSession.environment) fail(`La session ${prefix} appartient à ${row.environment_id}.`);
    const history = projectDeliveredConversation((Array.isArray(row.conversation_log) ? row.conversation_log : []) as unknown as ConversationMessage[]);
    let turn = 0;
    history.forEach((message, index) => {
      if (message.role !== "user") return;
      turn += 1;
      if (message.content.trim().length < MIN_QUESTION_CHARS) return;
      const answer = history.slice(index + 1).find((next) => next.role !== "user");
      const key = message.spokenWith ?? (answer?.role === "emma" ? "emma" : "max");
      questions.push({
        session: row.id.slice(0, 8),
        turn,
        character: key === "emma" ? "Emma" : "Max",
        question: message.content,
        recent: selectRecentConversation(history.slice(0, index)).slice(-2).map((item) => item.content).join(" "),
      });
    });
  }

  log(`${questions.length} questions · ${questions.length * 2} recherches · pool ${pools.join(" / ")} · ${topK} souvenirs · seuil ${gameplay.RAG_MATCH_THRESHOLD} · ${gameplay.RAG_RERANK_MODEL}`);
  if (args.has("dry-run")) {
    for (const item of questions) log(`${item.session} t${item.turn} ${item.character} : ${item.question.slice(0, 90)}`);
    await evalSession.close();
    return;
  }

  const contexts = new Map<string, Awaited<ReturnType<typeof resolveEvalCharacterContext>>>();
  const results: unknown[] = [];
  const runs: Array<[PoolRun, PoolRun]> = [];
  const tokens = [0, 0];
  const report: string[] = [];

  for (const [position, item] of questions.entries()) {
    if (!contexts.has(item.character)) contexts.set(item.character, await resolveEvalCharacterContext(item.character));
    const { characterContext } = contexts.get(item.character)!;
    const pair: PoolRun[] = [];
    // Alternate which pool goes first, so a warm cache does not favour one.
    for (const side of position % 2 ? [1, 0] : [0, 1]) {
      const detailed = await queryRAGDetailed(item.question, item.recent, topK, gameplay.RAG_MATCH_THRESHOLD, {
        characterId: characterContext.characterId,
        characterContext,
        rerank: gameplay.RAG_RERANK_ENABLED,
        retrieveK: Math.max(pools[side], topK),
        rerankModel: gameplay.RAG_RERANK_MODEL,
        rerankTruncation: gameplay.RAG_RERANK_TRUNCATION,
        includeRetrievalMatches: true,
      });
      if (detailed.error || detailed.rerankError) fail(`Recherche en échec (${item.session} t${item.turn}) : ${detailed.error ?? detailed.rerankError}`);
      pair[side] = {
        matches: detailed.matches,
        pool: detailed.retrievalMatches,
        serverMs: detailed.serverLatencyMs ?? null,
        rerankMs: rerankDuration(detailed.serverObservation),
        rerankUsed: detailed.rerankUsed === true,
      };
      tokens[side] += comparison.estimateRerankTokens(detailed.searchInput.length, detailed.retrievalMatches);
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
    const [base, wide] = pair as [PoolRun, PoolRun];
    runs.push([base, wide]);
    const diff = comparison.diffPools(base, wide);
    results.push({
      ...item,
      diff,
      sent: pair.map((run) => run.matches.map((match) => ({ ...comparison.souvenirLabel(match.content), score: Math.round(match.similarity * 100) / 100, vectorRank: match.retrieval_rank ?? null }))),
      serverMs: pair.map((run) => run.serverMs),
      rerankMs: pair.map((run) => run.rerankMs),
    });
    const line = (list: typeof diff.added) => list.map((entry) => `${entry.ref} « ${entry.title} » (${entry.score}, ${entry.vectorRank ?? "?"}e au vecteur)`).join(" ; ") || "rien";
    report.push(`### ${item.session} · tour ${item.turn} · ${item.character}`, "", `> ${item.question.replace(/\s+/g, " ").slice(0, 220)}`, "",
      diff.added.length ? `- Entrent avec ${pools[1]} : ${line(diff.added)}\n- Sortent : ${line(diff.dropped)}${diff.firstChanged ? "\n- Le premier souvenir change." : ""}` : "- Mêmes souvenirs.", "");
    log(`${position + 1}/${questions.length} ${item.session} t${item.turn} : +${diff.added.length}${diff.firstChanged ? " (premier changé)" : ""}`);
  }

  const diffs = runs.map(([base, wide]) => comparison.diffPools(base, wide));
  const summary = [
    `| Pool | Serveur médiane / p90 (ms) | Reclassement médiane / p90 (ms) | Jetons de reclassement estimés |`,
    `|---|---|---|---|`,
    ...pools.map((pool, side) => {
      const server = runs.map((pair) => pair[side].serverMs);
      const rerank = runs.map((pair) => pair[side].rerankMs);
      return `| ${pool} | ${comparison.percentile(server, 0.5)} / ${comparison.percentile(server, 0.9)} | ${comparison.percentile(rerank, 0.5)} / ${comparison.percentile(rerank, 0.9)} | ${tokens[side]} |`;
    }),
    "",
    `Questions : ${runs.length}. Souvenirs différents : ${diffs.filter((diff) => diff.added.length).length}. Premier souvenir différent : ${diffs.filter((diff) => diff.firstChanged).length}. Souvenirs entrés : ${diffs.reduce((total, diff) => total + diff.added.length, 0)} sur ${runs.length * topK} places.`,
  ];
  const target = path.resolve(process.cwd(), out);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(`${target}.json`, `${JSON.stringify({ environment: evalSession.environment, pools, topK, capturedAt: new Date().toISOString(), tokens, questions: results }, null, 2)}\n`, "utf8");
  writeFileSync(`${target}.md`, `# Vivier de recherche ${pools.join(" contre ")} — ${evalSession.environment}\n\n${summary.join("\n")}\n\n${report.join("\n")}`, "utf8");
  log(`\n${summary.join("\n")}\n✓ ${out}.md`);
  await evalSession.close();
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
