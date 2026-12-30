/**
 * Model comparison, lot 2 — what each model's replies to the same frozen turns are worth.
 *
 * Word-based variety measures on the runs of `eval:bench --candidate`, next to the written grid
 * and the pairs against the reference model (`naturalnessPairs.ts`). Pure module.
 */
import { aiFormulasOf, RUN_WORDS } from "./conversationVariety";
import { BENCH_JUDGE_CRITERIA, type BenchJudgeKey, type BenchReply, type BenchRun } from "./conversationBench";
import { ngrams } from "./replyTics";
import type { WrittenCharacter } from "@/services/characterSettings";

export interface ModelQuality {
  replies: number;
  errors: number;
  words: number | null;
  /** Grid of the bench, 0 to 2 each. */
  grid: Record<BenchJudgeKey, number | null>;
  /** Replies where the judge found a fact that counts, invented or contradicted (faithful = 0). */
  unfaithful: { count: number; total: number };
  /** Replies with at least one « IA » formula of the Bible. */
  aiFormula: { count: number; total: number };
  /** Replies taking back five words in a row of a reply already heard in the call. */
  repeatsCall: { count: number; total: number };
  /** Replies sharing five words in a row with this model's own answer to another question. */
  repeatsItself: { count: number; total: number };
}

const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
const shares = (a: Set<string>, b: Set<string>) => [...a].some((run) => b.has(run));

export function measureModelQuality(run: BenchRun, previousReplies: (scenarioId: string) => string[]): ModelQuality {
  const all = run.scenarios.flatMap((scenario) => scenario.runs.map((reply, pass) => ({ scenario, reply, pass })));
  const spoken = all.filter(({ reply }) => !reply.error && reply.text.trim())
    .map((item) => ({ ...item, runs: new Set(ngrams(item.reply.text, RUN_WORDS)) }));
  const judged = spoken.flatMap(({ reply }) => reply.judge ?? []);
  const rate = (hit: (item: typeof spoken[number]) => boolean) => ({ count: spoken.filter(hit).length, total: spoken.length });
  return {
    replies: all.length, errors: all.length - spoken.length,
    words: mean(spoken.map(({ reply }) => reply.measure.words)),
    grid: Object.fromEntries(Object.keys(BENCH_JUDGE_CRITERIA).map((key) => [key, mean(judged.map((verdict) => verdict[key as BenchJudgeKey]))])) as ModelQuality["grid"],
    unfaithful: { count: judged.filter((verdict) => verdict.faithful === 0).length, total: judged.length },
    aiFormula: rate(({ scenario, reply }) => aiFormulasOf(reply.text, scenario.question).length > 0),
    repeatsCall: rate(({ scenario, runs }) => previousReplies(scenario.id).some((text) => shares(runs, new Set(ngrams(text, RUN_WORDS))))),
    repeatsItself: rate((item) => spoken.some((other) => other.scenario.id !== item.scenario.id && other.pass === item.pass
      && other.scenario.character === item.scenario.character && shares(item.runs, other.runs))),
  };
}

export interface ReplyPair { id: string; scenario: string; character: WrittenCharacter; question: string; candidate: string; reference: string }

/** Same turn, same pass; a turn where either model failed is left out (failures are counted apart). */
export function pairRuns(candidate: BenchRun, reference: BenchRun): ReplyPair[] {
  const usable = (reply: BenchReply | undefined) => (reply && !reply.error && reply.text.trim() ? reply.text : null);
  return candidate.scenarios.flatMap((scenario) => {
    const other = reference.scenarios.find((item) => item.id === scenario.id);
    return scenario.runs.flatMap((reply, pass) => {
      const mine = usable(reply);
      const theirs = usable(other?.runs[pass]);
      return mine && theirs ? [{ id: `${scenario.id}#${pass + 1}`, scenario: scenario.id, character: scenario.character, question: scenario.question, candidate: mine, reference: theirs }] : [];
    });
  });
}
