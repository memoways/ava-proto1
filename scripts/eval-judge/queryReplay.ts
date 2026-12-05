/**
 * Memories lot 7 — runs the real `query-rag` search three times for each player
 * question of sandbox sessions, same pool and reranker, only the text searched
 * differs: as in live (question + last two messages), the question alone, or the
 * question + the player's previous sentence. A fourth result, « fusion »,
 * alternates « question » and « actuel » without any extra search.
 *
 *   npm run eval:replay:query -- --env sandbox-ulrich --sessions bc87b3f6 --pool 30 --out docs/eval/x [--dry-run]
 *
 * Read-only: `sessions` and `query-rag`; nothing is written and no setting is
 * changed. The searches are paid (embedding and rerank provider): announce the
 * cost before running. Follow-ups of an account leave out the souvenirs already
 * received, as in live. The three souvenirs written in the prompt also depend on
 * its budget: ranks within 3 and within the whole result are reported.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import { loadReplayQuestions, type ReplayQuestion } from "./replayQuestions";
import type { PoolMatch } from "@/services/ragPoolComparison";

/** Short sentences are the follow-ups this lot must not lose. */
const MIN_QUESTION_CHARS = 4;
const SHORT_QUESTION_CHARS = 45;
const PAUSE_MS = 700;
const SEARCH_TIMEOUT_MS = 20_000;
const WRITTEN = 3;
const COLUMNS = ["actuel", "question", "joueur", "fusion"] as const;

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const sessions = (args.get("sessions") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const retrieveK = Number(args.get("pool") ?? "30");
  const out = args.get("out");
  if (!sessions.length || !out) fail("--sessions <ids ou préfixes> et --out <chemin sans extension> sont requis.");
  if (!Number.isInteger(retrieveK) || retrieveK < 1 || retrieveK > 60) fail("--pool : un entier entre 1 et 60.");
  const expectedFile = JSON.parse(readFileSync(args.get("expected") ?? "docs/eval/requete_attendus_20261205.json", "utf8")) as { expected: Record<string, string[]> };
  const evalSession = await openEvalSession(args.get("env") ?? "sandbox-ulrich");

  const [
    { resolveEvalCharacterContext },
    { queryRAGDetailed },
    { getGameplaySettings },
    { characterRagTopKForVariant },
    { souvenirsToSetAside },
    { continuesAccount },
    { sliceConversationForCharacter },
    comparison,
    fusionSearch,
  ] = await Promise.all([
    import("@/services/evalJudgePipeline"),
    import("@/services/ragService"),
    import("@/services/settingsService"),
    import("@/services/characterRagTopK"),
    import("@/services/speechPace"),
    import("@/services/accountRequest"),
    import("@/services/characterConversation"),
    import("@/services/ragPoolComparison"),
    import("@/services/ragQueryFusion"),
  ]);
  const gameplay = getGameplaySettings();
  const topK = characterRagTopKForVariant("optimized_v3", gameplay.RAG_TOP_K);
  const questions = await loadReplayQuestions(evalSession, sessions, MIN_QUESTION_CHARS);
  const aside = (item: ReplayQuestion) => souvenirsToSetAside(sliceConversationForCharacter(item.history, item.character === "Emma" ? "emma" : "max"), item.question);
  const isFollowUp = (item: ReplayQuestion) => continuesAccount(item.question) || aside(item).size > 0;

  log(`${questions.length} questions · ${questions.length * comparison.QUERY_VARIANTS.length} recherches · pool ${retrieveK} · ${topK} souvenirs · seuil ${gameplay.RAG_MATCH_THRESHOLD} · ${gameplay.RAG_RERANK_MODEL}`);
  if (args.has("dry-run")) {
    for (const item of questions) log(`${item.session} t${item.turn} ${item.character}${isFollowUp(item) ? " [relance]" : ""}${expectedFile.expected[`${item.session}:${item.turn}`] ? " [attendu]" : ""} : ${item.question.slice(0, 90)}`);
    await evalSession.close();
    return;
  }

  const contexts = new Map<string, Awaited<ReturnType<typeof resolveEvalCharacterContext>>>();
  const results: Array<{
    session: string; turn: number; character: string; question: string; followUp: boolean; short: boolean;
    expected: string[] | null; matches: Record<string, PoolMatch[]>; serverMs: Record<string, number | null>;
  }> = [];
  const tokens: Record<string, number> = {};

  for (const [position, item] of questions.entries()) {
    if (!contexts.has(item.character)) contexts.set(item.character, await resolveEvalCharacterContext(item.character));
    const { characterContext } = contexts.get(item.character)!;
    const setAside = aside(item);
    const matches: Record<string, PoolMatch[]> = {};
    const serverMs: Record<string, number | null> = {};
    // Rotate the order, so a warm cache does not favour one variant.
    for (let step = 0; step < comparison.QUERY_VARIANTS.length; step += 1) {
      const variant = comparison.QUERY_VARIANTS[(position + step) % comparison.QUERY_VARIANTS.length];
      const search = () => queryRAGDetailed(item.question, comparison.queryContext(variant, item.recent), setAside.size ? Math.max(topK, Math.min(retrieveK, topK + setAside.size)) : topK, gameplay.RAG_MATCH_THRESHOLD, {
        characterId: characterContext.characterId,
        characterContext,
        rerank: gameplay.RAG_RERANK_ENABLED,
        retrieveK,
        rerankModel: gameplay.RAG_RERANK_MODEL,
        rerankTruncation: gameplay.RAG_RERANK_TRUNCATION,
        includeRetrievalMatches: true,
        timeoutMs: SEARCH_TIMEOUT_MS,
      });
      let detailed = await search();
      if (detailed.error) {
        log(`↻ ${item.session} t${item.turn} : ${detailed.error}`);
        detailed = await search();
      }
      if (detailed.error || detailed.rerankError) fail(`Recherche en échec (${item.session} t${item.turn}) : ${detailed.error ?? detailed.rerankError}`);
      matches[variant] = detailed.matches.filter((match) => !setAside.has(match.id)).slice(0, topK);
      serverMs[variant] = detailed.serverLatencyMs ?? null;
      tokens[variant] = (tokens[variant] ?? 0) + comparison.estimateRerankTokens(detailed.searchInput.length, detailed.retrievalMatches);
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
    matches.fusion = fusionSearch.interleaveMatches(matches.question, matches.actuel, topK);
    results.push({
      session: item.session, turn: item.turn, character: item.character, question: item.question,
      followUp: isFollowUp(item), short: item.question.trim().length < SHORT_QUESTION_CHARS,
      expected: expectedFile.expected[`${item.session}:${item.turn}`] ?? null, matches, serverMs,
    });
    log(`${position + 1}/${questions.length} ${item.session} t${item.turn}`);
  }

  const labelled = results.filter((result) => result.expected);
  const written = (list: PoolMatch[]) => list.slice(0, WRITTEN).map((match) => match.id);
  const changed = (subset: typeof results, column: string) =>
    subset.filter((result) => written(result.matches[column]).some((id) => !written(result.matches.actuel).includes(id))).length;
  const found = (column: string, within: number) =>
    labelled.filter((result) => (comparison.expectedRank(result.matches[column], result.expected!) ?? Infinity) <= within).length;
  const followUps = results.filter((result) => result.followUp);
  const short = results.filter((result) => result.short && !result.followUp);
  const summary = [
    `| Recherche | Attendu dans les ${WRITTEN} premiers | Attendu dans les ${topK} | Questions aux ${WRITTEN} premiers changés | Relances changées | Courtes (hors relances) changées | Serveur médiane / p90 (ms) | Jetons de reclassement estimés |`,
    "|---|---|---|---|---|---|---|---|",
    ...COLUMNS.map((column) => {
      const server = results.map((result) => result.serverMs[column] ?? null);
      return `| ${column} | ${found(column, WRITTEN)} / ${labelled.length} | ${found(column, topK)} / ${labelled.length} | ${changed(results, column)} / ${results.length} | ${changed(followUps, column)} / ${followUps.length} | ${changed(short, column)} / ${short.length} | ${column === "fusion" ? "—" : `${comparison.percentile(server, 0.5)} / ${comparison.percentile(server, 0.9)}`} | ${tokens[column] ?? "—"} |`;
    }),
  ];
  const line = (result: (typeof results)[number], column: string) => {
    const list = result.matches[column].slice(0, WRITTEN).map((match) => comparison.souvenirLabel(match.content).ref).join(", ") || "rien";
    const rank = result.expected ? ` · attendu ${comparison.expectedRank(result.matches[column], result.expected) ?? "absent"}` : "";
    return `- ${column} : ${list}${rank}`;
  };
  const report = results.map((result) => [
    `### ${result.session} · tour ${result.turn} · ${result.character}${result.followUp ? " · relance" : result.short ? " · courte" : ""}`, "",
    `> ${result.question.replace(/\s+/g, " ").slice(0, 220)}`, "",
    ...(result.expected ? [`Attendu : ${result.expected.join(", ")}`, ""] : []),
    ...COLUMNS.map((column) => line(result, column)), "",
  ].join("\n"));
  const target = path.resolve(process.cwd(), out);
  mkdirSync(path.dirname(target), { recursive: true });
  const stored = results.map((result) => ({
    ...result,
    matches: Object.fromEntries(Object.entries(result.matches).map(([column, list]) => [column, list.map((match) => ({ ...comparison.souvenirLabel(match.content), score: Math.round(match.similarity * 100) / 100, vectorRank: match.retrieval_rank ?? null }))])),
  }));
  writeFileSync(`${target}.json`, `${JSON.stringify({ environment: evalSession.environment, pool: retrieveK, topK, capturedAt: new Date().toISOString(), tokens, questions: stored }, null, 2)}\n`, "utf8");
  writeFileSync(`${target}.md`, `# Texte cherché, pool ${retrieveK} — ${evalSession.environment}\n\n${summary.join("\n")}\n\n${report.join("\n")}`, "utf8");
  log(`\n${summary.join("\n")}\n✓ ${out}.md`);
  await evalSession.close();
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
