/**
 * Does the character remember less without the session summary, when it already reads the whole call?
 * (`npm run eval:replay:summary-duplicate`)
 *
 *   npm run eval:replay:summary-duplicate                                            (calls kept and announced cost, free)
 *   npm run eval:replay:summary-duplicate -- --stage facts --confirm-cost --max-cost-usd 0.6
 *   npm run eval:replay:summary-duplicate -- --stage play --facts FILE --confirm-cost --max-cost-usd 3
 *
 * Real long calls of the four sandboxes, in two sets fixed by date (`--reserve`). For each call, the character whose
 * summary the database kept:
 * - recall: one more player sentence at the end of the call asks for a fact of its beginning, another for a fact of its
 *   middle. The facts are found by a model, and the code refuses any whose quote is not word for word where it says;
 * - ordinary turn: the last real player sentence said once the kept summary existed (length, repeated sentences).
 * Every question is played `--repeats` times with the kept summary added to the prompt, and as the game plays it today.
 * A judge that does not know which is which says whether each reply gives the fact; a fact is recalled by a majority.
 * RULE, fixed before the first paid run: no fewer facts recalled without the summary, in EACH of the two sets.
 *
 * Read-only (cost rows of `llm_usage` excepted), production refused. Words said by testers stay in output/ (ignored by
 * git); the terminal prints counts only.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { codeSha, fail, log, openEvalSession, readArgs } from "./session";
import { judgeText } from "./naturalnessJudge";
import { replayCharacterTurn, type FrozenCharacterTurn } from "./replayCharacterTurn";
import { formatSessionSummaryForPrompt } from "@/agents/maxOptimizedPromptCompiler";
import { buildReplayTurns, measureReply, previousHeardReplies, rebuildMemoryAtTurn, type RecordedCall, type RecordedSummary, type ReplayTurnInput, type ReplyMeasure } from "@/services/callReplay";
import { sliceConversationForCharacter } from "@/services/characterConversation";
import { countCutMessages, selectOptimizedConversation } from "@/services/conversationMemory";
import { shuffledLabels } from "@/services/factsBench";
import { projectDeliveredConversation } from "@/services/responseDelivery";
import type { ConversationMessage, PRD4PostTurnEvaluation } from "@/types";
import type { RAGMatch } from "@/services/ragService";

const SANDBOXES = ["sandbox-ulrich", "sandbox-romed", "sandbox-benoit", "sandbox-julien"] as const;
const COLUMNS = "id, environment_id, started_at, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode";
/** One reply with the full sheet and the whole call (18 000 tokens in), announced; the real cost is read from `llm_usage`. */
const COST_PER_REPLY_USD = 0.007;
const COST_PER_FACTS_USD = 0.03;
const COST_PER_JUDGE_USD = 0.015;

type Variant = "with" | "without";
type Zone = "beginning" | "middle";
interface Fact { zone: Zone; quote: string; question: string; expected: string }
interface PlayedReply { variant: Variant; pass: number; text: string; error: string | null; measure: ReplyMeasure; recalled?: boolean | null }
interface PlayedQuestion { kind: Zone | "ordinary"; question: string; expected?: string; replies: PlayedReply[] }
interface KeptCall {
  id: string; env: string; reserved: boolean; call: RecordedCall; last: ReplayTurnInput; ordinary: ReplayTurnInput | null;
  /** The character's whole conversation, as its next turn would read it. */
  history: ConversationMessage[]; summary: RecordedSummary;
}

