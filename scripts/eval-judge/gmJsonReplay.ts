/**
 * Post-turn Game Master output, replayed on recorded turns (`npm run eval:gm-json`, 31 Dec 2026).
 *
 *   npm run eval:gm-json -- --env sandbox-ulrich --invalid                      (simulation, free)
 *   npm run eval:gm-json -- … --invalid --repeats 4 --confirm-cost --max-cost-usd 0.25
 *   npm run eval:gm-json -- … --sessions 40 --turns 120 --confirm-cost --max-cost-usd 0.4
 *   npm run eval:gm-json -- --reread output/eval-judge/gm-json-….jsonl          (free: today's reader on kept outputs)
 *
 * Calls `evaluatePostTurnPRD4` itself (current prompt, contract and reader) with the inputs the recorded turn had, and
 * keeps the raw text the live log never keeps: output/eval-judge/ only (ignored by git), never the database.
 * `--refused topic-id`: only the turns whose live relationship was refused for that single topic; each row then keeps the
 * tier before, the tier proposed and the tier the call logged afterwards. `--example current|empty`: topicOpenness example of the prompt.
 * `--invalid`: only the turns whose live evaluation was unreadable. Nothing is persisted; production refused.
 */
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { codeSha, fail, log, openEvalSession, readArgs } from "./session";
import { buildReplayTurns, type RecordedCall } from "@/services/callReplay";
import { describeUnreadableGmOutput, extractGmJson, restoreSlippedGmJson } from "@/agents/gmJsonOutput";
import { REQUIRED_GM_JSON_FIELDS } from "@/services/gameMasterContract";

/** Measured on 2 608 live calls (gpt-5.6-luna, 21 days): 0.0024 $; + 15 %. */
const COST_PER_CALL_USD = 0.0024 * 1.15;

interface Kept { key: string; status?: string; reason?: string; finish: string | null; tokens: number | null; raw: string | null; relationship?: KeptRelationship }
interface KeptRelationship { before: string; topics: string[]; laterTiers: string[]; reasons: string[] }

/** The line of the published prompts whose example the model copies, and the variant measured against it. */
const TOPIC_EXAMPLE = '"topicOpenness": { "topic-id": "closed" | "partial" | "open" },';
const EMPTY_TOPIC_EXAMPLE = '"topicOpenness": {},             // {} par défaut ; sinon, une entrée par id recopié de la politique relationnelle : "closed" | "partial" | "open"';

function strictJson(raw: string): boolean {
  try { JSON.parse(raw.trim()); return true; } catch { return false; }
}

