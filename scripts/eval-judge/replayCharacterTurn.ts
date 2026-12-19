/**
 * One frozen character turn through the live chain (`processPRD4Turn`, current
 * code and sheet), shared by the call replay (S1 lot 1) and the conversation
 * bench (S1 lot 2). No session, so the evaluation overrides apply: souvenirs
 * frozen (no new search), memory, published configuration, speech snapshot and
 * summary as recorded, and the GM is never called after the reply.
 *
 * Import after `./session` (the bootstrap must run before any app module).
 */
import type { ConversationMessage, ExperienceDirectorConfig, GmInjectedToCharacter } from "@/types";
import type { ConversationMemoryV1 } from "@/types/conversationMemory";
import type { RAGMatch } from "@/services/ragService";
import type { BenchFile, BenchScenario } from "@/services/conversationBench";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bookCharacterTurn, codeSha, log } from "./session";

export interface FrozenCharacterTurn {
  character: "max" | "emma";
  turn: number;
  history: ConversationMessage[];
  userMessage: string;
  hasSeenFilm: string | null;
  userPostureRaw: string | null;
  timeElapsedSeconds: number;
  injected: GmInjectedToCharacter;
  characterStateUsed: Record<string, number> | null;
  memory: ConversationMemoryV1;
  matches: RAGMatch[];
  director: { versionId: string | null; config: ExperienceDirectorConfig | null } | null;
  snapshot: { rugosite?: number; settings_version?: string; environment_id?: string; state_profile?: unknown } | null | undefined;
  recentSpeechStates: Array<string | null>;
  summary: { summary: string; lastTurn: number } | null;
  env: string;
}

/** A scenario of `benchScenarios.json` as the turn to replay (conversation bench, finalists bench). */
export function frozenFromScenario(scenario: BenchScenario, configs: BenchFile["configs"], env: string): FrozenCharacterTurn {
  const config = scenario.directorVersionId ? configs[scenario.directorVersionId] ?? null : null;
  return {
    character: scenario.character, turn: scenario.source.turn, history: scenario.history, userMessage: scenario.userMessage,
    hasSeenFilm: scenario.session.hasSeenFilm, userPostureRaw: scenario.session.userPostureRaw,
    timeElapsedSeconds: scenario.timeElapsedSeconds, injected: scenario.injected, characterStateUsed: scenario.characterStateUsed,
    memory: scenario.memory,
    matches: (scenario.souvenirs ?? []).map((souvenir) => ({
      id: souvenir.id, content: souvenir.content, source_table: souvenir.source_table, source_id: souvenir.source_id, character_id: souvenir.character_id, similarity: 1,
    }) as RAGMatch),
    director: config ? { versionId: scenario.directorVersionId, config } : null,
    snapshot: scenario.session.speechRuntime, recentSpeechStates: scenario.recentSpeechStates, summary: scenario.summary, env,
  };
}

export interface ReplayedCharacterReply {
  text: string;
  error: string | null;
  /** True when the GM text handed to the character is the recorded one (null when not reported). */
  injectedMatches: boolean | null;
}

type TurnInput = import("@/services/prd4Orchestrator").PRD4TurnInput;
type EvaluationOverrides = NonNullable<TurnInput["evaluationOverrides"]>;

/**
 * Facts bench F1: what a variant changes on top of the frozen turn. `freshSearch` runs a new souvenir search instead
 * of the recorded souvenirs; `overrides` are merged last (sessionless evaluation overrides only).
 */
export interface ReplayVariantOptions {
  freshSearch?: boolean;
  overrides?: Partial<EvaluationOverrides>;
}

