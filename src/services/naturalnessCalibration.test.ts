import { describe, expect, it } from "vitest";
import { buildHumanControl, HUMAN_SCENES, readCalibration, sceneKey, transcriptionLines } from "./naturalnessCalibration";

// Invented lines: the film's text stays out of this public repository.
const voices = (count: number) => Array.from({ length: count }, (_, index) => `Voix 1 : ligne ${index + 1}`).join("\n");
const bed = HUMAN_SCENES.find((scene) => scene.speakers === "EMEM")!;

describe("naturalnessCalibration", () => {
  it("reads spoken lines only, an unlabelled line continuing the previous one", () => {
    expect(transcriptionLines("Voix 1 : un\nsuite\n\nVoix 2 : deux\n[AUCUNE PAROLE]00:20")).toEqual(["un suite", "deux"]);
  });

  it("gives one character's replies, the other voices as questions", () => {
    const { lines, missing } = buildHumanControl("max", new Map([[sceneKey(bed.title), voices(4)]]));
    expect(lines.map(({ question, text }) => [question, text])).toEqual([["ligne 1", "ligne 2"], ["ligne 3", "ligne 4"]]);
    expect(missing).not.toContain(bed.title);
  });

  it("leaves out a scene whose transcription no longer matches its speakers", () => {
    const { lines, missing } = buildHumanControl("emma", new Map([[sceneKey(bed.title), voices(5)]]));
    expect(lines).toEqual([]);
    expect(missing).toContain(bed.title);
  });

  it("finds a title typed with decomposed accents or doubled spaces", () => {
    expect(sceneKey("Le  père ".normalize("NFD"))).toBe(sceneKey("le père"));
  });

  it("trusts the judge only when nothing is lost and the film stands clearly above", () => {
    const base = { verdicts: [{ id: 1, human: true, judge: true }, { id: 2, human: true, judge: true }], previouslyAgreed: [1], humanScores: [4, 3.5], callScores: [2, 2.5] };
    expect(readCalibration(base)).toMatchObject({ agreements: 2, lost: [], settled: [2], separates: true, trusted: true });
    expect(readCalibration({ ...base, humanScores: [4, 2.4] })).toMatchObject({ separates: false, trusted: false });
    expect(readCalibration({ ...base, verdicts: [{ id: 1, human: true, judge: null }, base.verdicts[1]] })).toMatchObject({ lost: [1], trusted: false });
  });
});
