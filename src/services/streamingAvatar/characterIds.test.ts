import { describe, expect, it } from "vitest";
import {
  effectiveCharacterIds,
  fillLinkIds,
  fillTavusFaces,
  legacyCharacterIds,
  normalizeCharacterIds,
  stripLinkIds,
  videoIdError,
  videoIdGap,
  withCharacterId,
} from "./characterIds";
import {
  normalizeStreamingAvatarSettings,
  streamingAvatarDefaults,
  withAllCharacterIds,
  withCharacterServiceId,
} from "./settings";
import { AVA_CHARACTER_REGISTRY } from "../characterRegistry";
import { TAVUS_AVATAR_CHARACTERS } from "./types";
import { VOICE_CHARACTERS } from "../tts/characterVoices";

describe("one registry for every list of characters", () => {
  it("derives the Tavus and voice lists from the four registered characters", () => {
    const keys = AVA_CHARACTER_REGISTRY.entries.map((entry) => entry.key);
    expect(keys).toEqual(["max", "emma", "ava", "leo"]);
    expect([...TAVUS_AVATAR_CHARACTERS]).toEqual(keys);
    expect(VOICE_CHARACTERS.map((c) => c.key)).toEqual(keys);
    expect(Object.keys(streamingAvatarDefaults.tavus.characters)).toEqual(keys);
  });
});

describe("central character IDs", () => {
  it("keeps valid characters, services and fields, trimmed, and drops the rest", () => {
    expect(normalizeCharacterIds({
      max: { tavus: { faceId: " r1 ", junk: "x" }, nope: { avatarId: "x" } },
      "Bad Key": { tavus: { faceId: "x" } },
      emma: { anam: { avatarId: "", voiceId: "v" } },
    })).toEqual({ max: { tavus: { faceId: "r1" } }, emma: { anam: { voiceId: "v" } } });
  });

  it("reads a row saved before characterIds from its links and Faces, then trusts characterIds", () => {
    const legacy = { characterLinks: { emma: { provider: "heygen", avatarId: "h1" } }, tavus: { characters: { max: { faceId: "r1" } } } };
    expect(legacyCharacterIds(legacy)).toEqual({ emma: { heygen: { avatarId: "h1" } }, max: { tavus: { faceId: "r1" } } });
    expect(effectiveCharacterIds({ ...legacy, characterIds: { max: { tavus: { faceId: "r2" } } } })).toEqual({ max: { tavus: { faceId: "r2" } } });
  });

  it("sets and clears one field, removing empty branches", () => {
    const one = withCharacterId({}, "emma", "anam", "avatarId", "a1");
    expect(one).toEqual({ emma: { anam: { avatarId: "a1" } } });
    expect(withCharacterId(one, "emma", "anam", "avatarId", "")).toEqual({});
  });

  it("fills a link and a Face from the central IDs, and strips them back", () => {
    const ids = { emma: { anam: { avatarId: "a1", voiceId: "v1" }, tavus: { faceId: "rE" } } };
    expect(fillLinkIds({ emma: { provider: "anam", avatarId: "old" }, max: { provider: "none" } }, ids))
      .toEqual({ emma: { provider: "anam", avatarId: "a1", voiceId: "v1" }, max: { provider: "none" } });
    expect((fillTavusFaces({ emma: { emotion: "sadness" } }, ids) as Record<string, unknown>).emma).toEqual({ emotion: "sadness", faceId: "rE" });
    expect(stripLinkIds({ emma: { provider: "anam", avatarId: "a1", voiceId: "v1" }, leo: { provider: "nuance", personaId: "sam", expressiveness: 1 } }))
      .toEqual({ emma: { provider: "anam" }, leo: { provider: "nuance", expressiveness: 1 } });
  });

  it("reports what a service lacks, « Pas de vidéo » as complete and no choice as a gap", () => {
    expect(videoIdGap("emma", "none", {})).toMatchObject({ choice: "none", missing: [] });
    expect(videoIdGap("emma", undefined, {})).toMatchObject({ choice: "unset" });
    expect(videoIdGap("emma", "tavus", {}).missing).toEqual(["Face ID"]);
    expect(videoIdGap("emma", "anam", { emma: { anam: { avatarId: "a" } } }).missing).toEqual([]);
    expect(videoIdGap("emma", "lemonslice", {}).missing).toEqual(["Agent ID ou image"]);
    expect(videoIdGap("emma", "lemonslice", { emma: { lemonslice: { agentImageUrl: "https://x/y.png" } } }).missing).toEqual([]);
  });

  it("refuses an ID with a space and a non-https image", () => {
    expect(videoIdError("faceId", "a b")).toMatch(/espace/);
    expect(videoIdError("agentImageUrl", "http://x")).toMatch(/https/);
    expect(videoIdError("faceId", "")).toBeNull();
  });
});

describe("settings read the central IDs and keep the service choice per environment", () => {
  it("fills every character's link and Tavus Face from characterIds", () => {
    const s = normalizeStreamingAvatarSettings({
      characterLinks: { emma: { provider: "anam" }, max: { provider: "tavus" } },
      characterIds: { emma: { anam: { avatarId: "a1" }, tavus: { faceId: "rE" } }, max: { tavus: { faceId: "rM" } } },
    } as never);
    expect(s.characterLinks.emma).toEqual({ provider: "anam", avatarId: "a1" });
    expect(s.tavus.characters.max.faceId).toBe("rM");
    expect(s.tavus.characters.emma.faceId).toBe("rE");
  });

  it("changing the service keeps the other service's IDs (Remède tries Anam, production stays on Tavus)", () => {
    const ids = { emma: { anam: { avatarId: "a1" }, tavus: { faceId: "rE" } } };
    const sandbox = normalizeStreamingAvatarSettings({ characterLinks: { emma: { provider: "anam" } }, characterIds: ids } as never);
    const prod = normalizeStreamingAvatarSettings({ characterLinks: { emma: { provider: "tavus" } }, characterIds: ids } as never);
    expect(sandbox.characterLinks.emma).toEqual({ provider: "anam", avatarId: "a1" });
    expect(prod.characterLinks.emma).toEqual({ provider: "tavus" });
    expect(prod.tavus.characters.emma.faceId).toBe("rE");
  });

  it("a cleared ID disappears from the link and the Face at once", () => {
    const base = normalizeStreamingAvatarSettings({
      characterLinks: { emma: { provider: "anam" } },
      characterIds: { emma: { anam: { avatarId: "a1" }, tavus: { faceId: "rE" } } },
    } as never);
    const cleared = withCharacterServiceId(withCharacterServiceId(base, "emma", "anam", "avatarId", ""), "emma", "tavus", "faceId", "");
    expect(cleared.characterIds).toEqual({});
    expect(cleared.characterLinks.emma).toEqual({ provider: "anam" });
    expect(cleared.tavus.characters.emma.faceId).toBeUndefined();
  });

  it("replaces the whole table of IDs", () => {
    const next = withAllCharacterIds(streamingAvatarDefaults, { leo: { nuance: { personaId: "sam" } } });
    expect(next.characterIds).toEqual({ leo: { nuance: { personaId: "sam" } } });
  });
});
