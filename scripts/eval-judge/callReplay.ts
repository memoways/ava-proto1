/**
 * S1 lot 1 — faithful replay of a recorded call (`npm run eval:replay:call`).
 *
 *   npm run eval:replay:call -- --env sandbox-ulrich --session 973aea25                 (simulation, free)
 *   npm run eval:replay:call -- --env sandbox-ulrich --session 973aea25 --turns 2,3 --repeats 2
 *   npm run eval:replay:call -- … --confirm-cost --max-cost-usd 0.10                    (paid replay)
 *
 * Every player turn of the call is replayed through the live chain
 * (`processPRD4Turn`, current code, current sheet), with the inputs the call
 * really used, read from the session (`src/services/callReplay.ts`): souvenirs
 * sent (no new search), GM text handed to the character, radar state, memory
 * rebuilt from the GM deltas written before the turn, published configuration,
 * speech snapshot, summary when it can be known. The GM is never called after a
 * replayed reply. An input the session did not record is reported, never invented.
 *
 * Read-only: `sessions`, `session_summaries`, `embeddings`, `llm_usage`,
 * `experience_orchestration_versions`. Production refused. Simulation unless
 * `--confirm-cost` with a `--max-cost-usd` cap. Raw output in output/eval-judge/
 * (ignored by git); Markdown report in docs/eval/replay_call_<date>_<session>.md.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import {
  CALL_REPLAY_VERSION,
  buildReplayTurns,
  formatCallReplayReport,
  measureReply,
  previousHeardReplies,
  type CallReplayReport,
  type RecordedCall,
  type RecordedSummary,
  type ReplayedTurn,
} from "@/services/callReplay";
import type { RAGMatch } from "@/services/ragService";

const USAGE = `npm run eval:replay:call -- --session ID [options]
  --env SANDBOX             environnement de l'appel, où il est rejoué (défaut sandbox-ulrich ; prod refusé)
  --session ID|PRÉFIXE      session enregistrée
  --turns n,n               tours à rejouer (numéros du journal ; défaut tous)
  --repeats N               passages par tour (défaut 1)
  --confirm-cost            appels réels (avec --max-cost-usd) ; sinon simulation gratuite
  --max-cost-usd X          plafond obligatoire des appels réels
  --out DOSSIER             sortie brute (défaut output/eval-judge)
  --report FICHIER|none     rapport Markdown (défaut docs/eval/replay_call_<date>_<session>.md)`;

/** Cost of one reply with the full sheet (bench of 28 November, proxy-llm, gpt-5.6-luna) + 15 %. */
const COST_PER_REPLY_USD = 0.0042 * 1.15;
const SOUVENIR_CODE = /\b[JS]-\d+\.\d+\b/;

function uuidRange(prefix: string): [string, string] | null {
  const hex = prefix.toLowerCase().replace(/[^0-9a-f]/g, "");
  if (!hex || hex.length > 32) return null;
  const pad = (value: string, fill: string) => {
    const full = value.padEnd(32, fill);
    return `${full.slice(0, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}-${full.slice(16, 20)}-${full.slice(20)}`;
  };
  return [pad(hex, "0"), pad(hex, "f")];
}

