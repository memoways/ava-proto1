/**
 * Model comparison, lot 3 — the finalists, their settings, whole conversations and facts.
 *
 *   npm run eval:finalists -- --mode replies --arms "luna-latency;deepseek-41-flash@temperature=0.7" --passes 5   (simulation, free)
 *   npm run eval:finalists -- --mode calls --arms … --passes 3 --confirm-cost --max-cost-usd 3
 *   npm run eval:finalists -- --mode calls --conversations FILE --texts FILE --arms "luna-latency;luna-latency@texts=NAME"   (lot 4: other instructions, in memory)
 *   npm run eval:finalists -- --mode calls --stream --arms "luna-latency@header=none;luna-latency"   (lot 5: private header and first phrase)
 *   npm run eval:finalists -- --mode calls --conversations FILE --examples FILE --arms "luna-latency;luna-latency@examples=fixed;luna-latency@examples=chosen"   (reference lines, in memory)
 *   npm run eval:finalists -- --mode calls --conversations FILE --arms "luna-latency@gm=published;luna-latency@gm=fast;luna-latency@gm=fast-nosteps"   (the published Game Master, as it is or less restrained, in memory)
 *   npm run eval:finalists -- --mode facts  --journal a.jsonl,b.jsonl --confirm-cost --max-cost-usd 4
 *   npm run eval:finalists -- --mode verify --facts output/eval-judge/finalists-facts-….json [--answers FILE]     (free: flagged sentences to check)
 *   npm run eval:finalists -- --mode pairs  --journal a.jsonl --reference luna-latency --confirm-cost --max-cost-usd 2
 *   npm run eval:finalists -- --mode report --journal a.jsonl,b.jsonl                                           (free)
 *   npm run eval:finalists -- --mode blind  --journal a.jsonl --arms … --items item:turn,…                      (free)
 *
 * `replies`: the frozen turns of benchScenarios.json. `calls`: the conversations of
 * docs/eval/conversations_finalistes_v1.json through the live chain, Game Master included (it keeps
 * its own model). Without `gm=…` it plays the prompt of the code, without the published settings nor the
 * published frame. An arm is a candidate and its settings; arms are played in alternation, question
 * by question and in a turning order, because the hosts' speed and load drift within a run.
 *
 * Sandbox only, no session, no setting written; waits while a real call is in progress. Every reply
 * is appended to a journal in output/eval-judge/ (ignored by git: replies, judge texts, blind key).
 * Run several processes (`--pass 2`) rather than several turns at once: bookings are per process.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bookCharacterTurn, fail, log, openEvalSession, readArgs } from "./session";
import { frozenFromScenario, replayCharacterTurn } from "./replayCharacterTurn";
import { overrideCharacterModel, parseArm, type CharacterArm, type CharacterCall, type TextVariants } from "./characterModelOverride";
import { gameMasterRuntime } from "./gameMasterTrial";
import { examplesBlock, linesOf, type ReferenceRow } from "@/agents/referenceLines";
import { pairCost, readPairs } from "./naturalnessJudge";
import { estimateCallCostUsd } from "@/services/llmLatencyBench";
import { buildFactsJudgePrompt, parseFactsJudge, sheetTextForJudge, shuffledLabels, type FactsFile } from "@/services/factsBench";
import { summarizePairs, type NaturalnessPair } from "@/services/naturalnessPairs";
import { buildBlindReading, cleanRate, copyRate, factFaultRate, measureRepetition, measureSpread, parseClaimCheck, percentile, type FinalistReply, type JudgedReply } from "@/services/speechFinalists";
import type { BenchFile } from "@/services/conversationBench";
import type { PinnedDirectorRuntime } from "@/services/experienceOrchestration";
import type { RuntimeCharacter } from "@/types";

interface Conversation { id: string; character: "Max" | "Emma"; filmSeen: boolean; turns: string[]; /** Per turn, the question of the reference lines it comes closest to; null when none does. */ closest?: Array<string | null> }

