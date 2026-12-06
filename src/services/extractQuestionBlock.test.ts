import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractQuestionBlock } from "@/services/extractSelection";

const corpus = JSON.parse(readFileSync("docs/eval/extraits_selection_corpus.json", "utf8")) as Array<{ id: string; user: string; expect: string[] }>;

describe("extractQuestionBlock", () => {
  it("holds extracts on a question about the character's feeling", () => {
    for (const text of ["Ouais, puis qu'est-ce que ça te fait", "Tu te sens comment ?", "Qu'est-ce que tu ressens ?", "How do you feel?"]) {
      expect(extractQuestionBlock(text), text).toBe("extract_feeling_question");
    }
  });

  it("holds extracts when the question only asks who a first name is", () => {
    for (const text of ["C'est qui Peter", "Et c’est qui Peter ?", "Qui est Peter ?", "Peter, c'est qui ?"]) {
      expect(extractQuestionBlock(text), text).toBe("extract_identity_question");
    }
  });

  it("leaves the extracts offered otherwise", () => {
    for (const text of [
      "Comment ça Peter est mort C'est qui Peter",
      "C'est qui l'homme sous l'abri ?",
      "Ça te fait penser à quoi, ce chalet ?",
      "Raconte-moi comment tu te sens et ce qui s'est passé à l'hôtel",
      "Salut, ça va ?",
    ]) expect(extractQuestionBlock(text), text).toBeNull();
  });

  it("only touches the two open cases of the labelled corpus, never an expected extract", () => {
    const blocked = corpus.filter((item) => extractQuestionBlock(item.user));
    expect(blocked.map((item) => item.id)).toEqual(["call-20261206-t4-peter", "call2-20261206-t9-ressenti"]);
    expect(blocked.every((item) => item.expect.length === 0)).toBe(true);
  });
});
