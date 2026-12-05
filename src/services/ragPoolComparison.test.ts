import { describe, expect, it } from "vitest";
import { diffPools, estimateRerankTokens, expectedRank, percentile, queryContext, souvenirLabel, type PoolMatch, type PoolRun } from "./ragPoolComparison";
import { interleaveMatches } from "./ragQueryFusion";

const souvenir = (id: string, code: string, similarity: number, rank: number): PoolMatch => ({
  id,
  similarity,
  retrieval_rank: rank,
  content: `Personnage : Max\n\n### SOUVENIR MAX ${code} / hôtel / nuit — Titre ${code}\nTexte.`,
});
const run = (matches: PoolMatch[]): PoolRun => ({ matches, pool: matches, serverMs: 1, rerankMs: 1, rerankUsed: true });

describe("ragPoolComparison", () => {
  it("reads the reference and title of a souvenir heading", () => {
    expect(souvenirLabel(souvenir("a", "J-2.08", 0.5, 1).content)).toEqual({ ref: "max:J-2.08", title: "Titre J-2.08" });
    expect(souvenirLabel("Texte sans titre")).toEqual({ ref: "(sans référence)", title: "Texte sans titre" });
  });

  it("lists what a wider pool adds and drops", () => {
    const kept = souvenir("a", "J-1.01", 0.6, 1);
    const diff = diffPools(run([kept, souvenir("b", "J-1.02", 0.4, 2)]), run([souvenir("c", "J-2.08", 0.79, 25), kept]));
    expect(diff.added).toEqual([{ ref: "max:J-2.08", title: "Titre J-2.08", score: 0.79, vectorRank: 25 }]);
    expect(diff.dropped.map((item) => item.ref)).toEqual(["max:J-1.02"]);
    expect(diff.firstChanged).toBe(true);
  });

  it("computes percentiles over known durations only", () => {
    expect(percentile([null, 30, 10, 20], 0.5)).toBe(20);
    expect(percentile([30, 10, 20], 0.9)).toBe(30);
    expect(percentile([null], 0.5)).toBeNull();
  });

  it("counts the query once per reranked document", () => {
    const pool = [{ id: "a", similarity: 1, content: "x".repeat(60) }, { id: "b", similarity: 1, content: "x".repeat(60) }];
    expect(estimateRerankTokens(10, pool)).toBe(40);
  });

  it("builds the recent context of each search variant", () => {
    const recent = [
      { role: "user", content: "Et l'hôtel ?" },
      { role: "max", content: "Une longue réplique." },
    ];
    expect(queryContext("actuel", recent)).toBe("Et l'hôtel ? Une longue réplique.");
    expect(queryContext("question", recent)).toBe("");
    expect(queryContext("joueur", recent)).toBe("Et l'hôtel ?");
    expect(queryContext("joueur", [])).toBe("");
  });

  it("alternates two results without repeating a souvenir", () => {
    const ids = (list: { id: string }[]) => list.map((item) => item.id);
    expect(ids(interleaveMatches([{ id: "a" }, { id: "b" }], [{ id: "a" }, { id: "c" }, { id: "d" }], 4))).toEqual(["a", "b", "c", "d"]);
  });

  it("ranks the best expected souvenir", () => {
    const matches = [souvenir("a", "J-1.02", 0.6, 1), souvenir("b", "J-2.08", 0.5, 2)];
    expect(expectedRank(matches, ["max:J-2.08"])).toBe(2);
    expect(expectedRank(matches, ["max:J-9.99"])).toBeNull();
  });
});