const OUT = path.resolve(process.cwd(), "output/eval-judge");
const CHARACTER_TOKENS = { input: 18_000, output: 400 };
/** Game Master, memory and souvenir search of one conversation turn (measured on the J3 replays). */
const AROUND_TURN_USD = 0.004;
/** Two questions × three arms: the judge runs out of answer tokens beyond seven replies. */
const FACTS_GROUP = 6;
const FACTS_CALL_USD = 0.07;
const LIVE_WINDOW_MS = 180_000;
const read = <T>(file: string) => JSON.parse(readFileSync(path.resolve(process.cwd(), file), "utf8")) as T;
const keyOf = (reply: Pick<FinalistReply, "arm" | "item" | "pass" | "turn">) => `${reply.arm}|${reply.item}|${reply.pass}|${reply.turn}`;
/** Conversation ids start with these; everything else is one frozen question. */
const inCall = (reply: Pick<FinalistReply, "item">) => /^(finale|consignes|repliques|ouverture)-/.test(reply.item);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const share = (value: { count: number; total: number }) => (value.total ? `${value.count}/${value.total} (${((100 * value.count) / value.total).toFixed(1).replace(".", ",")} %)` : "–");
const message = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 300);

function readJournals(list: string | undefined, arms?: string): FinalistReply[] {
  const kept = arms?.split(";").map((value) => value.trim()).filter(Boolean) ?? null;
  const files = (list ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!files.length) fail("--journal obligatoire.");
  return files.flatMap((file) => readFileSync(path.resolve(process.cwd(), file), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as FinalistReply))
    .filter((reply) => !kept || kept.includes(reply.arm));
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const mode = args.get("mode") ?? "replies";
  const paid = args.has("confirm-cost");
  const cap = Number((args.get("max-cost-usd") ?? "0").replace(",", "."));
  if (paid && !(cap > 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");
  const label = (args.get("label") ?? mode).replace(/[^a-z0-9._-]+/gi, "-");
  const env = args.get("env") ?? "sandbox-ulrich";
  mkdirSync(OUT, { recursive: true });
  const corpus = read<{ conversations: Conversation[] }>(args.get("conversations") ?? "docs/eval/conversations_finalistes_v1.json").conversations;
  const variants = args.has("texts") ? read<TextVariants>(args.get("texts")!) : {};

  if (mode === "report") { report(readJournals(args.get("journal"), args.get("arms")), args, corpus); return; }
  if (mode === "blind") { blind(readJournals(args.get("journal")), args, corpus, label); return; }
  if (mode === "facts") { await judgeFacts(readJournals(args.get("journal"), args.get("arms")), { env, paid, cap, label }); return; }
  if (mode === "verify") { await verifyClaims(args.get("facts") ?? fail("--facts obligatoire."), args.get("answers"), env, label); return; }
  if (mode === "pairs") { await judgePairs(readJournals(args.get("journal"), args.get("arms")), args, corpus, { env, paid, cap, label }); return; }
  if (mode !== "replies" && mode !== "calls") fail(`--mode inconnu : ${mode}`);

  const arms = (args.get("arms") ?? "").split(";").map((value) => value.trim()).filter(Boolean).map((spec) => parseArm(spec, variants));
  if (!arms.length) fail("--arms obligatoire (candidats séparés par « ; »).");
  const passes = args.has("pass") ? [Number(args.get("pass"))] : Array.from({ length: Number(args.get("passes") ?? 1) }, (_, index) => index + 1);
  if (!passes.length || passes.some((pass) => !Number.isInteger(pass) || pass < 1)) fail("--pass ou --passes : entier positif.");
  const only = args.get("only")?.split(",").map((value) => value.trim()) ?? null;
  const bench = read<BenchFile>("scripts/eval-judge/benchScenarios.json");
  const scenarios = bench.scenarios.filter((scenario) => !only || only.includes(scenario.id));
  const conversations = corpus.filter((conversation) => !only || only.includes(conversation.id));
  const turns = mode === "replies" ? scenarios.length : conversations.reduce((sum, conversation) => sum + conversation.turns.length, 0);
  if (!turns) fail("Rien à jouer avec --only.");
  const rows = arms.some((arm) => arm.examples) ? read<ReferenceRow[]>(args.get("examples") ?? fail("--examples obligatoire (export des répliques, sous output/).")) : [];
  if (rows.length && mode !== "calls") fail("Les exemples se jouent en conversations (--mode calls).");
  if (mode !== "calls" && arms.some((arm) => arm.gm)) fail("Le Game Master ne se varie qu'en conversations (--mode calls).");
  const examplesAt = (arm: CharacterArm, conversation: Conversation, index: number): string | null => {
    if (!arm.examples) return null;
    if (conversation.closest?.length !== conversation.turns.length) fail(`${conversation.id} : une entrée « closest » par question est attendue.`);
    return examplesBlock(rows, conversation.character, arm.examples, conversation.closest[index]);
  };
  // Built before any payment: a question missing from the export stops the run here.
  for (const arm of arms.filter(({ examples }) => examples)) {
    const sizes = conversations.flatMap((conversation) => conversation.turns.map((_, index) => examplesAt(arm, conversation, index)?.length ?? 0));
    log(`• ${arm.id} : exemples présents à ${sizes.filter(Boolean).length} question(s) sur ${sizes.length}, ${Math.max(...sizes)} caractères au plus`);
  }
  const cost = (arm: CharacterArm) => estimateCallCostUsd(arm.candidate.price, CHARACTER_TOKENS.input, CHARACTER_TOKENS.output) + (mode === "calls" ? AROUND_TURN_USD : 0);
  const estimate = arms.reduce((sum, arm) => sum + cost(arm), 0) * turns * passes.length;
  log(`• ${arms.map((arm) => arm.id).join(" · ")}\n• ${turns} question(s) × ${passes.length} passage(s) × ${arms.length} = ${turns * passes.length * arms.length} réponses · coût annoncé ≈ ${estimate.toFixed(2)} $${paid ? ` · plafond ${cap.toFixed(2)} $` : " · simulation"}`);
  if (!paid) return;
  if (estimate > cap) fail("Estimation au-dessus du plafond.", 2);

  const journal = path.join(OUT, `finalists-${label}.jsonl`);
  const done = new Set(existsSync(journal) ? readJournals(journal).map(keyOf) : []);
  // A conversation cannot be resumed half-way: its history and memory live in this process.
  if (mode === "calls" && done.size) fail(`Journal déjà présent : ${journal} (changer --label).`);

  const session = await openEvalSession(env);
  const [{ getLLMSettings }, { ResponseIntentParser }, pipeline, runner, sequence, live, recall] = await Promise.all([
    import("@/services/settingsService"), import("@/services/responseIntentStream"), import("@/services/evalJudgePipeline"),
    import("@/services/evalJudgeRunner"), import("@/services/evalJudgeSequence"), import("@/services/evalJudgeSequenceLive"), import("@/services/llmRecallScenario"),
  ]);
  const contexts = new Map<RuntimeCharacter, Awaited<ReturnType<typeof pipeline.resolveEvalCharacterContext>>["characterContext"]>();
  for (const name of ["Max", "Emma"] as const) contexts.set(name === "Max" ? "max" : "emma", (await pipeline.resolveEvalCharacterContext(name)).characterContext);
  let current = arms[0];
  let calls: CharacterCall[] = [];
  let playing: RuntimeCharacter = "max";
  const tally = overrideCharacterModel(() => current, getLLMSettings().LLM_MODEL, (call) => calls.push(call),
    args.has("stream") ? (onSegment) => new ResponseIntentParser(contexts.get(playing)!, () => {}, onSegment) : undefined);

  const runtimes = new Map<string, PinnedDirectorRuntime>();
  if (arms.some((arm) => arm.gm)) {
    const { data, error } = await session.supabase.from("experience_orchestration_versions").select("id, version_number, prompt, config").eq("environment_id", session.environment).eq("status", "published").single();
    if (error) fail(`Version publiée illisible : ${error.message}`);
    const [{ normalizeDirectorConfig }, { resolveDirectorSystemPrompt }] = await Promise.all([import("@/services/experienceOrchestration"), import("@/agents/gameMasterPRD4")]);
    const published: PinnedDirectorRuntime = { versionId: data.id, versionNumber: data.version_number, prompt: data.prompt, config: normalizeDirectorConfig(data.config as never) };
    for (const arm of arms) if (arm.gm) {
      const runtime = gameMasterRuntime(published, arm.gm);
      runtimes.set(arm.id, runtime);
      arm.gmPrompt = resolveDirectorSystemPrompt(runtime.prompt, runtime.config);
    }
    log(`• Game Master publié : version ${published.versionNumber} de ${session.environment}`);
  }

  let checkedAt = 0;
  const waitForLiveCall = async () => {
    while (Date.now() - checkedAt > 30_000) {
      const { data, error } = await session.supabase.from("llm_usage").select("created_at").not("session_id", "is", null)
        .gte("created_at", new Date(Date.now() - LIVE_WINDOW_MS).toISOString()).limit(1);
      if (!error && !data?.length) { checkedAt = Date.now(); return; }
      log(error ? `  ⚠ appels en cours illisibles : ${error.message}` : "  ⏸ appel réel en cours : attente 60 s");
      await sleep(60_000);
    }
  };
  let stop = false;
  process.on("SIGINT", () => { if (stop) process.exit(130); stop = true; log("\n⏸ Arrêt demandé."); });

  const play = async (arm: CharacterArm, base: Omit<FinalistReply, "arm" | "text" | "error" | "formatError" | "calls" | "ms" | "firstMs" | "provider" | "costUsd">, turn: () => Promise<{ text: string; error: string | null; gmError?: string }>): Promise<string> => {
    await waitForLiveCall();
    if (tally.costUsd + cost(arm) > cap) { stop = true; log(`✖ Plafond atteint (${tally.costUsd.toFixed(3)} $) : arrêt.`); return ""; }
    current = arm;
    playing = base.character;
    calls = [];
    const before = tally.costUsd;
    const sentBefore = tally.sent;
    const gmBefore = tally.gmSent;
    const result = await turn();
    const first = calls[0];
    let formatError: string | null = null;
    // Sent without an answer (timeout, broken stream): one failed turn. Never sent: nothing was tried, the measure is void.
    if (!first && tally.sent === sentBefore) fail(`${base.item} : aucun appel du personnage redirigé vers ${arm.id}, mesure nulle.`);
    if (arm.gm && first && tally.gmSent === gmBefore) fail(`${base.item} : le Game Master attendu n'a pas été appelé pour ${arm.id}, mesure nulle.`);
    if (!first) { result.error ??= "aucune réponse du modèle"; formatError = "no response"; }
    else if (first.raw === null) formatError = first.finishReason;
    else try {
      const parser = new ResponseIntentParser(contexts.get(base.character)!, () => {}, () => {});
      parser.push(first.raw);
      parser.finish(first.finishReason === "stop");
    } catch (error) { formatError = message(error); }
    const reply: FinalistReply = { arm: arm.id, ...base, text: result.text, error: result.error, ...(result.gmError ? { gmError: result.gmError } : {}), formatError, calls: calls.length, ms: first?.ms ?? null, firstMs: first?.firstMs ?? null, provider: first?.provider ?? null, costUsd: tally.costUsd - before, examplesChars: arm.examplesBlock?.length ?? 0 };
    // The refused answer is kept next to the reply, to see what would have reached the voice.
    appendFileSync(journal, `${JSON.stringify(formatError ? { ...reply, raw: first?.raw ?? null } : reply)}\n`, "utf8");
    log(`  ${base.item} p${base.pass} t${base.turn} · ${arm.id} · ${first ? `${(first.ms / 1000).toFixed(1)} s` : "sans réponse"}${reply.examplesChars ? ` · exemples ${reply.examplesChars} car.` : ""}${formatError ? ` · ✖ format : ${formatError}` : ""}${result.error ? ` · ✖ ${result.error}` : ""}${result.gmError ? ` · ✖ Game Master : ${result.gmError}` : ""} · ${tally.costUsd.toFixed(3)} $`);
    const marker = first?.raw?.indexOf("<speech>") ?? -1;
    if (marker > 0 && result.text) arm.headers?.set(result.text, first!.raw!.slice(0, marker).trim());
    return result.text;
  };
  /** Turning order: no arm always speaks first. */
  const ordered = (shift: number) => arms.map((_, index) => arms[(index + shift) % arms.length]);

  for (const pass of passes) {
    if (mode === "replies") {
      for (const [index, scenario] of scenarios.entries()) {
        const frozen = frozenFromScenario(scenario, bench.configs, env);
        for (const arm of ordered(index + pass)) {
          const base = { item: scenario.id, character: scenario.character, pass, turn: 1, question: scenario.userMessage };
          if (stop || done.has(keyOf({ ...base, arm: arm.id }))) continue;
          await play(arm, base, () => replayCharacterTurn(frozen, contexts.get(scenario.character)!));
        }
      }
      continue;
    }
    const config = runner.buildCompareConfigs(pipeline.snapshotLiveSettings(), { variant: "optimized_v3", snapshotJson: "" }, { variant: "optimized_v3", snapshotJson: "" }).configs[0];
    for (const conversation of conversations) {
      const character: RuntimeCharacter = conversation.character === "Max" ? "max" : "emma";
      const asSequence = recall.recallAsSequence({ id: conversation.id, character: conversation.character, characterKey: character, filmSeen: conversation.filmSeen, title: conversation.id, facts: [], turns: conversation.turns.map((question) => ({ question })) } as never);
      const states = new Map(arms.map((arm) => [arm.id, sequence.initialSequenceState()]));
      for (const [index, question] of conversation.turns.entries()) {
        for (const arm of ordered(index + pass)) {
          if (stop) break;
          const state = states.get(arm.id)!;
          arm.examplesBlock = examplesAt(arm, conversation, index);
          let trace: import("@/services/evalJudgeSequence").SequenceTurnTrace | null = null;
          const guidance = state.gmGuidance;
          const text = await play(arm, { guidance, item: conversation.id, character, pass, turn: index + 1, question }, async () => {
            try {
              trace = await runner.withRateLimitRetry(async () => {
                await bookCharacterTurn();
                return live.runSequenceEvalTurn(config, {
                  sequence: asSequence, turnIndex: index + 1, userMessage: question, history: state.history, memory: state.memory,
                  gmGuidance: state.gmGuidance, gmTopicsCovered: state.topicsCovered, gmSpeechState: state.gmSpeechState,
                  directorRuntime: runtimes.get(arm.id),
                  timeElapsedSeconds: index * sequence.SEQUENCE_SECONDS_PER_TURN, hasSeenFilm: sequence.sequenceFilmAnswer(asSequence),
                });
              }, new AbortController().signal, {});
              return { text: trace.response, error: trace.error?.includes("Personnage en repli") ? trace.error : null, ...(trace.error?.includes("GM ") ? { gmError: trace.error } : {}) };
            } catch (error) { return { text: "", error: message(error) }; }
          });
          states.set(arm.id, sequence.advanceSequenceState(state, {
            characterKey: character, userMessage: question, response: text, turnIndex: index + 1,
            gm: (trace as import("@/services/evalJudgeSequence").SequenceTurnTrace | null)?.gm ?? null, timestamp: Date.now(),
          }));
        }
      }
    }
  }
  await session.close();
  log(`✓ ${tally.costUsd.toFixed(3)} $ · fins ${JSON.stringify(tally.finishReasons)} · ${tally.reasoningTokens} jetons de réflexion · ${path.relative(process.cwd(), journal)}`);
}

function report(replies: FinalistReply[], args: Map<string, string>, corpus: Conversation[]): void {
  const reference = args.has("examples") ? read<ReferenceRow[]>(args.get("examples")!) : null;
  const linesFor = (character: ReferenceRow["character"]) => (reference ?? []).filter((row) => row.character === character).flatMap(linesOf);
  // Turns whose question has a close reference line: the only ones where the chosen examples differ from the control.
  const hasClose = (reply: FinalistReply) => Boolean(corpus.find(({ id }) => id === reply.item)?.closest?.[reply.turn - 1]);
  const verdicts = new Map(args.has("facts") ? args.get("facts")!.split(",").flatMap((file) => read<JudgedReply[]>(file)).map((reply) => [keyOf(reply), reply]) : []);
  const arms = [...new Set(replies.map((reply) => reply.arm))];
  const rows = arms.map((arm) => {
    const own = replies.filter((reply) => reply.arm === arm);
    const calls = own.filter((reply) => inCall(reply));
    const single = own.filter((reply) => !inCall(reply));
    const ms = own.filter((reply) => !reply.error).flatMap((reply) => (reply.ms === null ? [] : [reply.ms]));
    const judged = calls.map((reply) => verdicts.get(keyOf(reply)) ?? { ...reply, verdict: null });
    return { arm, own, spread: measureSpread(single), callSpread: measureSpread(calls), repetition: measureRepetition(calls), ms, judged };
  });
  const seconds = (value: number | null) => (value === null ? "–" : `${(value / 1000).toFixed(2).replace(".", ",")} s`);
  const distance = (value: number | null) => (value === null ? "–" : `${Math.round(value * 100)} %`);
  const line = (name: string, cell: (row: typeof rows[number]) => string) => `| ${name} | ${rows.map(cell).join(" | ")} |`;
  process.stdout.write([
    `| | ${arms.join(" | ")} |`, `|---|${arms.map(() => "---|").join("")}`,
    line("Réponses propres", (row) => share(cleanRate(row.own))),
    line("Tours en secours", (row) => String(row.own.filter((reply) => reply.error).length)),
    line("Réponse entière, médiane", (row) => seconds(percentile(row.ms, 0.5))),
    line("Réponse entière, 9 sur 10 sous", (row) => seconds(percentile(row.ms, 0.9))),
    line("En-tête privé présent", (row) => share({ count: row.own.filter((reply) => !/response intent/i.test(reply.formatError ?? "")).length, total: row.own.length })),
    line("Première phrase, médiane", (row) => seconds(percentile(row.own.flatMap((reply) => reply.firstMs ?? []), 0.5))),
    line("Première phrase, 9 sur 10 sous", (row) => seconds(percentile(row.own.flatMap((reply) => reply.firstMs ?? []), 0.9))),
    line("Même question : mots différents", (row) => distance(row.spread.distance)),
    line("Même question : même début", (row) => share(row.spread.sameStart)),
    line("Même question : 5 mots de suite repris", (row) => share(row.spread.sharedRun)),
    line("Conversations : mots différents d'un passage à l'autre", (row) => distance(row.callSpread.distance)),
    line("Conversations : redit 5 mots de suite", (row) => share(row.repetition.repeatedInCall)),
    line("Conversations : même début que la réplique d'avant", (row) => share(row.repetition.sameStart)),
    line("Conversations : formule « IA »", (row) => share(row.repetition.aiFormula)),
    line("Conversations : mots par réplique", (row) => row.repetition.words?.toFixed(0) ?? "–"),
    ...(reference ? [true, false].flatMap((close) => {
      const turns = `questions ${close ? "avec" : "sans"} réplique proche`;
      return [
        line(`Reprend 5 mots de suite d'une réplique de référence, ${turns}`, (row) => share(copyRate(row.own.filter((reply) => hasClose(reply) === close), { max: linesFor("Max"), emma: linesFor("Emma") }))),
        line(`Contredit l'histoire, ${turns}`, (row) => share(factFaultRate(row.judged.filter((reply) => hasClose(reply) === close), "contredit"))),
      ];
    }) : []),
    line("Contredit l'histoire", (row) => share(factFaultRate(row.judged, "contredit"))),
    line("Ajoute un fait", (row) => share(factFaultRate(row.judged, "absent"))),
    "",
  ].join("\n"));
}

interface PaidOptions { env: string; paid: boolean; cap: number; label: string }

async function judgeFacts(replies: FinalistReply[], options: PaidOptions): Promise<void> {
  const file = path.join(OUT, `finalists-facts-${options.label}.json`);
  const known = existsSync(file) ? read<JudgedReply[]>(file) : [];
  const seen = new Set(known.filter((reply) => reply.verdict).map(keyOf));
  const wanted = replies.filter((reply) => !reply.error && reply.text.trim() && !seen.has(keyOf(reply)));
  // Arms side by side on the same questions, so a severe reading weighs on all of them.
  const order = (reply: FinalistReply) => `${reply.item}|${reply.pass}|${String(reply.turn).padStart(2, "0")}|${reply.arm}`;
  const groups = [...new Set(wanted.map((reply) => `${reply.item}|${reply.pass}`))].flatMap((key) => {
    const own = wanted.filter((reply) => `${reply.item}|${reply.pass}` === key).sort((a, b) => order(a).localeCompare(order(b)));
    return Array.from({ length: Math.ceil(own.length / FACTS_GROUP) }, (_, index) => own.slice(index * FACTS_GROUP, (index + 1) * FACTS_GROUP));
  });
  log(`• ${wanted.length} réponses, ${groups.length} lectures du juge des faits · coût annoncé ≈ ${(groups.length * FACTS_CALL_USD).toFixed(2)} $`);
  if (!options.paid) return;
  if (groups.length * FACTS_CALL_USD > options.cap) fail("Estimation au-dessus du plafond.", 2);
  const session = await openEvalSession(options.env);
  const [pipeline, { loadCharacterPrompt }, { callLLMWithUsage }] = await Promise.all([
    import("@/services/evalJudgePipeline"), import("@/services/characterPromptService"), import("@/services/openRouterLLM"),
  ]);
  const facts = read<FactsFile>("docs/eval/faits_romed_20261208.json");
  const sheets = new Map<RuntimeCharacter, string>();
  for (const character of ["max", "emma"] as const) {
    const { characterContext } = await pipeline.resolveEvalCharacterContext(character === "max" ? "Max" : "Emma");
    const sheet = await loadCharacterPrompt(characterContext.characterId);
    if (!sheet) fail(`Fiche ${character} introuvable.`);
    sheets.set(character, sheetTextForJudge(sheet as unknown as Record<string, unknown>));
  }
  const judged: JudgedReply[] = known.filter((reply) => reply.verdict);
  let spent = 0;
  let next = 0;
  const worker = async () => {
    while (next < groups.length && spent + 3 * FACTS_CALL_USD <= options.cap) {
      const index = next++;
      const group = shuffledLabels(groups[index], (index + 1) * 7_919);
      const { character } = group[0].item;
      const prompt = buildFactsJudgePrompt({
        characterName: character === "max" ? "Max" : "Emma", sheetText: sheets.get(character)!, register: facts.questions.filter((question) => question.character === character),
        replies: group.map(({ label, item }) => ({ label, text: item.text, question: item.question })),
      });
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const answer = await callLLMWithUsage([{ role: "system", content: prompt }], { model: pipeline.EVAL_DEFAULT_JUDGE_MODEL, temperature: 0, max_tokens: 4_000, feature_key: pipeline.EVAL_FEATURE_KEY, timeoutMs: 180_000 });
          const reported = (answer.usage as { cost?: unknown } | null)?.cost;
          spent += typeof reported === "number" ? reported : FACTS_CALL_USD;
          const verdicts = parseFactsJudge(answer.content, group.map(({ label }) => label));
          if (!verdicts) { log(`  ⚠ ${index + 1} illisible (${answer.finishReason ?? "?"})`); continue; }
          for (const { label, item } of group) judged.push({ ...item, verdict: verdicts.find((verdict) => verdict.id === label) ?? null });
          writeFileSync(file, `${JSON.stringify(judged, null, 1)}\n`, "utf8");
          log(`  ${index + 1}/${groups.length} · ${spent.toFixed(3)} $`);
          break;
        } catch (error) { log(`  ⚠ juge : ${message(error)}`); await sleep(/429|rate/i.test(message(error)) ? 20_000 : 3_000); }
      }
    }
  };
  await Promise.all(Array.from({ length: 3 }, worker));
  await session.close();
  log(`✓ ${judged.length} réponses jugées sur ${replies.length} · ${spent.toFixed(3)} $ · ${path.relative(process.cwd(), file)}`);
}

