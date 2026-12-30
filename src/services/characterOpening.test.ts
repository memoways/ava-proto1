import { describe, expect, it } from "vitest";
import { responseClaimsForeignIdentity } from "@/services/characterIdentityGuard";
import { needsExperienceProof, openInExperience } from "@/services/characterOpening";
import { normalizeActiveCharacters } from "@/services/experienceOrchestration";

const complete = { enabled: true, ready: true };
const listed = ["max", "emma", "ava", "leo"];

describe("who may be called (lot A4)", () => {
  it("never asks a proof of Max or Emma, even when nothing could be read", () => {
    for (const character of ["max", "emma"] as const) {
      expect(needsExperienceProof(character)).toBe(false);
      expect(openInExperience(character, null, null)).toBe(true);
    }
  });

  it("opens Ava only with an enabled, complete profile and her name in the Game Master version", () => {
    expect(openInExperience("ava", complete, listed)).toBe(true);
    expect(openInExperience("ava", complete, ["max", "emma"])).toBe(false);
    expect(openInExperience("ava", complete, null)).toBe(false);
    expect(openInExperience("ava", null, listed)).toBe(false);
    expect(openInExperience("ava", { enabled: false, ready: true }, listed)).toBe(false);
    expect(openInExperience("ava", { enabled: true, ready: false }, listed)).toBe(false);
  });

  it("keeps Léo closed even with everything set", () => {
    expect(openInExperience("leo", complete, listed)).toBe(false);
  });

  it("gives a version without a usable list Max and Emma only", () => {
    for (const raw of [undefined, null, [], ["leo"], "ava"]) expect(normalizeActiveCharacters(raw)).toEqual(["max", "emma"]);
    expect(normalizeActiveCharacters(["ava", "leo"])).toEqual(["ava"]);
  });
});

describe("Max and Emma may name Ava, who is also the story", () => {
  it.each(["C'est Ava, elle est là.", "C’est Ava qui me manque.", "It's Ava. She is home.", "Das ist Ava."])("keeps « %s »", (line) => {
    expect(responseClaimsForeignIdentity(line, "max")).toBe(false);
  });

  it.each(["Je suis Ava.", "Moi, c'est Ava.", "Ici Ava.", "Je m'appelle Ava."])("still corrects « %s »", (line) => {
    expect(responseClaimsForeignIdentity(line, "emma")).toBe(true);
  });
});
