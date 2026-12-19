/**
 * One paid reading by the naturalness judge, shared by the real calls (`naturalness.ts`),
 * its calibration (`naturalnessCalibrate.ts`) and the models' quality bench (`speechQuality.ts`).
 * Import after `./session`.
 */
import { buildNaturalnessJudgePrompt, parseNaturalnessJudgeResponse, type NaturalnessTranscript, type NaturalnessVerdict } from "@/services/evalJudgeNaturalness";
import { buildPairPrompt, pairPoints, parsePairReading, type NaturalnessPair, type PairReading } from "@/services/naturalnessPairs";

const CHARS_PER_TOKEN = 3.6;
/** Claude Sonnet 5.5 on OpenRouter (19 December 2026), USD per token. */
const PRICE = { input: 2 / 1e6, output: 10 / 1e6 };
/** Notes, reasons and the thinking the model cannot turn off. */
const OUTPUT_TOKENS_ESTIMATE = 1500;
const MAX_TOKENS = 4000;

/** Announced cost of one reading, used until the billed one is known. */
export const judgePromptCost = (prompt: string) => (prompt.length / CHARS_PER_TOKEN) * PRICE.input + OUTPUT_TOKENS_ESTIMATE * PRICE.output;

export async function judgeText(prompt: string, model: string): Promise<{ content: string; costUsd: number; finishReason: string | null }> {
  const [{ callLLMWithUsage }, { withRateLimitRetry }, { EVAL_FEATURE_KEY }] = await Promise.all([
    import("@/services/openRouterLLM"), import("@/services/evalJudgeRunner"), import("@/services/evalJudgePipeline"),
  ]);
  const result = await withRateLimitRetry(() => callLLMWithUsage([{ role: "user", content: prompt }], {
    model, max_tokens: MAX_TOKENS, reasoning: false, reasoningEffort: "low", feature_key: EVAL_FEATURE_KEY, timeoutMs: 60_000,
  }), new AbortController().signal, {});
  const reported = (result.usage as { cost?: unknown } | null)?.cost;
  return { content: result.content, costUsd: typeof reported === "number" ? reported : judgePromptCost(prompt), finishReason: result.finishReason ?? null };
}

export interface NaturalnessReading { verdict: NaturalnessVerdict | null; costUsd: number; error?: string }

export async function readNaturalness(transcript: NaturalnessTranscript, model: string, focus: number[] = []): Promise<NaturalnessReading> {
  try {
    const result = await judgeText(buildNaturalnessJudgePrompt(transcript, focus), model);
    const verdict = parseNaturalnessJudgeResponse(result.content, transcript);
    return { verdict, costUsd: result.costUsd, ...(verdict ? {} : { error: `illisible (${result.finishReason ?? "?"})` }) };
  } catch (error) {
    return { verdict: null, costUsd: 0, error: error instanceof Error ? error.message.slice(0, 300) : String(error) };
  }
}

export interface PairResult { id: string; points: number | null; readings: Array<PairReading | null>; costUsd: number; errors: string[] }

/** Announced cost of a pair, both orders: a short answer, but the model still thinks. */
export const pairCost = (pair: NaturalnessPair) => 2 * ((buildPairPrompt(pair, false).length / CHARS_PER_TOKEN) * PRICE.input + 350 * PRICE.output);

/** Both orders of every pair, four readings at a time (the shared gate still bounds the calls per minute). */
export async function readPairs(pairs: NaturalnessPair[], model: string, capUsd: number, onPair?: (result: PairResult) => void): Promise<{ results: PairResult[]; costUsd: number; stopped: boolean }> {
  const results: PairResult[] = new Array(pairs.length);
  let next = 0;
  let spent = 0;
  let stopped = false;
  const worker = async () => {
    while (next < pairs.length) {
      if (spent + 4 * pairCost(pairs[next]) > capUsd) { stopped = true; return; }
      const index = next++;
      const pair = pairs[index];
      const result: PairResult = { id: pair.id, points: null, readings: [], costUsd: 0, errors: [] };
      for (const swapped of [false, true]) {
        try {
          const answer = await judgeText(buildPairPrompt(pair, swapped), model);
          result.costUsd += answer.costUsd;
          const reading = parsePairReading(answer.content);
          if (!reading) result.errors.push(`illisible (${answer.finishReason ?? "?"})`);
          result.readings.push(reading);
        } catch (error) { result.errors.push(error instanceof Error ? error.message.slice(0, 200) : String(error)); result.readings.push(null); }
      }
      spent += result.costUsd;
      result.points = pairPoints(result.readings[0], result.readings[1]);
      results[index] = result;
      onPair?.(result);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return { results: results.filter(Boolean), costUsd: spent, stopped };
}