/**
 * Second reading of the flagged sentences. Without answers: writes them without the model's name, next to the
 * sheet and every souvenir, for a reader. With answers ({results:[{id,status,proof}]}): stores them on the replies.
 * No paid judge here: the whole canon exceeds one request, and the judge spends its answer thinking.
 */
async function verifyClaims(file: string, answers: string | undefined, env: string, label: string): Promise<void> {
  const replies = read<JudgedReply[]>(file);
  const flagged = shuffledLabels(replies.flatMap((reply) => (reply.verdict ? [...reply.verdict.contradictions, ...reply.verdict.inventions].map(({ quote, why }) => ({ reply, quote, why })) : [])), 12_101);
  if (answers) {
    const checked = parseClaimCheck(readFileSync(path.resolve(process.cwd(), answers), "utf8"), flagged.map(({ label: id }) => id)) ?? fail("Réponses illisibles ou incomplètes.");
    for (const reply of replies) reply.claims = flagged.filter(({ item }) => item.reply === reply).map(({ label: id, item }) => ({ quote: item.quote, why: item.why, ...checked.get(id)! }));
    writeFileSync(path.resolve(process.cwd(), file), `${JSON.stringify(replies, null, 1)}\n`, "utf8");
    log(`✓ ${flagged.length} phrases relues, ajoutées à ${file}`);
    return;
  }
  const session = await openEvalSession(env);
  const [pipeline, { loadCharacterPrompt }] = await Promise.all([import("@/services/evalJudgePipeline"), import("@/services/characterPromptService")]);
  for (const character of ["max", "emma"] as const) {
    const { characterContext } = await pipeline.resolveEvalCharacterContext(character === "max" ? "Max" : "Emma");
    const sheet = sheetTextForJudge(await loadCharacterPrompt(characterContext.characterId) as unknown as Record<string, unknown>);
    const { data, error } = await session.supabase.from("embeddings").select("content").eq("character_id", characterContext.characterId).limit(1000);
    if (error || !data?.length) fail(`Souvenirs de ${character} illisibles.`);
    writeFileSync(path.join(OUT, `claims-${label}-${character}-sources.txt`), `${sheet}\n\n=== SOUVENIRS ===\n\n${data.map((row) => row.content).join("\n\n---\n\n")}\n`, "utf8");
    writeFileSync(path.join(OUT, `claims-${label}-${character}.jsonl`), `${flagged.filter(({ item }) => item.reply.character === character)
      .map(({ label: id, item }) => JSON.stringify({ id, question: item.reply.question, reply: item.reply.text, quote: item.quote, flag: item.why })).join("\n")}\n`, "utf8");
  }
  await session.close();
  log(`✓ ${flagged.length} phrases à relire · ${path.relative(process.cwd(), OUT)}/claims-${label}-{max,emma}.jsonl`);
}

