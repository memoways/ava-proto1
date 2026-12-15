import { describe, expect, it } from "vitest";
import { characterIdentifierGaps, characterIdentifierStatus } from "./characterIdentifiers";
import { readiness } from "./characterReadiness";

const ids = { emma: { anam: { avatarId: "a1" } } };
const voices = { emma: { elevenlabs: "VvTt" } };

describe("what a character lacks to be published", () => {
  it("is complete with a service and its IDs, and a voice of the chosen provider in the shared catalogue", () => {
    const status = characterIdentifierStatus({ character: "emma", videoProvider: "anam", characterIds: ids, ttsProvider: "elevenlabs", voices });
    expect(characterIdentifierGaps(status)).toEqual([]);
  });

  it("says in one line what is missing: Face, voice, or no choice at all", () => {
    const tavus = characterIdentifierStatus({ character: "ava", videoProvider: "tavus", characterIds: {}, ttsProvider: "gradium", voices: {} });
    expect(characterIdentifierGaps(tavus)).toEqual(["Tavus : manque Face ID", "Voice ID gradium absent de « Identifiants »"]);
    const none = characterIdentifierStatus({ character: "leo", videoProvider: undefined, characterIds: {}, ttsProvider: null, voices: {} });
    expect(characterIdentifierGaps(none)).toEqual(["Choisir un service vidéo ou « Pas de vidéo »", "Choisir le fournisseur de voix"]);
  });

  it("accepts « Pas de vidéo » as an explicit video decision", () => {
    const status = characterIdentifierStatus({ character: "emma", videoProvider: "none", characterIds: {}, ttsProvider: "elevenlabs", voices });
    expect(status.video.ok).toBe(true);
  });

  it("a voice only on the character profile does not count: the shared catalogue decides", () => {
    const status = characterIdentifierStatus({ character: "emma", videoProvider: "none", characterIds: {}, ttsProvider: "fish", voices });
    expect(status.voice.ok).toBe(false);
  });
});

describe("activation checks", () => {
  const profile = {
    portrait_url: "p", opening_line: "o", qualitative_tests_validated: true, knowledge_isolation_validated: true,
  } as never;
  const auto = { characterId: "c", characterName: "Emma", hasPrompt: true, ragChunks: 3 } as never;

  it("adds the video avatar and the shared voice to the checks; the switch stays closed while one is missing", () => {
    const incomplete = characterIdentifierStatus({ character: "emma", videoProvider: "tavus", characterIds: {}, ttsProvider: "fish", voices: {} });
    const checks = readiness(profile, auto, incomplete);
    expect(checks.filter((check) => !check.ok).map((check) => check.label)).toEqual(["Avatar vidéo", "Voix du fournisseur"]);
    const complete = characterIdentifierStatus({ character: "emma", videoProvider: "none", characterIds: {}, ttsProvider: "elevenlabs", voices });
    expect(readiness(profile, auto, complete).every((check) => check.ok)).toBe(true);
  });

  it("blocks on a missing Notion sheet too", () => {
    const complete = characterIdentifierStatus({ character: "emma", videoProvider: "none", characterIds: {}, ttsProvider: "elevenlabs", voices });
    const labels = readiness(profile, undefined, complete).filter((check) => !check.ok).map((check) => check.label);
    expect(labels).toContain("Fiche Notion");
  });
});
