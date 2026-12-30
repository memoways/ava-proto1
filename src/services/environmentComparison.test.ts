import { describe, expect, it } from "vitest";
import {
  compareEnvironments,
  comparedFields,
  environmentGaps,
  EVAL_DATABASE_SETTING_KEY,
  sortForDisplay,
  stableStringify,
  unreadableEnvironments,
  type ComparedFieldDefinition,
  type SettingRowInput,
} from "./environmentComparison";
import { EVAL_NOTION_SETTING_KEY } from "./evalJudgePipeline";

const field = (id: string): ComparedFieldDefinition => {
  const found = comparedFields().find((candidate) => candidate.id === id);
  if (!found) throw new Error(`missing field ${id}`);
  return found;
};

const valuesOf = (rows: SettingRowInput[], id: string, versions = []) =>
  compareEnvironments(rows, versions, { fields: [field(id)] }).fields[0];

describe("environment comparison — settings resolution", () => {
  it("resolves code default, production inheritance and sandbox override with their provenance", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_llm_settings", environment_id: "prod", value: { LLM_MAX_TOKENS: 360 } },
      { key: "ava_llm_settings", environment_id: "sandbox-ulrich", value: { LLM_MAX_TOKENS: 700 } },
      { key: "ava_llm_settings", environment_id: "sandbox-julien", value: { LLM_MODEL: "x" } },
    ];
    const comparison = valuesOf(rows, "llm.maxTokens");
    const byEnv = Object.fromEntries(comparison.values.map((entry) => [entry.environmentId, entry]));
    expect(byEnv.prod).toMatchObject({ value: 360, provenance: "production" });
    expect(byEnv["sandbox-ulrich"]).toMatchObject({ value: 700, provenance: "sandbox" });
    expect(byEnv["sandbox-romed"]).toMatchObject({ value: 360, provenance: "production" });
    expect(byEnv["sandbox-julien"]).toMatchObject({ value: 360, provenance: "production" });
    expect(comparison.classification).toBe("different");
    expect(comparison.distinctValues).toBe(2);
  });

  it("falls back to the code default when no environment stores the field", () => {
    const comparison = valuesOf([], "extracts.placement");
    expect(comparison.values.every((entry) => entry.provenance === "default" && entry.value === "during")).toBe(true);
    expect(comparison.values[0].display).toBe("Pendant la parole (during)");
    expect(comparison.classification).toBe("identical");
  });

  it("reads nested fields with the same top-level merge as resolveSettingRows", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_gameplay_settings", environment_id: "prod", value: { VOICE_HANDS_FREE: { endOfSpeechMs: 900 } } },
      { key: "ava_gameplay_settings", environment_id: "sandbox-benoit", value: { VOICE_HANDS_FREE: { enabled: true } } },
    ];
    const comparison = valuesOf(rows, "voice.endOfSpeech");
    const benoit = comparison.values.find((entry) => entry.environmentId === "sandbox-benoit");
    // The sandbox's VOICE_HANDS_FREE replaces production's whole: its missing endOfSpeechMs is the code default.
    expect(benoit?.provenance).toBe("default");
    expect(benoit?.value).toBe(field("voice.endOfSpeech").defaultValue);
  });

  it("flags when the call's local copy would read the code default instead of production", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_llm_settings", environment_id: "prod", value: { LLM_MAX_TOKENS: 500 } },
      { key: "ava_llm_settings", environment_id: "sandbox-julien", value: { LLM_MODEL: "x" } },
    ];
    const julien = valuesOf(rows, "llm.maxTokens").values.find((entry) => entry.environmentId === "sandbox-julien");
    expect(julien?.display).toBe("500");
    expect(julien?.callCopyDisplay).toBe(String(field("llm.maxTokens").defaultValue));
    // No own row: the copy takes production too, nothing to flag.
    const romed = valuesOf(rows, "llm.maxTokens").values.find((entry) => entry.environmentId === "sandbox-romed");
    expect(romed?.callCopyDisplay).toBeNull();
  });

  it("does not flag keys the call never reads through its local copy", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_extract_settings", environment_id: "prod", value: { PLACEMENT: "cue" } },
      { key: "ava_extract_settings", environment_id: "sandbox-benoit", value: { ENABLED: true } },
    ];
    const benoit = valuesOf(rows, "extracts.placement").values.find((entry) => entry.environmentId === "sandbox-benoit");
    expect(benoit).toMatchObject({ value: "cue", provenance: "production", callCopyDisplay: null });
  });

  it("ignores rows of other keys and malformed values", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_output_settings", environment_id: "sandbox-ulrich", value: "streaming_avatar" },
      { key: "ava_other", environment_id: "prod", value: { mode: "streaming_avatar" } },
    ];
    const comparison = valuesOf(rows, "output.mode");
    expect(comparison.values.every((entry) => entry.value === "tts" && entry.provenance === "default")).toBe(true);
  });
});

describe("environment comparison — published orchestration", () => {
  it("reads the published version of each environment, without production inheritance", () => {
    const comparison = compareEnvironments([], [
      { environment_id: "prod", version_number: 8, config: { frame: { enabled: false } } },
      { environment_id: "sandbox-ulrich", version_number: 16, config: { frame: { enabled: true } } },
      { environment_id: "sandbox-ulrich", version_number: 3, config: { frame: { enabled: false } } },
      { environment_id: "sandbox-benoit", version_number: 15, config: {} },
    ], { fields: [field("frame.enabled")] }).fields[0];
    const byEnv = Object.fromEntries(comparison.values.map((entry) => [entry.environmentId, entry]));
    expect(byEnv["sandbox-ulrich"]).toMatchObject({ value: true, provenance: "published-version", versionNumber: 16 });
    expect(byEnv.prod).toMatchObject({ value: false, provenance: "published-version", versionNumber: 8 });
    expect(byEnv["sandbox-benoit"]).toMatchObject({ value: false, provenance: "default", versionNumber: 15 });
    expect(byEnv["sandbox-romed"]).toMatchObject({ value: false, provenance: "default", versionNumber: null });
    expect(comparison.classification).toBe("different");
  });
});