function codeSha(): string | null {
  try {
    const sha = execFileSync("git", ["rev-parse", "--short=8", "HEAD"], { encoding: "utf8" }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain", "--", "src"], { encoding: "utf8" }).trim();
    return dirty ? `${sha}+local` : sha;
  } catch { return null; }
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  if (args.has("help")) { log(USAGE); return; }
  const env = args.get("env") ?? "sandbox-ulrich";
  const sessionArg = args.get("session");
  if (!sessionArg) fail(`--session requis.\n\n${USAGE}`);
  const repeats = Number(args.get("repeats") ?? 1);
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 5) fail("--repeats : 1 à 5.");
  const wanted = args.get("turns")?.split(",").map((value) => Number(value.trim())).filter(Number.isInteger) ?? null;
  const confirm = args.has("confirm-cost");
  const capArg = args.get("max-cost-usd");
  const cap = capArg === undefined ? null : Number(capArg.replace(",", "."));
  if (confirm && (cap === null || !Number.isFinite(cap) || cap <= 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");

  const evalSession = await openEvalSession(env);
  const { supabase } = evalSession;
  const range = sessionArg.length >= 36 ? [sessionArg, sessionArg] as const : uuidRange(sessionArg);
  if (!range) fail(`Identifiant de session illisible : ${sessionArg}`);
  const { data: rows, error } = await supabase.from("sessions")
    .select("id, environment_id, started_at, conversation_log, gm_post_turn_log, has_seen_film, user_posture_raw, player_role, orchestration_version_id, character_prompt_versions, character_speech_runtime, output_mode")
    .gte("id", range[0]).lte("id", range[1]).limit(2);
  if (error) fail(`Lecture de la session refusée : ${error.message}`);
  if (!rows?.length) fail(`Aucune session ${sessionArg} lisible dans ${env}.`);
  if (rows.length > 1) fail(`Préfixe ambigu : ${rows.map((row) => row.id).join(", ")}`);
  const call = rows[0] as unknown as RecordedCall & { player_role: unknown };
  if (call.environment_id !== evalSession.environment) fail(`La session appartient à ${call.environment_id} : relancer avec --env ${call.environment_id}.`);
  log(`✓ Session ${call.id} · ${call.started_at}`);

  const [{ getGameplaySettings, getLLMSettings }, pipeline, { processPRD4Turn }, { loadCharacterPrompt }, relationship,
    { filterConversationMemoryForCharacter }, { normalizeStateProfile }, { normalizeDirectorConfig }, { EVAL_COST_FEATURE_KEYS, sumUsageCost },
    { getSheetCompressionSettings, sheetCompressionFor }] = await Promise.all([
    import("@/services/settingsService"),
    import("@/services/evalJudgePipeline"),
    import("@/services/prd4Orchestrator"),
    import("@/services/characterPromptService"),
    import("@/services/relationshipEngine"),
    import("@/services/conversationMemoryV1"),
    import("@/services/characterState"),
    import("@/services/experienceOrchestration"),
    import("@/services/evalJudgeHeadless"),
    import("@/services/characterSheetCompression"),
  ]);

  const { data: summaries } = await supabase.from("session_summaries")
    .select("character_key, summary, last_turn, updated_at").eq("session_id", call.id);
  const gameplay = getGameplaySettings();
  let turns = buildReplayTurns(call, { summaries: (summaries ?? []) as RecordedSummary[], summaryEvery: gameplay.RAG_SUMMARY_EVERY_N_TURNS ?? 4 });
  if (wanted?.length) turns = turns.filter((turn) => wanted.includes(turn.turn));
  if (!turns.length) fail("Aucun tour rejouable (réplique avec trace `pipeline`).");

  // Souvenirs sent, read by id (editorial text of the index).
  const ids = [...new Set(turns.flatMap((turn) => turn.souvenirIds ?? []))];
  const { data: chunks, error: chunkError } = ids.length
    ? await supabase.from("embeddings").select("id, content, source_table, source_id, character_id").in("id", ids)
    : { data: [], error: null };
  if (chunkError) fail(`Lecture des souvenirs refusée : ${chunkError.message}`);
  const byId = new Map((chunks ?? []).map((chunk) => [chunk.id, chunk]));

  // Configuration absent from the GM log: read the pinned version.
  let pinnedConfig: ReturnType<typeof normalizeDirectorConfig> | null = null;
  if (turns.some((turn) => !turn.director) && call.orchestration_version_id) {
    const { data } = await supabase.from("experience_orchestration_versions").select("config").eq("id", call.orchestration_version_id).maybeSingle();
    pinnedConfig = data?.config ? normalizeDirectorConfig(data.config as never) : null;
  }

  // What is today's and not the call's.
  const { data: usage } = await supabase.from("llm_usage").select("model, feature_key").eq("session_id", call.id).eq("feature_key", "prd4_chat").limit(50);
  const callModels = [...new Set((usage ?? []).map((row) => row.model).filter(Boolean))];
  const llm = getLLMSettings();
  const contexts = new Map<string, Awaited<ReturnType<typeof pipeline.resolveEvalCharacterContext>>>();
  const differences: string[] = [
    `Code : celui de ce checkout (\`${codeSha() ?? "?"}\`), c'est ce qui est mesuré.`,
    `Modèle du personnage : ${llm.LLM_MODEL}, température ${llm.LLM_TEMPERATURE}, plafond ${llm.LLM_MAX_TOKENS} jetons (réglages actuels)${callModels.length ? ` ; l'appel a utilisé ${callModels.join(", ")}` : " ; modèle de l'appel non retrouvé dans llm_usage"}.`,
    "Réglages de jeu (rythme de parole, recherche, niveau de fiche) : valeurs actuelles de l'environnement, pas d'historique par appel.",
    `Chemin de génération : réplique entière (batch) ; l'appel était en sortie \`${call.output_mode ?? "?"}\`, éventuellement en texte en flux.`,
  ];
  for (const turn of turns) {
    if (contexts.has(turn.character)) continue;
    const resolved = await pipeline.resolveEvalCharacterContext(turn.character === "max" ? "Max" : "Emma");
    contexts.set(turn.character, resolved);
    const recorded = call.character_prompt_versions?.[turn.character];
    const current = resolved.characterContext.promptUpdatedAt;
    differences.push(recorded === current
      ? `Fiche ${turn.character === "max" ? "Max" : "Emma"} : même version qu'à l'appel (${current}).`
      : `Fiche ${turn.character === "max" ? "Max" : "Emma"} : version actuelle ${current ?? "?"}, l'appel avait ${recorded ?? "une version non enregistrée"} ; le palier de relation enregistré sous l'ancienne version repart de zéro.`);
  }
  if (call.player_role) differences.push("Profil joueur (`player_role`) présent mais non rejoué.");
  const otherMessages = (Array.isArray(call.conversation_log) ? call.conversation_log : []).filter((message: { role?: string }) => !["user", "max", "emma"].includes(message.role ?? ""));
  if (otherMessages.length) differences.push(`${otherMessages.length} message(s) hors dialogue (vidéo, événement) : contexte après vidéo non rejoué.`);

  // Relationship tier rebuilt with the live rules, compared with the logged one (free check of the memory).
  const tierFor = async (turn: typeof turns[number]) => {
    const context = contexts.get(turn.character)!.characterContext;
    const prompt = await loadCharacterPrompt(context.characterId);
    if (!prompt) return null;
    const policy = relationship.compileCharacterRelationshipPolicy(prompt, turn.character);
    const visible = filterConversationMemoryForCharacter(turn.memory, turn.character);
    const state = relationship.normalizeRelationshipState(visible.relationship, turn.character, policy.version);
    return relationship.buildTurnRelationshipDirective({ policy, state, userMessage: turn.userMessage }).tier;
  };

  const estimate = Number((turns.length * repeats * COST_PER_REPLY_USD).toFixed(4));
  log(`• ${turns.length} tour(s) × ${repeats} passage(s) · coût annoncé ≈ ${estimate.toFixed(3)} $${cap !== null ? ` · plafond ${cap.toFixed(2)} $` : ""}`);
  const dryRun = !confirm;
  if (!dryRun && estimate > cap!) fail(`Estimation ${estimate.toFixed(3)} $ au-dessus du plafond ${cap!.toFixed(2)} $.`, 2);

  const startedAt = new Date().toISOString();
  const replayed: ReplayedTurn[] = [];
  let stop = false;
  process.on("SIGINT", () => { if (stop) process.exit(130); stop = true; log("\n⏸ Arrêt demandé : fin du tour en cours."); });
  let spent = 0;
  for (const turn of turns) {
    const previous = previousHeardReplies(turn);
    const matches: RAGMatch[] = (turn.souvenirIds ?? []).flatMap((id) => {
      const chunk = byId.get(id);
      return chunk ? [{ id, content: chunk.content, source_table: chunk.source_table, source_id: chunk.source_id, character_id: chunk.character_id, similarity: 1 }] : [];
    });
    const director = turn.director ?? (pinnedConfig ? { versionId: call.orchestration_version_id ?? null, config: pinnedConfig } : null);
    const snapshot = call.character_speech_runtime?.[turn.character];
    const entry: ReplayedTurn = {
      turn: turn.turn, character: turn.character, question: turn.userMessage,
      original: { text: turn.original.heard || turn.original.generated, status: turn.original.status, measure: measureReply(turn.original.heard || turn.original.generated, turn.userMessage, previous) },
      replays: [],
      souvenirs: (turn.souvenirIds ?? []).map((id) => ({ id, found: byId.has(id), label: byId.get(id)?.content.match(SOUVENIR_CODE)?.[0] ?? (byId.get(id) ? byId.get(id)!.content.slice(0, 40).replace(/\s+/g, " ") : null) })),
      loggedTier: turn.loggedTier,
      rebuiltTier: await tierFor(turn).catch(() => null),
      notes: [
        ...turn.notes,
        ...(snapshot ? [{ key: "speech_runtime", status: "recorded" as const, detail: `rugosité ${snapshot.rugosite ?? "?"}, réglages ${snapshot.settings_version ?? "?"}` }]
          : [{ key: "speech_runtime", status: "missing" as const, detail: "instantané de parole absent : valeur actuelle" }]),
      ],
    };
    if (turn.souvenirIds && matches.length < turn.souvenirIds.length) {
      entry.notes.push({ key: "souvenirs_text", status: "missing", detail: `${turn.souvenirIds.length - matches.length} souvenir(s) introuvable(s) dans l'index actuel (réindexé ?)` });
    }
    log(`  tour ${turn.turn} · ${turn.character} · ${matches.length} souvenir(s) · palier ${entry.rebuiltTier ?? "?"} (enregistré ${turn.loggedTier ?? "—"})`);
    for (let pass = 1; pass <= repeats && !dryRun && !stop; pass += 1) {
      if (spent + COST_PER_REPLY_USD > cap!) { stop = true; log(`✖ Plafond estimé atteint (${spent.toFixed(3)} $) : arrêt.`); break; }
      const { characterContext } = contexts.get(turn.character)!;
      let text = "";
      let failure: string | null = null;
      let injectedMatches: boolean | null = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const result = await processPRD4Turn({
            sessionId: null, conversationHistory: turn.history, userMessage: turn.userMessage, userRole: null,
            hasSeenFilm: call.has_seen_film ?? null, userPostureRaw: call.user_posture_raw ?? null,
            timeElapsedSeconds: turn.timeElapsedSeconds, characterContext, turnIndex: turn.turn,
            gmGuidanceParts: turn.injected.text ? [{ kind: "gm_advice", text: turn.injected.text }] : [],
            gmTopicsCovered: turn.injected.topicsCovered, gmSpeechState: turn.injected.speechState,
            characterStateLogged: turn.characterStateUsed as never,
            sheetCompression: sheetCompressionFor(getSheetCompressionSettings(), turn.character),
            evaluationOverrides: {
              featureKey: pipeline.EVAL_FEATURE_KEY,
              conversationMemory: turn.memory,
              frozenRagMatches: matches,
              ...(director ? { directorRuntime: director } : {}),
              ...(snapshot ? { speechRuntime: { rugosite: snapshot.rugosite ?? 0, settingsVersion: snapshot.settings_version ?? "", environmentId: snapshot.environment_id ?? env, recentStates: turn.recentSpeechStates } } : {}),
              ...(snapshot && "state_profile" in snapshot ? { stateProfile: normalizeStateProfile(snapshot.state_profile) } : {}),
              sessionSummary: turn.summary,
              skipPostTurn: true,
            },
          });
          result.labelPromise.catch(() => {});
          const post = await result.postTurnPromise.catch(() => null);
          if (post?.injected) injectedMatches = JSON.stringify(post.injected) === JSON.stringify(turn.injected);
          if (result.characterError && /429|rate/i.test(result.characterError) && attempt < 3) { log("  ⏳ 429 : attente 20 s"); await new Promise((resolve) => setTimeout(resolve, 20_000)); continue; }
          text = result.maxResponse;
          failure = result.characterError ?? null;
          break;
        } catch (caught) {
          failure = caught instanceof Error ? caught.message : String(caught);
          if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 5_000));
        }
      }
      spent += COST_PER_REPLY_USD;
      entry.replays.push({ text, error: failure, injectedMatches, souvenirs: turn.souvenirIds, measure: measureReply(text, turn.userMessage, previous) });
      log(`    p${pass} · ${entry.replays.at(-1)!.measure.words} mots${failure ? ` · ✖ ${failure}` : ""}`);
    }
    replayed.push(entry);
  }

  let costUsd: number | null = null;
  if (!dryRun) {
    const readActual = async () => {
      const { data, error: usageError } = await supabase.from("llm_usage").select("cost_usd,status")
        .gte("created_at", startedAt).in("feature_key", [...EVAL_COST_FEATURE_KEYS]).is("session_id", null);
      if (usageError) throw new Error(usageError.message);
      return sumUsageCost(data ?? []);
    };
    let actual = await readActual().catch(() => null);
    for (let waited = 0; actual && actual.pendingCalls > 0 && waited < 60_000; waited += 10_000) {
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      actual = await readActual().catch(() => actual);
    }
    costUsd = actual?.usd ?? spent;
  }
  await evalSession.close();

  const date = new Date().toISOString().slice(0, 10);
  const report: CallReplayReport = {
    session: call.id, env, startedAt: call.started_at, playEnv: env, codeSha: codeSha(), date, dryRun,
    costUsd, estimateUsd: estimate, differences, turns: replayed,
  };
  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const rawFile = path.join(outDir, `replay-call-${call.id.slice(0, 8)}-${new Date().toISOString().replace(/[:.]/g, "-")}${dryRun ? "-simulation" : ""}.json`);
  writeFileSync(rawFile, `${JSON.stringify({ version: CALL_REPLAY_VERSION, ...report }, null, 2)}\n`, "utf8");
  log(`✓ Sortie brute : ${path.relative(process.cwd(), rawFile)}`);
  const markdown = formatCallReplayReport(report);
  process.stdout.write(markdown);
  const reportArg = args.get("report");
  if (reportArg !== "none") {
    let target = path.resolve(process.cwd(), reportArg ?? `docs/eval/replay_call_${date.replace(/-/g, "")}_${call.id.slice(0, 8)}${dryRun ? "_simulation" : ""}.md`);
    for (let index = 2; !reportArg && existsSync(target); index += 1) target = target.replace(/(?:_\d+)?\.md$/, `_${index}.md`);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, markdown, "utf8");
    log(`✓ Rapport : ${path.relative(process.cwd(), target)}`);
  }
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
