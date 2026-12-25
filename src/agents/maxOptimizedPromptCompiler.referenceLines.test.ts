import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/souvenirsSandboxRomed20261123.json";
import { buildOptimizedPromptAssembly, OPTIMIZED_V3_LIMITS, type OptimizedPromptInput } from "./maxOptimizedPromptCompiler";
import { SHEET_COMPRESSION_LEVELS } from "./sheetCompression";
import { EXAMPLES_TITLE, examplesBlock, insertExamples, type ReferenceRow } from "./referenceLines";
import type { CharacterPrompt } from "@/services/characterPromptService";

/** Reference lines lot 4. Every line here is invented: the real ones never enter this public repository. */
const sheets = fixture.characters as unknown as Record<"max" | "emma", CharacterPrompt>;
const turns = fixture.turns as Array<{ character: "max" | "emma"; question: string; candidates: Array<{ id: string; content: string }> }>;

/** Long enough to fill the room of the trial (4131 characters at most). */
const rows = (character: ReferenceRow["character"], extra = ""): ReferenceRow[] => Array.from({ length: 9 }, (_, index) => ({
  character, question: `Question inventée ${index + 1} ?`,
  reply: `1. Ben… la réponse inventée numéro ${index + 1}, ${"dite avec des mots simples, ".repeat(11)}voilà. ${extra}\n2. Une autre version, jamais montrée.`,
}));

function input(turn: (typeof turns)[number], overrides: Partial<OptimizedPromptInput> = {}): OptimizedPromptInput {
  const sheet = sheets[turn.character];
  return {
    character: sheet, characterName: sheet.name ?? turn.character, userMessage: turn.question, historyChars: 1_200,
    identityInvariant: "Tu es ce personnage.", userRole: "Bénévole d'une cellule d'écoute.",
    temporalContext: "Milieu de l'appel.", experienceFrame: "Tu réponds à un appel. ".repeat(20).trim(),
    relationshipDirective: "Palier : confiance prudente. ".repeat(30).trim(),
    sessionSummary: "Le joueur a demandé des nouvelles, puis a parlé du chalet. ".repeat(12).trim(),
    alreadySaid: "« Je l'ai déjà dit. »",
    ragCandidates: turn.candidates.map((candidate, index) => ({ id: candidate.id, content: candidate.content, rank: index + 1 })),
    ...overrides,
  };
}
const blockOf = (turn: (typeof turns)[number], extra?: string) => {
  const character = turn.character === "max" ? "Max" as const : "Emma" as const;
  return examplesBlock(rows(character, extra), character, "fixed", null)!;
};

describe("reference lines in the optimized_v3 prompt", () => {
  it("sends today's prompt, to the character, without any line", () => {
    for (const turn of turns) {
      const today = buildOptimizedPromptAssembly(input(turn));
      for (const referenceLines of [undefined, ""]) expect(buildOptimizedPromptAssembly(input(turn, { referenceLines }))).toEqual(today);
      expect(today.finalSystemPrompt).not.toContain(EXAMPLES_TITLE);
      expect(today.budget?.sections.some(({ key }) => key === "reference_lines")).toBe(false);
    }
  });

  it("adds the text of the trial at the place of the trial, and changes nothing else, whatever the length of the call", () => {
    const levels = SHEET_COMPRESSION_LEVELS;
    for (const turn of turns) for (const sheetCompression of levels) {
      const block = blockOf(turn);
      expect(block.length).toBeGreaterThan(3_500);
      const limit = OPTIMIZED_V3_LIMITS.generatedContextChars;
      let compared = 0;
      for (const historyChars of [0, 1_200, limit / 4, limit / 2, (limit * 3) / 4]) {
        let without;
        // A call too long for the sheet is refused today; it must be refused in the same way with the lines.
        try { without = buildOptimizedPromptAssembly(input(turn, { historyChars, sheetCompression })); } catch (error) {
          expect(() => buildOptimizedPromptAssembly(input(turn, { historyChars, sheetCompression, referenceLines: block }))).toThrow((error as Error).message);
          continue;
        }
        compared += 1;
        const shown = buildOptimizedPromptAssembly(input(turn, { historyChars, sheetCompression, referenceLines: block }));
        expect(shown.finalSystemPrompt.replace(`\n\n${block}`, "")).toBe(without.finalSystemPrompt);
        // In an extreme call the frame itself no longer fits: the trial had no such turn, and no place to compare.
        if (without.injectedSections.some(({ key }) => key === "experience_frame")) expect(shown.finalSystemPrompt).toBe(insertExamples(without.finalSystemPrompt, block));
        expect(shown.budget?.sentRagIds).toEqual(without.budget?.sentRagIds);
        expect(shown.budget?.sections.filter(({ key }) => key !== "reference_lines")).toEqual(without.budget?.sections);
        expect(shown.budget?.limitChars).toBe(without.budget!.limitChars + block.length + 2);
        expect(shown.budget?.withinBudget).toBe(without.budget?.withinBudget);
      }
      expect(compared).toBeGreaterThan(1);
    }
  });

  it("keeps a souvenir, a memory and a summary that tell the same thing as a line", () => {
    const turn = turns.find((item) => item.candidates.length > 0)!;
    const same = turn.candidates[0].content.slice(0, 400).replace(/\s+/g, " ");
    const extra = { sessionSummary: same };
    const block = blockOf(turn, same);
    const without = buildOptimizedPromptAssembly(input(turn, extra));
    expect(buildOptimizedPromptAssembly(input(turn, { ...extra, referenceLines: block })).finalSystemPrompt).toBe(insertExamples(without.finalSystemPrompt, block));
  });

  it("names the section in the trace, with its size", () => {
    const block = blockOf(turns[0]);
    const trace = buildOptimizedPromptAssembly(input(turns[0], { referenceLines: block }));
    expect(trace.budget?.sections.find(({ key }) => key === "reference_lines")).toMatchObject({ title: EXAMPLES_TITLE, included: true, truncated: false, chars: block.length + 2 });
    expect(trace.injectedSections.map(({ key }) => key).slice(0, 3)).toEqual(["character_core", "reference_lines", "experience_frame"]);
  });
});