async function turnInput(turn: FrozenCharacterTurn, characterContext: unknown,
  onCharacterInput?: EvaluationOverrides["onCharacterInput"], variant?: ReplayVariantOptions): Promise<TurnInput> {
  const [pipeline, { normalizeStateProfile }, { getSheetCompressionSettings, sheetCompressionFor }] = await Promise.all([
    import("@/services/evalJudgePipeline"),
    import("@/services/characterState"),
    import("@/services/characterSheetCompression"),
  ]);
  const { snapshot } = turn;
  return {
    sessionId: null, conversationHistory: turn.history, userMessage: turn.userMessage, userRole: null,
    hasSeenFilm: turn.hasSeenFilm, userPostureRaw: turn.userPostureRaw,
    timeElapsedSeconds: turn.timeElapsedSeconds, characterContext: characterContext as never, turnIndex: turn.turn,
    gmGuidanceParts: turn.injected.text ? [{ kind: "gm_advice", text: turn.injected.text }] : [],
    gmTopicsCovered: turn.injected.topicsCovered, gmSpeechState: turn.injected.speechState,
    characterStateLogged: turn.characterStateUsed as never,
    sheetCompression: sheetCompressionFor(getSheetCompressionSettings(), turn.character),
    evaluationOverrides: {
      featureKey: pipeline.EVAL_FEATURE_KEY,
      conversationMemory: turn.memory,
      ...(variant?.freshSearch ? {} : { frozenRagMatches: turn.matches }),
      ...(turn.director ? { directorRuntime: turn.director } : {}),
      ...(snapshot ? { speechRuntime: { rugosite: snapshot.rugosite ?? 0, settingsVersion: snapshot.settings_version ?? "", environmentId: snapshot.environment_id ?? turn.env, recentStates: turn.recentSpeechStates } } : {}),
      ...(snapshot && "state_profile" in snapshot ? { stateProfile: normalizeStateProfile(snapshot.state_profile) } : {}),
      sessionSummary: turn.summary,
      skipPostTurn: true,
      ...(onCharacterInput ? { onCharacterInput } : {}),
      ...(variant?.overrides ?? {}),
    },
  };
}

class InputsCaptured extends Error {}

/**
 * What the character's prompt of this turn is built from (S4 proof of identity), without calling the model:
 * the turn stops once its inputs are built. Free. JSON-safe (functions and undefined dropped).
 */
export async function captureCharacterInputs(turn: FrozenCharacterTurn, characterContext: unknown): Promise<{ inputs: unknown; error: string | null }> {
  const { processPRD4Turn } = await import("@/services/prd4Orchestrator");
  let captured: unknown = null;
  try {
    await processPRD4Turn(await turnInput(turn, characterContext, (inputs) => {
      captured = JSON.parse(JSON.stringify(inputs));
      throw new InputsCaptured();
    }));
    return { inputs: null, error: "le tour n'a pas atteint la construction du prompt" };
  } catch (caught) {
    if (caught instanceof InputsCaptured) return { inputs: captured, error: null };
    return { inputs: null, error: caught instanceof Error ? caught.message : String(caught) };
  }
}

export async function replayCharacterTurn(turn: FrozenCharacterTurn, characterContext: unknown, variant?: ReplayVariantOptions): Promise<ReplayedCharacterReply> {
  const { processPRD4Turn } = await import("@/services/prd4Orchestrator");
  let text = "";
  let failure: string | null = null;
  let injectedMatches: boolean | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const input = await turnInput(turn, characterContext, undefined, variant);
      await bookCharacterTurn();
      const result = await processPRD4Turn(input);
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
  return { text, error: failure, injectedMatches };
}

export interface CapturedInputs { key: string; inputs: unknown; error: string | null }

/** Writes the captured inputs of a run (`--inputs-only`) and returns the file, to compare before / after. */
export function writeCapturedInputs(outDir: string, name: string, captured: CapturedInputs[]): string {
  mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `prompt-inputs-${name}-${codeSha()?.slice(0, 8) ?? "nosha"}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, `${JSON.stringify({ codeSha: codeSha(), captured }, null, 2)}\n`, "utf8");
  return file;
}