async function judgePairs(replies: FinalistReply[], args: Map<string, string>, corpus: Conversation[], options: PaidOptions): Promise<void> {
  const reference = args.get("reference") ?? "luna-latency";
  const passes = args.get("passes-read")?.split(",").map(Number) ?? null;
  const usable = replies.filter((reply) => !reply.error && reply.text.trim() && (!passes || passes.includes(reply.pass)));
  const others = new Map(usable.filter((reply) => reply.arm === reference).map((reply) => [keyOf(reply), reply]));
  const pairs = usable.filter((reply) => reply.arm !== reference).flatMap((reply): Array<NaturalnessPair & { arm: string }> => {
    const other = others.get(keyOf({ ...reply, arm: reference }));
    if (!other) return [];
    // Each arm had its own conversation: only what the player said before is common to both.
    const before = corpus.find((conversation) => conversation.id === reply.item)?.turns.slice(Math.max(0, reply.turn - 4), reply.turn - 1) ?? [];
    return [{ arm: reply.arm, id: keyOf(reply), context: before.map((line) => `L'autre personne : ${line}`).join("\n"),
      first: { question: reply.question, reply: reply.text }, second: { question: reply.question, reply: other.text } }];
  });
  const estimate = pairs.reduce((sum, pair) => sum + pairCost(pair), 0);
  log(`• ${pairs.length} paires × 2 ordres contre ${reference} · coût annoncé ≈ ${estimate.toFixed(2)} $`);
  if (!options.paid) return;
  if (estimate > options.cap) fail("Estimation au-dessus du plafond.", 2);
  const session = await openEvalSession(options.env);
  const { EVAL_DEFAULT_JUDGE_MODEL } = await import("@/services/evalJudgePipeline");
  const readings = await readPairs(pairs, EVAL_DEFAULT_JUDGE_MODEL, options.cap, (result) => log(`  ${result.id} · ${result.points ?? "non lu"}`));
  await session.close();
  const points = new Map(readings.results.map((result) => [result.id, result.points]));
  for (const arm of new Set(pairs.map((pair) => pair.arm))) {
    const summary = summarizePairs(pairs.filter((pair) => pair.arm === arm).map((pair) => points.get(pair.id) ?? null));
    process.stdout.write(`| ${arm} | ${summary.rate === null ? "–" : `${Math.round(summary.rate * 100)} % (${summary.interval!.map((value) => Math.round(value * 100)).join(" à ")})`} | ${summary.pairs - summary.unread} paires |\n`);
  }
  const file = path.join(OUT, `finalists-pairs-${options.label}.json`);
  writeFileSync(file, `${JSON.stringify({ reference, pairs, ...readings }, null, 1)}\n`, "utf8");
  log(`✓ ${readings.costUsd.toFixed(3)} $${readings.stopped ? " · plafond atteint" : ""} · ${path.relative(process.cwd(), file)}`);
}

