import { describe, expect, it } from "vitest";
import { findAdminTab } from "./adminNavigation";
import {
  describeVideoOutcome,
  effectiveAvatar,
  videoWarnings,
  type RecordedCall,
  type VideoHealthInput,
} from "./environmentVideoHealth";
import { OUTPUT_SETTINGS_KEY, STREAMING_AVATAR_SETTINGS_KEY } from "./streamingAvatar/settings";

const BENOIT = "sandbox-benoit";

const row = (key: string, environment_id: string, value: unknown) => ({ key, environment_id, value });

function input(overrides: Partial<VideoHealthInput> = {}, provider = "tavus"): VideoHealthInput {
  return {
    settings: [
      row(OUTPUT_SETTINGS_KEY, "prod", { mode: "streaming_avatar" }),
      row(STREAMING_AVATAR_SETTINGS_KEY, "prod", { characterIds: { max: { tavus: { faceId: "face-max" } } } }),
      row(STREAMING_AVATAR_SETTINGS_KEY, BENOIT, { provider: "tavus", characterLinks: { max: { provider } } }),
    ],
    profiles: [{ environment_id: BENOIT, character_key: "max", enabled: true }],
    versions: [{ environment_id: BENOIT, version_number: 1, config: { activeCharacters: ["max"] } }],
    ...overrides,
  };
}

/** Video warnings only: the voice of the fixture is not what is tested. */
const messages = (value: VideoHealthInput) =>
  videoWarnings(value, BENOIT).filter((warning) => !warning.message.includes(", voix :")).map((warning) => warning.message);

const call = (overrides: Partial<RecordedCall>): RecordedCall => ({
  id: "s1", environment_id: BENOIT, started_at: null, active_character: "max", output_mode: "streaming_avatar",
  streaming_avatar_provider: "tavus", streaming_avatar_session_id: "x", streaming_avatar_first_frame_ms: null,
  streaming_avatar_fallback_reason: null, ...overrides,
});

describe("videoWarnings", () => {
  it("is silent when the settings let the video out", () => {
    expect(effectiveAvatar(input().settings, BENOIT).characterIds.max?.tavus?.faceId).toBe("face-max");
    expect(messages(input())).toEqual([]);
  });

  it("names a missing video ID, and a chosen « Pas de vidéo »", () => {
    expect(messages(input({}, "anam"))[0]).toMatch(/^Max, vidéo :/);
    expect(videoWarnings(input({}, "none"), BENOIT).find((w) => w.message.includes("Pas de vidéo"))?.level).toBe("info");
  });

  it("names each general switch that sends every call to voice", () => {
    const base = input();
    const settings = [
      ...base.settings,
      row(OUTPUT_SETTINGS_KEY, BENOIT, { mode: "tts" }),
      row("festival_budget", BENOIT, { voiceEverywhere: true }),
    ];
    const found = messages({ ...base, settings });
    expect(found.some((m) => m.includes("réglage général"))).toBe(true);
    expect(found.some((m) => m.includes("Voix partout"))).toBe(true);
    // Never inherited from production.
    expect(messages({ ...base, settings: [...base.settings, row("festival_budget", "prod", { voiceEverywhere: true })] })).toEqual([]);
  });

  it("reports an inactive profile and a missing orchestration", () => {
    expect(messages(input({ profiles: [] }))[0]).toMatch(/profil est inactif/);
    expect(messages(input({ versions: [] }))).toContain("Aucune orchestration publiée.");
  });

  it("always points to an existing admin tab", () => {
    const all = [input({}, "anam"), input({}, "none"), input({ profiles: [] }), input({ versions: [] })]
      .flatMap((value) => videoWarnings(value, BENOIT));
    for (const warning of all) expect(findAdminTab(warning.where), warning.where).toBeTruthy();
  });
});

describe("describeVideoOutcome", () => {
  it("explains a second call in the same experience (Benoît, 14 Dec)", () => {
    const outcome = describeVideoOutcome(call({ streaming_avatar_fallback_reason: "grid_call", streaming_avatar_first_frame_ms: 5700 }));
    expect(outcome.status).toBe("voice");
    expect(outcome.todo).toContain("appeler Max en premier");
    expect(outcome.text).toContain("Le premier appel, lui, avait sa vidéo.");
    expect(describeVideoOutcome(call({ streaming_avatar_fallback_reason: "grid_call", streaming_avatar_session_id: null })).text)
      .toContain("Le premier appel n'a pas ouvert de vidéo");
  });

  it("separates the start quota, a seat rule, a cut and a shown video", () => {
    expect(describeVideoOutcome(call({ streaming_avatar_fallback_reason: "Rate limit exceeded" })).todo).toContain("10 minutes");
    expect(describeVideoOutcome(call({ streaming_avatar_fallback_reason: "seat_video_full" })).text).toContain("places vidéo");
    expect(describeVideoOutcome(call({ streaming_avatar_fallback_reason: "boom", streaming_avatar_first_frame_ms: 900 })).text).toContain("s'est coupée");
    expect(describeVideoOutcome(call({ streaming_avatar_first_frame_ms: 5700 }))).toMatchObject({ status: "shown", text: "Vidéo affichée en 5,7 s." });
  });
});
