import { describe, expect, it } from "vitest";
import { resolveExperienceSettingRows } from "../experienceSettings";
import { applyAvatarIdentity, extractAvatarIdentity, stripAvatarIdentity, withSharedAvatarIdentity } from "./avatarIdentity";

const prod = {
  activeProvider: "tavus",
  tavus: { replicaId: "rProd", personaId: "pal", maxDurationSeconds: 900, characters: { max: { emotion: "sadness" }, emma: {} } },
  anam: { avatarId: "a1", voiceId: "v1", avatarModel: "cara-3" },
  characterLinks: { max: { provider: "tavus" }, emma: { provider: "none" } },
  characterIds: { max: { tavus: { faceId: "rMax" } }, emma: { anam: { avatarId: "e1" }, tavus: { faceId: "rEmma" } } },
};
const sandbox = {
  activeProvider: "heygen",
  tavus: { replicaId: "rOld", personaId: "palOld", maxDurationSeconds: 300, characters: { max: { faceId: "rOldMax", listeningEmotion: "sadness" } } },
  characterLinks: { emma: { provider: "anam", avatarId: "stale" } },
  characterIds: { emma: { anam: { avatarId: "stale" } } },
};

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("shared avatar identity", () => {
  it("takes every ID from production and keeps the sandbox behaviour and its service choices", () => {
    const v = withSharedAvatarIdentity(sandbox, prod) as Any;
    expect(v.activeProvider).toBe("heygen");
    expect(v.tavus.maxDurationSeconds).toBe(300);
    expect(v.tavus.replicaId).toBe("rProd");
    expect(v.tavus.characters.max).toEqual({ listeningEmotion: "sadness" });
    expect(v.characterIds).toEqual(prod.characterIds);
    // Emma uses Anam in this sandbox, Tavus (here « none ») in production: the choice is per environment.
    expect(v.characterLinks.emma).toEqual({ provider: "anam" });
    expect(v.characterLinks.max).toEqual({ provider: "tavus" });
    expect(v.anam.avatarId).toBe("a1");
  });

  it("strips every ID from a sandbox copy but keeps its service choices", () => {
    const v = stripAvatarIdentity({ ...prod, characterLinks: { emma: { provider: "anam", avatarId: "x", expressiveness: 1 } } }) as Any;
    expect(v.tavus.replicaId).toBeUndefined();
    expect(v.tavus.characters.max).toEqual({ emotion: "sadness" });
    expect(v.anam.avatarId).toBeUndefined();
    expect(v.characterIds).toBeUndefined();
    expect(v.characterLinks.emma).toEqual({ provider: "anam", expressiveness: 1 });
    expect(v.tavus.maxDurationSeconds).toBe(900);
  });

  it("round-trips a save: production receives the IDs and keeps its own service choices", () => {
    const edited = { ...sandbox, characterIds: { max: { tavus: { faceId: "rNew" } } } };
    const next = applyAvatarIdentity(prod, extractAvatarIdentity(edited)) as Any;
    expect(next.characterIds).toEqual({ max: { tavus: { faceId: "rNew" } } });
    expect(next.characterLinks.emma).toEqual({ provider: "none" });
    expect(next.tavus.characters.max.emotion).toBe("sadness");
    expect(next.activeProvider).toBe("tavus");
  });

  it("reads the IDs of a row saved before characterIds from its legacy places", () => {
    const legacy = { characterLinks: { emma: { provider: "anam", avatarId: "e1", voiceId: "ev" } }, tavus: { characters: { max: { faceId: "rMax" } } } };
    expect(extractAvatarIdentity(legacy).characterIds).toEqual({ emma: { anam: { avatarId: "e1", voiceId: "ev" } }, max: { tavus: { faceId: "rMax" } } });
  });

  it("call-time resolution ignores a stale sandbox copy", () => {
    const rows = [
      { key: "ava_streaming_avatar_settings", environment_id: "prod" as const, value: prod, updated_at: null },
      { key: "ava_streaming_avatar_settings", environment_id: "sandbox-ulrich" as const, value: sandbox, updated_at: null },
    ];
    const r = resolveExperienceSettingRows(rows, "sandbox-ulrich", ["ava_streaming_avatar_settings"]);
    expect((r.values.get("ava_streaming_avatar_settings") as Any).characterIds.max.tavus.faceId).toBe("rMax");
  });

  it("ignores a sandbox voice catalogue while production has one", () => {
    const rows = [
      { key: "ava_tts_character_voices", environment_id: "prod" as const, value: { max: { fish: "shared" } }, updated_at: null },
      { key: "ava_tts_character_voices", environment_id: "sandbox-ulrich" as const, value: { max: { fish: "own" } }, updated_at: null },
    ];
    const r = resolveExperienceSettingRows(rows, "sandbox-ulrich", ["ava_tts_character_voices"]);
    expect(r.values.get("ava_tts_character_voices")).toEqual({ max: { fish: "shared" } });
  });
});