function summary(rows: Kept[]): void {
  const answered = rows.filter((row) => row.raw !== null);
  const counts = { appels: rows.length, "sans réponse": rows.length - answered.length, "JSON exact": 0, "relu après réparation": 0, illisible: 0, incomplet: 0 };
  for (const row of answered) {
    const parsed = (extractGmJson(row.raw!) ?? restoreSlippedGmJson(row.raw!, row.finish)) as Record<string, unknown> | undefined;
    if (parsed === undefined) {
      counts.illisible += 1;
      log(`  ✖ ${row.key} ${JSON.stringify(describeUnreadableGmOutput(row.raw!, row.finish, row.tokens))}`);
    } else if (REQUIRED_GM_JSON_FIELDS.some((field) => !Object.prototype.hasOwnProperty.call(parsed ?? {}, field))) counts.incomplet += 1;
    else if (strictJson(row.raw!)) counts["JSON exact"] += 1;
    else counts["relu après réparation"] += 1;
  }
  log(JSON.stringify(counts, null, 1));
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const reread = args.get("reread");
  if (reread) {
    summary(reread.split(",").flatMap((file) => readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as Kept)));
    return;
  }
  const repeats = Number(args.get("repeats") ?? 1);
  const cap = Number(args.get("max-cost-usd") ?? 0);
  const confirm = args.has("confirm-cost");
  if (confirm && !(cap > 0)) fail("--confirm-cost exige --max-cost-usd.");
  const evalSession = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
  const { supabase } = evalSession;
  const { data: rows, error } = await supabase.from("sessions")
    .select("id, environment_id, started_at, locale, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode")
    .eq("environment_id", evalSession.environment).gte("started_at", args.get("since") ?? "2026-12-04")
    .order("started_at", { ascending: false }).limit(Number(args.get("sessions") ?? 200));
  if (error) fail(error.message);

  const [{ evaluatePostTurnPRD4 }, { getGameplaySettings }, pipeline, { loadCharacterPrompt }, relationship, { filterConversationMemoryForCharacter },
    { normalizeDirectorConfig }, { buildExperienceFrame, experiencePathFromFilmAnswer }, { normalizeStateProfile }, runtime] = await Promise.all([
    import("@/agents/gameMasterPRD4"), import("@/services/settingsService"), import("@/services/evalJudgePipeline"),
    import("@/services/characterPromptService"), import("@/services/relationshipEngine"), import("@/services/conversationMemoryV1"),
    import("@/services/experienceOrchestration"), import("@/services/experienceFrame"), import("@/services/characterState"), import("@/config/experienceRuntime"),
  ]);
  type LoggedEntry = { turn_index?: number; character_key?: string; execution_status?: string; speech_state_played?: string | null; speech_relationship_tier?: string | null; relationship_transition?: { reasons?: string[] } | null };
  const refused = args.get("refused");
  const emptyExample = args.get("example") === "empty";
  const picked = (rows ?? []).flatMap((row) => {
    const call = row as unknown as RecordedCall & { locale?: string };
    const entries = (Array.isArray(call.gm_post_turn_log) ? call.gm_post_turn_log : []) as LoggedEntry[];
    return buildReplayTurns(call).flatMap((turn) => {
      const entry = entries.find((item) => item.turn_index === turn.turn && item.character_key === turn.character);
      return entry && turn.original.heard && (!args.has("invalid") || entry.execution_status === "invalid")
        && (!refused || entry.relationship_transition?.reasons?.join() === `unknown_topic:${refused}`) ? [{ call, turn, entry }] : [];
    });
  }).slice(0, Number(args.get("turns") ?? 1000));
  const estimate = picked.length * repeats * COST_PER_CALL_USD;
  log(`• ${picked.length} tour(s) × ${repeats} · coût annoncé ≈ ${estimate.toFixed(3)} $`);
  if (!confirm) { await evalSession.close(); return; }
  if (estimate > cap) fail(`Estimation au-dessus du plafond ${cap} $.`, 2);

  const outDir = path.resolve(process.cwd(), "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `gm-json-${args.get("label") ?? codeSha()}-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
  const versions = new Map<string, { prompt: string; config: ReturnType<typeof normalizeDirectorConfig> } | null>();
  const contexts = new Map<string, Awaited<ReturnType<typeof pipeline.resolveEvalCharacterContext>>["characterContext"]>();
  const sessionDurationSeconds = runtime.normalizeSessionDurationSeconds(getGameplaySettings().TIMEOUT_SECONDS);
  const kept: Kept[] = [];
  const play = async ({ call, turn, entry }: typeof picked[number], pass: number) => {
    const versionId = call.orchestration_version_id ?? null;
    if (versionId && !versions.has(versionId)) {
      const { data } = await supabase.from("experience_orchestration_versions").select("prompt, config").eq("id", versionId).maybeSingle();
      if (emptyExample && data && !data.prompt.includes(TOPIC_EXAMPLE)) throw new Error(`Exemple introuvable dans la version ${versionId}`);
      versions.set(versionId, data ? { prompt: emptyExample ? data.prompt.replace(TOPIC_EXAMPLE, EMPTY_TOPIC_EXAMPLE) : data.prompt, config: normalizeDirectorConfig(data.config as never) } : null);
    }
    const version = versionId ? versions.get(versionId) ?? null : null;
    if (!contexts.has(turn.character)) contexts.set(turn.character, (await pipeline.resolveEvalCharacterContext(turn.character === "max" ? "Max" : "Emma")).characterContext);
    const characterContext = contexts.get(turn.character)!;
    const prompt = await loadCharacterPrompt(characterContext.characterId);
    if (!prompt) throw new Error(`Fiche ${turn.character} illisible`);
    const relationshipPolicy = relationship.compileCharacterRelationshipPolicy(prompt, turn.character);
    const memory = filterConversationMemoryForCharacter(turn.memory, turn.character);
    const state = relationship.normalizeRelationshipState(memory.relationship, turn.character, relationshipPolicy.version);
    const snapshot = call.character_speech_runtime?.[turn.character];
    const profile = snapshot?.state_profile ? normalizeStateProfile(snapshot.state_profile) : null;
    const result = await evaluatePostTurnPRD4({
      sessionId: null, persist: false, diagnosticTrace: true, locale: (call.locale ?? "fr") as never,
      conversationHistory: turn.history, userMessage: turn.userMessage, maxResponse: turn.original.heard, userRole: null,
      conversationMemoryBefore: memory, userPostureRaw: call.user_posture_raw ?? null, turnIndex: turn.turn,
      timeElapsedSeconds: turn.timeElapsedSeconds, sessionDurationSeconds,
      minimumClosureSeconds: runtime.getSessionMinimumClosureSeconds(sessionDurationSeconds),
      experiencePath: experiencePathFromFilmAnswer(call.has_seen_film as never),
      systemPromptOverride: version?.prompt ?? null, orchestrationVersionId: versionId, orchestrationConfig: version?.config ?? null,
      currentCharacter: turn.character, characterContext, relationshipPolicy,
      turnRelationshipDirective: relationship.buildTurnRelationshipDirective({ policy: relationshipPolicy, state, userMessage: turn.userMessage }),
      experienceFrame: buildExperienceFrame({ config: version?.config.frame, filmAnswer: call.has_seen_film as never } as never).prompt || null,
      speechStates: prompt.speech_states ?? [], rugosite: snapshot?.rugosite ?? 0,
      speechStatePlayed: entry.speech_state_played ?? null, recentSpeechStates: [entry.speech_state_played ?? null, ...turn.recentSpeechStates].slice(0, 2),
      characterState: profile && turn.characterStateUsed ? { profile, levels: turn.characterStateUsed as never } : null,
    });
    const issue = result.validation_issues?.[0] as { finish_reason?: string | null; completion_tokens?: number | null } | undefined;
    const row: Kept = {
      key: `${call.id.slice(0, 8)}·${turn.turn}·${turn.character}·p${pass}`, status: result.execution_status, reason: result.execution_reason,
      finish: issue?.finish_reason ?? (result.validation_issues?.some((item) => item.code === "json_syntax_restored") ? "stop" : null), tokens: issue?.completion_tokens ?? null, raw: result.diagnostic?.rawResponse ?? null,
      relationship: {
        before: state.tier, topics: relationshipPolicy.sensitiveTopics.map((topic) => topic.id), reasons: result.relationship_transition?.reasons ?? [],
        laterTiers: ((call.gm_post_turn_log ?? []) as LoggedEntry[])
          .filter((item) => item.character_key === turn.character && (item.turn_index ?? 0) > turn.turn && item.speech_relationship_tier)
          .sort((a, b) => a.turn_index! - b.turn_index!).map((item) => item.speech_relationship_tier!),
      },
    };
    kept.push(row);
    appendFileSync(file, `${JSON.stringify(row)}\n`);
    log(`  ${row.key} ${row.status}/${row.reason} ${row.raw?.length ?? "—"} car.`);
  };
  const queue = picked.flatMap((item) => Array.from({ length: repeats }, (_, pass) => ({ item, pass: pass + 1 })));
  // Three at a time: the shared bench gate keeps the total under 30 calls a minute.
  await Promise.all([0, 1, 2].map(async () => { for (let next = queue.shift(); next; next = queue.shift()) await play(next.item, next.pass); }));
  await evalSession.close();
  summary(kept);
  log(`✓ Sorties brutes (locales) : ${path.relative(process.cwd(), file)}`);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
