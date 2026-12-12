import { describe, expect, it } from "vitest";
import {
  buildCinematicsCorpus, cinematicsMeasures, estimateBenchCostUsd, locateExchange, targetStage, variety,
  type BenchCorpus, type BenchRow, type BenchSessionInput,
} from "@/services/cinematicsBench";
import type { FeedbackRecord } from "@/services/cinematicFeedbackBoard";

const SESSION = "11111111-aaaa-bbbb-cccc-000000000001";
const session: BenchSessionInput = { id: SESSION, environment: "sandbox-ulrich", character: "max", turns: 4, plays: [] };
let sequence = 0;
function row(patch: Partial<FeedbackRecord>): FeedbackRecord {
  sequence += 1;
  return {
    id: `row-${sequence}`, session_id: SESSION, turn_index: 1, video_id: null, source: "live", kind: "rating", score: null,
    video_position_ms: null, user_excerpt: "question", reply_excerpt: "réplique", comment_text: null, structured: null,
    created_at: `2026-12-11T10:00:${String(sequence).padStart(2, "0")}Z`, ...patch,
  };
}
const build = (rows: FeedbackRecord[], annotations = {}) => buildCinematicsCorpus({ rows, sessions: [session], annotations, builtAt: "now" });

describe("buildCinematicsCorpus", () => {
  it("labels 4-5 as expected, 0-1 as to avoid, and leaves 2-3 unlabelled", () => {
    const corpus = build([
      row({ turn_index: 1, video_id: "good", score: 5 }),
      row({ turn_index: 2, video_id: "bad", score: 0 }),
      row({ turn_index: 3, video_id: "meh", score: 3 }),
    ]);
    expect(corpus.cases.map((item) => [item.turn, item.expected, item.avoid])).toEqual([
      [1, ["good"], []], [2, [], ["bad"]], [3, [], []], [4, [], []],
    ]);
    expect(corpus.cases[3].replyExcerpt).toBeUndefined();
  });

  it("keeps one score per showing: the latest tap wins", () => {
    const corpus = build([
      row({ video_id: "v", score: 5 }),
      row({ video_id: "v", score: 1, source: "admin", turn_index: 1 }),
    ]);
    expect(corpus.cases[0]).toMatchObject({ expected: [], avoid: ["v"] });
  });

  it("reads a missed moment with its annotation, « any » without one", () => {
    const named = row({ kind: "missed", turn_index: 2 });
    const plain = row({ kind: "missed", turn_index: 3 });
    const corpus = build([named, plain], { [named.id]: { missed: "named", expectedVideoIds: ["v"], why: "dite", labelledBy: "agent" } });
    expect(corpus.cases[1].missed).toMatchObject({ missed: "named", expectedVideoIds: ["v"], feedbackId: named.id });
    expect(corpus.cases[2].missed).toMatchObject({ missed: "any", labelledBy: "default" });
    expect(corpus.feedback).toEqual({ rows: 2, ratings: 0, comments: 0, missed: 2, validated: 0 });
  });
});

describe("locateExchange", () => {
  const log = [
    { role: "max", content: "Allô" },
    { role: "user", content: "Un" },
    { role: "max", content: "Coupé", delivery: { generated: "Coupé avant la fin" } },
    { role: "user", content: "Deux" },
    { role: "max", content: "Le thermos, je l’ai trouvé." },
  ];

  it("returns the n-th player line with the whole generated reply", () => {
    expect(locateExchange(log, 1)).toMatchObject({ userText: "Un", replyText: "Coupé avant la fin" });
    expect(locateExchange(log, 1)!.history).toHaveLength(3);
    expect(locateExchange(log, 3)).toBeNull();
  });

  it("reads the souvenirs the call sent with the reply", () => {
    const traced = [
      { role: "user", content: "Le thermos ?" },
      { role: "max", content: "Dans la voiture.", pipeline: { prompt: { souvenirRefs: ["max:J-4.10", "emma:J-4.09"] } } },
    ];
    expect(locateExchange(traced, 1)!.souvenirRefs).toEqual(["max:J-4.10", "emma:J-4.09"]);
    expect(locateExchange(log, 1)!.souvenirRefs).toEqual([]);
  });

  it("prefers the stored excerpt when the turn number does not match", () => {
    expect(locateExchange(log, 1, "Le thermos, je l’ai…")).toMatchObject({ userText: "Deux" });
    expect(locateExchange(log, 1, "Jamais dit")).toBeNull();
  });
});

describe("measures", () => {
  const corpus: BenchCorpus = build([
    row({ turn_index: 1, video_id: "good", score: 4 }),
    row({ turn_index: 2, video_id: "bad", score: 0 }),
    row({ id: "named", kind: "missed", turn_index: 3 }),
  ], { named: { missed: "named", expectedVideoIds: ["wanted"], why: "dite", labelledBy: "agent" } });
  const bench = (turn: number, picked: string | null, layer: BenchRow["layer"] = "selector"): BenchRow =>
    ({ caseId: corpus.cases[turn - 1].id, layer, run: 0, status: picked ? "selected" : "none", picked, latencyMs: picked ? 1000 * turn : null });

  it("counts accuracy, false positives and missed moments per layer", () => {
    const measures = cinematicsMeasures(corpus, [
      bench(1, "good"), bench(2, "bad"), bench(3, "other"), bench(4, null), bench(1, null, "pipeline"),
    ], "selector");
    expect(measures.accuracy).toEqual({ hits: 1, total: 1, rate: 1 });
    expect(measures.falsePositive).toEqual({ hits: 1, total: 1, rate: 1 });
    expect(measures.missedNamedExact).toEqual({ hits: 0, total: 1, rate: 0 });
    expect(measures.missedNamedAny.hits).toBe(1);
    expect(measures.missedAny.rate).toBeNull();
    expect(measures.shown).toEqual({ hits: 3, total: 4, rate: 0.75 });
    expect(measures.latencyMs).toEqual({ p50: 2000, p90: 3000, max: 3000 });
  });

  it("counts the souvenir turns that show their cinematic", () => {
    const coverable = new Map([[corpus.cases[0].id, ["good"]], [corpus.cases[1].id, ["wanted"]]]);
    const measures = cinematicsMeasures(corpus, [
      { ...bench(1, "good"), link: "souvenir" }, bench(2, "bad"), bench(3, null),
    ], "selector", coverable);
    expect(measures.souvenirCovered).toEqual({ hits: 1, total: 2, rate: 0.5 });
    expect(measures.souvenirLinks).toBe(1);
  });

  it("measures variety as distinct videos and the share of the top 3", () => {
    expect(variety(["a", "a", "a", "b", "c", "d"])).toMatchObject({ picks: 6, distinct: 4, top3Share: 5 / 6 });
    expect(variety([])).toMatchObject({ distinct: 0, top3Share: null });
  });

  it("names the first filter that stops an expected video", () => {
    const open = { forCharacter: true, alreadyPlayed: false, guardReason: null, inPrompt: true };
    expect(targetStage(open)).toBe("selector");
    expect(targetStage({ ...open, forCharacter: false })).toBe("not_for_character");
    expect(targetStage({ ...open, guardReason: "cinematic_cooldown" })).toBe("guard");
    expect(targetStage({ ...open, guardReason: "cinematic_cooldown" })).toBe("guard");
    expect(targetStage({ ...open, inPrompt: false })).toBe("outside_prompt");
  });

  it("estimates the cost from the prompt size, per run", () => {
    expect(estimateBenchCostUsd([4_000_000], 2, { input: 0.2, output: 1.2 }, 0)).toBeCloseTo(0.4);
  });
});