function blind(replies: FinalistReply[], args: Map<string, string>, corpus: Conversation[], label: string): void {
  const arms = (args.get("arms") ?? "").split(";").map((value) => value.trim()).filter(Boolean);
  const items = (args.get("items") ?? "").split(",").map((value) => value.trim()).filter(Boolean).map((value) => {
    const [item, turn = "1", pass = "1"] = value.split(":");
    const own = arms.map((arm) => replies.find((reply) => reply.arm === arm && reply.item === item && reply.turn === Number(turn) && reply.pass === Number(pass) && !reply.error));
    if (own.some((reply) => !reply)) fail(`${value} : une réponse manque.`);
    const before = corpus.find((conversation) => conversation.id === item)?.turns.slice(Math.max(0, Number(turn) - 3), Number(turn) - 1) ?? [];
    return { id: value, character: own[0]!.character, before, question: own[0]!.question, replies: own.map((reply) => ({ arm: reply!.arm, text: reply!.text })) };
  });
  if (arms.length < 2 || !items.length) fail("--arms et --items obligatoires.");
  const { questions, key } = buildBlindReading(items, Number(args.get("seed") ?? Date.now() % 1_000_000));
  // Neutral names on the screen: the item ids and the letters' meaning stay in the key.
  const names = Object.fromEntries(questions.map((question, index) => [question.id, `q${index + 1}`]));
  writeFileSync(path.join(OUT, `blind-${label}-questions.json`), `${JSON.stringify(questions.map((question) => ({ ...question, id: names[question.id] })), null, 1)}\n`, "utf8");
  writeFileSync(path.join(OUT, `blind-${label}-key.json`), `${JSON.stringify(Object.fromEntries(Object.entries(key).map(([id, letters]) => [names[id], { item: id, ...letters }])), null, 1)}\n`, "utf8");
  log(`✓ ${questions.length} questions · ${path.relative(process.cwd(), OUT)}/blind-${label}-{questions,key}.json`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
