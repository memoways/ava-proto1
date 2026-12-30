import { describe, expect, it } from "vitest";
import { buildExperienceFrame, experiencePathFromFilmAnswer, normalizeExperienceFrameConfig } from "@/services/experienceFrame";
import { normalizeDirectorConfig } from "@/services/experienceOrchestration";
import { DEFAULT_CALL_PRESENT_TEXT as CALL_PRESENT_INVARIANT } from "./experienceFrame";

const enabled = normalizeExperienceFrameConfig({ enabled: true });

describe("experienceFrame", () => {
  it("keeps editorial framing off by default when no film answer exists", () => {
    // Lot K1: the present of the call is factual context, shared whatever the editorial frame.
    expect(buildExperienceFrame({ config: undefined, filmAnswer: null })).toEqual({ enabled: false, path: null, prompt: CALL_PRESENT_INVARIANT });
    expect(buildExperienceFrame({ config: undefined, filmAnswer: null, callPresent: false })).toEqual({ enabled: false, path: null, prompt: "" });
  });

  it.each([ ["vu", "seen"], ["pas_vu", "unseen"] ] as const)("shares the %s answer even with editorial framing disabled", (filmAnswer, path) => {
    const frame = buildExperienceFrame({ config: undefined, filmAnswer });
    expect(frame.enabled).toBe(false);
    expect(frame.path).toBe(path);
    expect(frame.prompt).not.toBe("");
    expect(frame.prompt).not.toContain(enabled.frameText);
  });

  it("maps film answers to paths", () => {
    expect(experiencePathFromFilmAnswer("vu")).toBe("seen");
    expect(experiencePathFromFilmAnswer("rappel")).toBe("seen");
    expect(experiencePathFromFilmAnswer("pas_vu")).toBe("unseen");
    expect(experiencePathFromFilmAnswer(null)).toBeNull();
  });

  it("uses the seen exposure rule only for the seen path", () => {
    const seen = buildExperienceFrame({ config: { ...enabled, exposureSeen: "SEEN", exposureUnseen: "UNSEEN" }, filmAnswer: "vu" });
    expect(seen.prompt).toContain("SEEN");
    expect(seen.prompt).not.toContain("UNSEEN");
    const unseen = buildExperienceFrame({ config: { ...enabled, exposureSeen: "SEEN", exposureUnseen: "UNSEEN" }, filmAnswer: "pas_vu" });
    expect(unseen.prompt).toContain("UNSEEN");
  });

  it("switches posture text from the setting", () => {
    expect(buildExperienceFrame({ config: { ...enabled, posture: "open" }, filmAnswer: "vu" }).prompt).toContain("plutôt ouvert");
    expect(buildExperienceFrame({ config: enabled, filmAnswer: "vu" }).prompt).toContain("pudique");
  });

  it("lists known player facts so they are not asked again", () => {
    const frame = buildExperienceFrame({ config: enabled, filmAnswer: "vu", knownAboutPlayer: ["prénom : Lina", ""] });
    expect(frame.prompt).toContain("prénom : Lina");
  });

  it("no longer carries a handoff instruction: the rule is fixed in the character prompt", () => {
    const prompt = buildExperienceFrame({ config: enabled, filmAnswer: "vu" }).prompt;
    expect(prompt).not.toContain("Ne renvoie jamais");
    expect(prompt).not.toMatch(/passer la ligne|transf[ée]rer l.appel/i);
  });
});

describe("active characters", () => {
  it("defaults to every active character of the registry and ignores unknown ones", () => {
    expect(normalizeDirectorConfig({}).activeCharacters).toEqual(["max", "emma"]);
    expect(normalizeDirectorConfig({ activeCharacters: ["emma", "ava", "leo", "mona"] }).activeCharacters).toEqual(["emma", "ava", "leo"]);
  });
});
