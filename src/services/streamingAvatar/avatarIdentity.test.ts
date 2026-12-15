import { describe, expect, it } from "vitest";
import { resolveExperienceSettingRows } from "../experienceSettings";
import { applyAvatarIdentity, extractAvatarIdentity, stripAvatarIdentity, withSharedAvatarIdentity } from "./avatarIdentity";

const prod = {
  activeProvider: "tavus",
  tavus: { replicaId: "rProd", personaId: "pal", maxDurationSeconds: 900, characters: { max: { faceId: "rMax", emotion: "sadness" }, emma: {} } },
  anam: { avatarId: "a1", voiceId: "v1", avatarModel: "cara-3" },
  characterLinks: { max: { provider: "tavus" }, emma: { provider: "anam", avatarId: "e1" } },
};
const sandbox = {
  activeProvider: "heygen",
  tavus: { replicaId: "rOld", personaId: "palOld", maxDurationSeconds: 300, characters: { max: { faceId: "rOldMax", listeningEmotion: "sadness" } } },
  characterLinks: { emma: { provider: "none" } },
};

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("shared avatar identity", () => {
  it("takes identity from production and keeps sandbox behaviour", () => {
    const v = withSharedAvatarIdentity(sandbox, prod) as Any;
    expect(v.activeProvider).toBe("heygen");
    expect(v.tavus.maxDurationSeconds).toBe(300);
    expect(v.tavus.replicaId).toBe("rProd");
    expect(v.tavus.personaId).toBe("pal");
    expect(v.tavus.characters.max).toEqual({ faceId: "rMax", listeningEmotion: "sadness" });
    expect(v.characterLinks).toEqual(prod.characterLinks);
    expect(v.anam.avatarId).toBe("a1");
  });

  it("strips every identity field from a sandbox copy", () => {
    const v = stripAvatarIdentity(prod) as Any;
    expect(v.tavus.replicaId).toBeUndefined();
    expect(v.tavus.characters.max).toEqual({ emotion: "sadness" });
    expect(v.anam.avatarId).toBeUndefined();
    expect(v.characterLinks).toBeUndefined();
    expect(v.tavus.maxDurationSeconds).toBe(900);
  });

  it("round-trips a save: production receives the identity, other prod fields stay", () => {
    const next = applyAvatarIdentity(prod, extractAvatarIdentity({ ...sandbox, tavus: { ...sandbox.tavus, characters: { max: { faceId: "rNew" } } } })) as Any;
    expect(next.tavus.characters.max.faceId).toBe("rNew");
    expect(next.tavus.characters.max.emotion).toBe("sadness");
    expect(next.activeProvider).toBe("tavus");
  });

  it("call-time resolution ignores a stale sandbox copy", () => {
    const rows = [
      { key: "ava_streaming_avatar_settings", environment_id: "prod" as const, value: prod, updated_at: null },
      { key: "ava_streaming_avatar_settings", environment_id: "sandbox-ulrich" as const, value: sandbox, updated_at: null },
    ];
    const r = resolveExperienceSettingRows(rows, "sandbox-ulrich", ["ava_streaming_avatar_settings"]);
    expect((r.values.get("ava_streaming_avatar_settings") as Any).tavus.characters.max.faceId).toBe("rMax");
  });
});