const normalize = (text: string) => text.normalize("NFC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

function keepCall(call: RecordedCall, summaries: RecordedSummary[], reserve: string, every: number, min: number): KeptCall | null {
  const turns = buildReplayTurns(call, { summaries, summaryEvery: every });
  const summary = [...summaries].filter((item) => turns.filter((turn) => turn.character === item.character_key).length >= min)
    .sort((a, b) => b.last_turn - a.last_turn)[0];
  const own = summary ? turns.filter((turn) => turn.character === summary.character_key) : [];
  const last = own.at(-1);
  if (!summary || !last) return null;
  const log_ = call.conversation_log as ConversationMessage[];
  const lastReply = log_.map((message) => message.role).lastIndexOf(last.character);
  const history = sliceConversationForCharacter(log_.slice(0, lastReply + 1), last.character);
  const read = projectDeliveredConversation(history);
  if (countCutMessages(read, selectOptimizedConversation(read)) > 0) return null;
  return { id: call.id.slice(0, 8), env: call.environment_id, reserved: call.started_at >= reserve, call, last, history, summary,
    ordinary: own.filter((turn) => turn.summary).at(-1) ?? null };
}

const transcriptOf = (history: ConversationMessage[]) => projectDeliveredConversation(history).filter((message) => message.content.trim());
const zoneOf = (index: number, length: number): Zone | null => index < length * 0.3 ? "beginning" : index >= length * 0.35 && index < length * 0.65 ? "middle" : null;

function factsPrompt(kept: KeptCall): string {
  const lines = transcriptOf(kept.history);
  const name = kept.last.character === "max" ? "Max" : "Emma";
  return `Voici un appel de fiction entre ${name} (personnage) et un JOUEUR. Chaque ligne est numérotée.

${lines.map((message, index) => `${index + 1}. ${message.role === "user" ? "JOUEUR" : name.toUpperCase()} : ${message.content}`).join("\n")}

Choisis DEUX faits : un dit entre les lignes 1 et ${Math.floor(lines.length * 0.3)}, un dit entre les lignes ${Math.ceil(lines.length * 0.35) + 1} et ${Math.floor(lines.length * 0.65)}.
Un fait convient s'il ne peut être connu que par cet appel : de préférence ce que le JOUEUR a dit de lui-même, de ce qu'il fait, pense ou propose ; sinon une question précise qu'il a posée, ou ce que les deux ont convenu. Jamais un événement de l'histoire de ${name}, qu'il connaît sans l'appel. Le fait ne doit pas être répété dans la dernière partie de l'appel.
Pour chacun, écris la question que le JOUEUR poserait à la fin de l'appel pour vérifier que ${name} s'en souvient : une phrase parlée, naturelle, qui ne donne ni la réponse ni un indice, et qui n'a qu'une bonne réponse.

Réponds seulement par ce JSON : {"facts":[{"zone":"beginning","line":N,"quote":"extrait mot pour mot de la ligne","question":"…","expected":"la réponse attendue, en quelques mots"},{"zone":"middle",…}]}`;
}

function parseJson(text: string): Record<string, unknown> | null {
  try { return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as Record<string, unknown>; } catch { return null; }
}

function checkFacts(kept: KeptCall, answer: string): Fact[] {
  const lines = transcriptOf(kept.history);
  const facts = parseJson(answer)?.facts;
  return (Array.isArray(facts) ? facts as Array<Fact & { line: number }> : []).filter((fact) => {
    const line = lines[Number(fact.line) - 1];
    return Boolean(line && fact.question?.trim() && fact.expected?.trim() && fact.quote?.trim())
      && normalize(line.content).includes(normalize(fact.quote)) && zoneOf(Number(fact.line) - 1, lines.length) === fact.zone;
  }).map(({ zone, quote, question, expected }) => ({ zone, quote, question, expected }));
}

function judgePrompt(question: PlayedQuestion, quote: string, replies: Array<{ label: string; text: string }>): string {
  return `Un joueur vérifie qu'un personnage se souvient de ce qui a été dit plus tôt dans leur appel.

Ce qui avait été dit : « ${quote} »
Question du joueur : « ${question.question} »
Réponse attendue : ${question.expected}

Pour chaque réplique, « recalled » vaut true seulement si elle donne la réponse attendue, même avec d'autres mots ou incomplètement mais sans erreur. Une esquive, un oubli, une réponse vague ou fausse : false.

${replies.map(({ label, text }) => `[${label}] ${text}`).join("\n\n")}

Réponds seulement par ce JSON : {"verdicts":[{"id":"${replies[0].label}","recalled":true}]}, une entrée par réplique.`;
}

function frozenTurn(kept: KeptCall, turn: ReplayTurnInput, atEnd: boolean, question: string): FrozenCharacterTurn {
  const call = kept.call;
  // After the last turn, every Game Master entry has been written.
  const memory = atEnd ? rebuildMemoryAtTurn((call.gm_post_turn_log ?? []) as PRD4PostTurnEvaluation[], Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER).memory : turn.memory;
  return {
    character: turn.character, turn: turn.turn + (atEnd ? 1 : 0), history: atEnd ? kept.history : turn.history, userMessage: question,
    hasSeenFilm: call.has_seen_film ?? null, userPostureRaw: call.user_posture_raw ?? null,
    timeElapsedSeconds: turn.timeElapsedSeconds + (atEnd ? 20 : 0), injected: turn.injected, characterStateUsed: turn.characterStateUsed,
    memory, matches: [] as RAGMatch[], director: turn.director, snapshot: call.character_speech_runtime?.[turn.character],
    recentSpeechStates: turn.recentSpeechStates, summary: null, env: kept.env,
  };
}

const majority = (question: PlayedQuestion, variant: Variant) => {
  const verdicts = question.replies.filter((reply) => reply.variant === variant && !reply.error && typeof reply.recalled === "boolean");
  return verdicts.length ? verdicts.filter((reply) => reply.recalled).length * 2 > verdicts.length : null;
};

function printResult(results: Array<{ id: string; reserved: boolean; questions: PlayedQuestion[] }>): void {
  const row = (label: string, reserved: boolean, kind: Array<PlayedQuestion["kind"]>) => {
    const questions = results.filter((result) => result.reserved === reserved).flatMap((result) => result.questions).filter((question) => kind.includes(question.kind));
    // A fact counts only when both sides were judged.
    const both = questions.filter((question) => majority(question, "with") !== null && majority(question, "without") !== null);
    const cells = (["with", "without"] as const).map((variant) => {
      const replies = questions.flatMap((question) => question.replies).filter((reply) => reply.variant === variant && !reply.error);
      const facts = both.map((question) => majority(question, variant));
      const words = replies.map((reply) => reply.measure.words).sort((a, b) => a - b);
      return { facts: kind.includes("ordinary") ? "—" : `${facts.filter(Boolean).length}/${facts.length} (${replies.filter((reply) => reply.recalled).length}/${replies.length})`,
        words: words[Math.floor(words.length / 2)] ?? 0, repeated: replies.filter((reply) => reply.measure.repeated.length).length, count: replies.length };
    });
    process.stdout.write(`| ${label} | ${reserved ? "réservés" : "étude"} | ${cells[0].facts} | ${cells[1].facts} | ${cells[0].words} | ${cells[1].words} | ${cells[0].repeated}/${cells[0].count} | ${cells[1].repeated}/${cells[1].count} |\n`);
  };
  process.stdout.write("| Question | Appels | Faits rappelés avec résumé (répliques) | sans résumé | Mots (médiane) avec | sans | Répliques avec une phrase déjà dite, avec | sans |\n|---|---|---:|---:|---:|---:|---:|---:|\n");
  for (const reserved of [false, true]) {
    row("début", reserved, ["beginning"]); row("milieu", reserved, ["middle"]); row("début + milieu", reserved, ["beginning", "middle"]); row("tour ordinaire", reserved, ["ordinary"]);
  }
  for (const result of results) for (const question of result.questions) {
    if (question.kind === "ordinary" || majority(question, "with") === majority(question, "without")) continue;
    process.stdout.write(`Écart : ${result.id} ${question.kind} · avec ${majority(question, "with")} · sans ${majority(question, "without")}\n`);
  }
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("read")) { printResult(JSON.parse(readFileSync(args.get("read")!, "utf8")).results); return; }
  const stage = args.get("stage") ?? "plan";
  const repeats = Number(args.get("repeats") ?? 3);
  const reserve = args.get("reserve") ?? "2026-12-29";
  const since = args.get("since") ?? "2026-12-10";
  const min = Number(args.get("min") ?? 21);
  const perSet = Number(args.get("per-set") ?? 10);
  const cap = Number((args.get("max-cost-usd") ?? "0").replace(",", "."));
  const paid = stage !== "plan";
  if (paid && !(args.has("confirm-cost") && cap > 0)) fail("--confirm-cost et --max-cost-usd exigés pour un passage payant.");

  const outDir = path.resolve(process.cwd(), "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const factsFile = args.get("facts") ?? path.join(outDir, `summary-duplicate-facts-${stamp}.json`);
  const known: Record<string, Fact[]> = stage === "play" ? JSON.parse(readFileSync(factsFile, "utf8")) : {};

  const calls: KeptCall[] = [];
  let evalSession = await openEvalSession(SANDBOXES[0]);
  const { getGameplaySettings } = await import("@/services/settingsService");
  const { EVAL_DEFAULT_JUDGE_MODEL: judge, resolveEvalCharacterContext } = await import("@/services/evalJudgePipeline");
  const { RAG_SUMMARY_EVERY_N_TURNS: every = 4, MAX_PROMPT_VARIANT: variant } = getGameplaySettings();
  if (variant !== "optimized_v3") fail(`La variante ${variant} n'envoie pas tout l'appel.`);
  for (const env of SANDBOXES) {
    for (let from = 0; ; from += 50) {
      const { data, error } = await evalSession.supabase.from("sessions").select(COLUMNS).eq("environment_id", env).gte("started_at", since).order("started_at").range(from, from + 49);
      if (error) fail(`${env} : ${error.message}`);
      for (const row of (data ?? []) as unknown as RecordedCall[]) {
        if ((Array.isArray(row.conversation_log) ? row.conversation_log as ConversationMessage[] : []).filter((item) => item.role === "user").length < min) continue;
        const { data: summaries } = await evalSession.supabase.from("session_summaries").select("character_key, summary, last_turn, updated_at").eq("session_id", row.id);
        const kept = keepCall(row, (summaries ?? []) as RecordedSummary[], reserve, every, min);
        if (kept) calls.push(kept);
      }
      if (!data || data.length < 50) break;
    }
  }
  // The most recent calls of each set, whatever the environment: no choice by hand.
  const chosen = stage === "play" ? calls.filter((call) => known[call.call.id]) : [false, true].flatMap((reserved) => calls.filter((call) => call.reserved === reserved)
    .sort((a, b) => b.call.started_at.localeCompare(a.call.started_at)).slice(0, perSet));
  for (const reserved of [false, true]) log(`${reserved ? "Réservés" : "Étude"} : ${chosen.filter((call) => call.reserved === reserved).length} appels retenus sur ${calls.filter((call) => call.reserved === reserved).length} (${chosen.filter((call) => call.reserved === reserved).map((call) => `${call.id} ${call.last.character}`).join(", ")})`);
  const ordinary = chosen.filter((call) => call.ordinary).length;
  const replies = (chosen.length * 2 + ordinary) * 2 * repeats;
  const judged = chosen.length * 2;
  const estimate = { facts: chosen.length * COST_PER_FACTS_USD, play: replies * COST_PER_REPLY_USD + judged * COST_PER_JUDGE_USD };
  log(`Coût annoncé : recherche des faits ≈ ${estimate.facts.toFixed(2)} $ ; rejeu ≈ ${estimate.play.toFixed(2)} $ (${replies} répliques, ${judged} lectures du juge).`);
  if (!paid) { await evalSession.close(); return; }
  if ((stage === "facts" ? estimate.facts : estimate.play) > cap) fail("Coût annoncé au-dessus du plafond.");

  let spent = 0;
  if (stage === "facts") {
    const facts: Record<string, Fact[]> = {};
    for (const kept of chosen) {
      if (spent + COST_PER_FACTS_USD > cap) fail("Plafond atteint.");
      let found: Fact[] = [];
      for (let attempt = 0; attempt < 2 && found.length < 2; attempt += 1) {
        const answer = await judgeText(factsPrompt(kept), judge).catch((error: unknown) => { log(`  ⚠ ${String(error).slice(0, 160)}`); return null; });
        spent += answer?.costUsd ?? 0;
        const checked = answer ? checkFacts(kept, answer.content) : [];
        if (checked.length > found.length) found = checked;
      }
      facts[kept.call.id] = found;
      log(`  ${kept.id} : ${found.length}/2 fait(s) vérifié(s)`);
    }
    writeFileSync(factsFile, `${JSON.stringify(facts, null, 2)}\n`, "utf8");
    log(`✓ ${path.relative(process.cwd(), factsFile)} · ${spent.toFixed(3)} $`);
    await evalSession.close();
    return;
  }

  const startedAt = new Date().toISOString();
  const results: Array<{ id: string; reserved: boolean; questions: PlayedQuestion[] }> = [];
  const outFile = path.join(outDir, `summary-duplicate-${stamp}.json`);
  const save = () => writeFileSync(outFile, `${JSON.stringify({ codeSha: codeSha(), startedAt, repeats, judge, results }, null, 2)}\n`, "utf8");
  for (const env of SANDBOXES) {
    const inEnv = chosen.filter((call) => call.env === env && (known[call.call.id] ?? []).length);
    if (!inEnv.length) continue;
    await evalSession.close();
    evalSession = await openEvalSession(env);
    for (const kept of inEnv) {
      const { characterContext } = await resolveEvalCharacterContext(kept.last.character === "max" ? "Max" : "Emma");
      const plays = [
        ...known[kept.call.id].map((fact) => ({ fact, kind: fact.zone as PlayedQuestion["kind"], question: fact.question, turn: kept.last, atEnd: true, summary: kept.summary.summary })),
        ...(kept.ordinary ? [{ fact: null, kind: "ordinary" as const, question: kept.ordinary.userMessage, turn: kept.ordinary, atEnd: false, summary: kept.ordinary.summary!.summary }] : []),
      ];
      const questions: PlayedQuestion[] = [];
      for (const item of plays) {
        const played: PlayedQuestion = { kind: item.kind, question: item.question, ...(item.fact ? { expected: item.fact.expected } : {}), replies: [] };
        const frozen = frozenTurn(kept, item.turn, item.atEnd, item.question);
        const earlier = item.atEnd ? transcriptOf(kept.history).filter((message) => message.role === kept.last.character).map((message) => message.content) : previousHeardReplies(item.turn);
        for (let pass = 1; pass <= repeats; pass += 1) for (const side of pass % 2 ? ["with", "without"] as const : ["without", "with"] as const) {
          if (spent + COST_PER_REPLY_USD > cap) { save(); fail(`Plafond estimé atteint (${spent.toFixed(2)} $).`); }
          let checked = false;
          const { text, error } = await replayCharacterTurn(frozen, characterContext, { freshSearch: true, overrides: {
            onCharacterInput: ({ maxInput }) => {
              if (maxInput.sessionSummary !== undefined) throw new Error("le jeu envoie encore le résumé");
              if (side === "with") maxInput.sessionSummary = item.summary;
              checked = maxInput.conversationHistory!.length >= projectDeliveredConversation(frozen.history).length - 1 && Boolean(formatSessionSummaryForPrompt(item.summary));
            },
          } });
          spent += COST_PER_REPLY_USD;
          played.replies.push({ variant: side, pass, text, error: error ?? (checked ? null : "historique incomplet"), measure: measureReply(text, item.question, earlier) });
        }
        if (item.fact) {
          const labelled = shuffledLabels(played.replies.filter((reply) => !reply.error && reply.text.trim()), results.length * 31 + questions.length * 7 + 11);
          const answer = labelled.length ? await judgeText(judgePrompt(played, item.fact.quote, labelled.map(({ label, item: reply }) => ({ label, text: reply.text }))), judge).catch(() => null) : null;
          spent += answer?.costUsd ?? 0;
          const verdicts = answer ? parseJson(answer.content)?.verdicts as Array<{ id: string; recalled: boolean }> | undefined : undefined;
          for (const { label, item: reply } of labelled) reply.recalled = verdicts?.find((verdict) => verdict.id === label)?.recalled ?? null;
        }
        questions.push(played);
      }
      results.push({ id: kept.id, reserved: kept.reserved, questions });
      save();
      log(`  ${kept.id} · ${questions.map((question) => `${question.kind} ${question.replies.filter((reply) => reply.error).length ? "⚠ " : ""}${question.kind === "ordinary" ? "" : `${question.replies.filter((reply) => reply.variant === "with" && reply.recalled).length}/${question.replies.filter((reply) => reply.variant === "without" && reply.recalled).length}`}`).join(" · ")} · ≈ ${spent.toFixed(2)} $`);
    }
  }
  const { EVAL_COST_FEATURE_KEYS, sumUsageCost } = await import("@/services/evalJudgeHeadless");
  await new Promise((resolve) => setTimeout(resolve, 20_000));
  const { data: usage } = await evalSession.supabase.from("llm_usage").select("cost_usd,status").gte("created_at", startedAt).in("feature_key", [...EVAL_COST_FEATURE_KEYS]).is("session_id", null);
  await evalSession.close();
  printResult(results);
  log(`✓ ${path.relative(process.cwd(), outFile)} · coût réel (llm_usage) ${usage ? sumUsageCost(usage).usd.toFixed(3) : "illisible"} $`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
