import { describe, expect, it } from "vitest";
import type { WrittenCharacter } from "@/services/characterSettings";
import type { CallLine } from "./replyTics";
import { buildNaturalnessJudgePrompt, buildNaturalnessTranscript, naturalnessScore, parseNaturalnessJudgeResponse, summarizeNaturalness } from "./evalJudgeNaturalness";

const line = (character: WrittenCharacter, text: string, question = "", kind: CallLine["kind"] = "reply"): CallLine =>
  ({ character, text, question, kind, turn: 1, timestamp: 0 });
const both = buildNaturalnessTranscript([line("max", "Allô.", "", "opening"), line("max", "Bof.", "Ça va ?"), line("emma", "Non.", "Et toi ?")]);
const notes = { sounds_human: 4, surprises: 2, own_viewpoint: 3, distinct_voice: 1 };

describe("evalJudgeNaturalness", () => {
  it("numbers the replies and leaves the openings out", () => {
    expect(both.text.split("\n")).toEqual(["(ouverture fixe, ne pas noter) MAX : Allô.", "JOUEUR : Ça va ?", "[R1] MAX : Bof.", "JOUEUR : Et toi ?", "[R2] EMMA : Non."]);
    expect(both.characters).toEqual(["max", "emma"]);
  });

  it("asks for the distinct voice only when both characters speak", () => {
    const alone = buildNaturalnessTranscript([line("emma", "Non.")]);
    expect(buildNaturalnessJudgePrompt(both)).toContain('"max": {');
    expect(buildNaturalnessJudgePrompt(alone)).toContain('"distinct_voice": null');
    expect(buildNaturalnessJudgePrompt(alone)).not.toContain('"max": {');
    const verdict = parseNaturalnessJudgeResponse(JSON.stringify({ scores: { emma: notes } }), alone);
    expect(verdict?.scores).toEqual({ emma: { ...notes, distinct_voice: null } });
    expect(naturalnessScore(verdict!.scores.emma!)).toBe(3);
  });

  it("reads notes and replies, unknown or contested replies dropped", () => {
    const verdict = parseNaturalnessJudgeResponse(`Voici : ${JSON.stringify({
      scores: { max: { ...notes, surprises: 9 }, emma: notes },
      good: [{ reply: "R1", reason: "sec" }, { reply: "R2" }, { reply: "R7" }], bad: [{ reply: "R2", reason: "plat" }], rationale: "ok",
    })}`, both)!;
    expect(verdict.scores.max?.surprises).toBe(5);
    expect(verdict.replies).toEqual([{ reply: 1, good: true, reason: "sec" }]);
  });

  it("asks a verdict on given replies and reads it apart", () => {
    expect(buildNaturalnessJudgePrompt(both)).not.toContain("verdicts");
    expect(buildNaturalnessJudgePrompt(both, [2])).toContain("ton avis sur R2 :");
    const verdict = parseNaturalnessJudgeResponse(JSON.stringify({
      scores: { max: notes, emma: notes }, verdicts: [{ reply: "R2", good: true, reason: "sec" }, { reply: "R1", good: "oui" }, { reply: "R9", good: false }],
    }), both)!;
    expect(verdict.focus).toEqual([{ reply: 2, good: true, reason: "sec" }]);
    expect(verdict.replies).toEqual([]);
  });

  it("refuses an unreadable or incomplete answer instead of scoring 0", () => {
    expect(parseNaturalnessJudgeResponse("désolé", both)).toBeNull();
    expect(parseNaturalnessJudgeResponse(JSON.stringify({ scores: { max: notes } }), both)).toBeNull();
    expect(parseNaturalnessJudgeResponse(JSON.stringify({ scores: { max: notes, emma: { ...notes, surprises: null } } }), both)).toBeNull();
  });

  it("averages per character", () => {
    const [max, emma] = summarizeNaturalness([{ scores: { max: notes } }, { scores: { max: { ...notes, sounds_human: 2, distinct_voice: null } } }]);
    expect(max).toMatchObject({ conversations: 2, means: { sounds_human: 3, distinct_voice: 1 } });
    expect(emma).toMatchObject({ conversations: 0, score: null });
  });
});