describe("environment comparison — classification and display", () => {
  it("compares fields once left apart by nature like any other", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_output_settings", environment_id: "prod", value: { mode: "streaming_avatar" } },
      { key: "ava_output_settings", environment_id: "sandbox-ulrich", value: { mode: "tts" } },
    ];
    expect(valuesOf(rows, "output.mode").classification).toBe("different");
  });

  it("puts differences first, then decided exceptions, then identical fields", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_llm_settings", environment_id: "sandbox-ulrich", value: { LLM_MAX_TOKENS: 700 } },
      { key: "ava_questionnaire_questions", environment_id: "sandbox-ulrich", value: { complementary: { wrap_up: ["?"] } } },
    ];
    const sorted = sortForDisplay(compareEnvironments(rows, []).fields);
    const order = sorted.map((comparison) => comparison.classification);
    expect(order[0]).toBe("different");
    expect(order.lastIndexOf("different")).toBeLessThan(order.indexOf("exception"));
    expect(order.lastIndexOf("exception")).toBeLessThan(order.indexOf("identical"));
    expect(sorted[order.indexOf("exception")].field.id).toBe("questionnaire.complementary");
    expect(sorted[0].field.id).toBe("llm.maxTokens");
  });

  it("compares settings independently of key order", () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(stableStringify({ a: { c: 3, d: 2 }, b: 1 }));
  });

  it("reports environments the read returned nothing for (RLS: zero rows, no error)", () => {
    const comparison = compareEnvironments(
      [{ key: "ava_llm_settings", environment_id: "prod", value: {} }],
      [{ environment_id: "sandbox-ulrich", version_number: 16, config: {} }],
    );
    expect(unreadableEnvironments(comparison.coverage)).toEqual(["sandbox-romed", "sandbox-benoit", "sandbox-julien"]);
  });
});

describe("environment comparison — inventory", () => {
  it("has unique field ids and only known natures", () => {
    const fields = comparedFields();
    expect(new Set(fields.map((entry) => entry.id)).size).toBe(fields.length);
    expect(fields.filter((entry) => entry.nature === "experience").length).toBeGreaterThan(20);
  });

  it("reads only ava_ keys, including the evaluation base under the judge's key", () => {
    expect(EVAL_DATABASE_SETTING_KEY).toBe(EVAL_NOTION_SETTING_KEY);
    const keys = comparedFields().flatMap((entry) => (entry.source.kind === "setting" ? [entry.source.key] : []));
    expect(keys.every((key) => key.startsWith("ava_"))).toBe(true);
  });
});

describe("environment comparison — characters prepared ahead", () => {
  it("compares the avatars of Ava and Léo without calling them a difference for the player", () => {
    const comparison = compareEnvironments(
      [{ key: "ava_streaming_avatar_settings", environment_id: "sandbox-ulrich", value: { characterLinks: { ava: { provider: "tavus" } } } }], []);
    const prepared = comparison.fields.filter(({ field }) => field.prepared);
    expect(prepared.filter(({ field }) => field.id.startsWith("avatar.")).map(({ field, classification }) => [field.id, classification])).toEqual([["avatar.ava", "different"], ["avatar.leo", "identical"]]);
    const gaps = environmentGaps(comparison.fields, { groups: [] } as never, "prod", "sandbox-ulrich");
    expect(gaps.visible).toEqual([]);
  });
});

describe("environment comparison — shared identifiers", () => {
  const rows: SettingRowInput[] = [
    { key: "ava_tts_character_voices", environment_id: "prod", value: { ava: { gradium: "voice-ava-123456" } } },
    { key: "ava_tts_character_voices", environment_id: "sandbox-romed", value: { ava: { gradium: "ignored-999999" } } },
    { key: "ava_streaming_avatar_settings", environment_id: "prod", value: { characterIds: { max: { tavus: { faceId: "face-max-abcdef" } } } } },
  ];
  const of = (id: string) => compareEnvironments(rows, []).fields.find(({ field }) => field.id === id)!;

  it("shows the production IDs of the four characters in every environment, a sandbox row ignored", () => {
    expect(comparedFields().filter(({ id }) => id.startsWith("ids.")).map(({ id }) => id))
      .toEqual(["max", "emma", "ava", "leo"].flatMap((key) => [`ids.voice.${key}`, `ids.video.${key}`]));
    expect(of("ids.voice.ava").classification).toBe("identical");
    expect(of("ids.voice.ava").values.every(({ display }) => display === "Gradium …123456")).toBe(true);
    expect(of("ids.video.max").values[0].display).toBe("Tavus …abcdef");
    expect(of("ids.video.leo").values[0].display).toBe("aucun");
  });
});

describe("environment comparison — normalized values", () => {
  it("treats a sheet level equal to the default as the default", () => {
    const rows: SettingRowInput[] = [
      { key: "ava_character_sheet_compression", environment_id: "sandbox-ulrich", value: { byCharacter: { max: "full" } } },
    ];
    const comparison = valuesOf(rows, "prompt.sheetCompression");
    expect(comparison.classification).toBe("identical");
    expect(comparison.values.find((entry) => entry.environmentId === "sandbox-ulrich")?.provenance).toBe("sandbox");
  });
});
