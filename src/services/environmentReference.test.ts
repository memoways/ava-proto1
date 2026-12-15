import { describe, expect, it } from "vitest";
import {
  canonicalJson,
  compareWithReference,
  fingerprint,
  flattenLeaves,
  isOffReference,
  referenceFromEnvironment,
  type FrozenReference,
  type ReferenceInput,
} from "./environmentReference";
import { ENVIRONMENT_IDS } from "./environmentContext";
import frozen from "../../docs/reference_environnements/sandbox_ulrich_20261208.json";

const PORTRAIT = "https://x.test/portraits/max/1.jpg";

async function reference(): Promise<FrozenReference> {
  return {
    environment: "sandbox-ulrich",
    taken_at: "2026-12-08T13:43:22Z",
    admin_settings: {
      ava_llm_settings: { source: "sandbox-ulrich", fields: { LLM_MAX_TOKENS: await fingerprint(700), LLM_MODEL: await fingerprint("m") } },
      ava_questionnaire_questions: { source: "sandbox-ulrich", fields: { "complementary.wrap_up": await fingerprint([]) } },
    },
    character_runtime_profiles: {
      max: { character_key: await fingerprint("max"), rugosite: await fingerprint(3), portrait_url: await fingerprint(PORTRAIT), state_profile: await fingerprint({ trust: 1 }) },
    },
    character_prompts: { c1: { qui_tu_es: await fingerprint("Max") } },
    orchestration: { version_number: 16, config: { "frame.enabled": await fingerprint(true) }, prompt: await fingerprint("GM") },
  };
}

/** Five environments equal to the reference. */
function aligned(): ReferenceInput {
  return {
    settings: [
      { key: "ava_llm_settings", environment_id: "prod", value: { LLM_MAX_TOKENS: 700, LLM_MODEL: "m" } },
      { key: "ava_questionnaire_questions", environment_id: "prod", value: { complementary: { wrap_up: [] } } },
    ],
    profiles: ENVIRONMENT_IDS.map((environment_id) => ({
      id: `p-${environment_id}`, environment_id, character_key: "max", rugosite: 3,
      portrait_url: `${PORTRAIT}?token=${environment_id}`, state_profile: { trust: 1 }, updated_at: environment_id,
    })),
    prompts: [{ character_id: "c1", environment_id: "prod", qui_tu_es: "Max" }],
    versions: ENVIRONMENT_IDS.map((environment_id) => ({
      environment_id, version_number: 20, config: { frame: { enabled: true } }, prompt: "GM",
    })),
    characters: [{ id: "c1", name: "Max Lorenzo" }],
  };
}

const anomalies = (report: Awaited<ReturnType<typeof compareWithReference>>) =>
  Object.fromEntries(report.environments.map((entry) => [entry.environmentId, entry.anomalies]));

describe("environment reference — fingerprint format", () => {
  it("sorts keys, drops spaces and writes integral numbers without decimals", () => {
    expect(canonicalJson({ b: 1.0, a: ["é", { d: null, c: true }] })).toBe('{"a":["é",{"c":true,"d":null}],"b":1}');
  });

  it("is plain SHA-256 of that text", async () => {
    // printf '"a"' | shasum -a 256
    expect(await fingerprint("a")).toBe("ac8d8342bbb2362d13f0a559a3621bb407011368895164b628a54f7fc33fc43c");
  });

  it("keeps arrays and empty objects as leaves", () => {
    expect([...flattenLeaves({ a: { b: [1, 2], c: {} } }).keys()]).toEqual(["a.b", "a.c"]);
  });
});

describe("environment reference — comparison", () => {
  it("finds nothing off when every environment matches, signed portrait tokens and inherited sheets included", async () => {
    const report = await compareWithReference(aligned(), await reference());
    expect(report.environments.every((entry) => entry.anomalies === 0 && entry.exceptions === 0)).toBe(true);
    const sheet = report.groups.find((group) => group.id === "prompt:c1")!;
    expect(sheet.title).toBe("Fiche Max Lorenzo");
    expect(sheet.rows[0].cells.find((cell) => cell.environmentId === "sandbox-julien")?.inherited).toBe(true);
  });

  it("flags changed, missing and new fields, in sandbox-ulrich too", async () => {
    const input = aligned();
    const report = await compareWithReference({
      ...input,
      settings: [
        ...input.settings,
        { key: "ava_llm_settings", environment_id: "sandbox-ulrich", value: { LLM_MAX_TOKENS: 360 } },
        { key: "ava_new_settings", environment_id: "sandbox-romed", value: { X: 1 } },
        { key: "ava_video_sync_history", environment_id: "sandbox-romed", value: { runs: 1 } },
        { key: "backup.s2_2_20261208", environment_id: "prod", value: { admin_settings: [] } },
      ],
      versions: input.versions.filter((version) => version.environment_id !== "sandbox-julien"),
    }, await reference());
    expect(anomalies(report)).toEqual({ prod: 0, "sandbox-ulrich": 1, "sandbox-romed": 1, "sandbox-benoit": 0, "sandbox-julien": 2 });
    expect(isOffReference(report, "setting:ava_llm_settings", "LLM_MAX_TOKENS", "sandbox-ulrich")).toBe(true);
    expect(isOffReference(report, "setting:ava_llm_settings", "LLM_MODEL", "sandbox-ulrich")).toBe(false);
    const status = (group: string, path: string, environmentId: string) => report.groups.find((g) => g.id === group)
      ?.rows.find((row) => row.path === path)?.cells.find((cell) => cell.environmentId === environmentId)?.status;
    expect(status("setting:ava_new_settings", "X", "sandbox-romed")).toBe("extra");
    expect(status("orchestration", "prompt", "sandbox-julien")).toBe("missing");
    expect(report.groups.some((group) => /sync_history|backup/.test(group.id))).toBe(false);
  });

  it("shows the decided exceptions without counting them", async () => {
    const input = aligned();
    const report = await compareWithReference({
      ...input,
      settings: [...input.settings, { key: "ava_questionnaire_questions", environment_id: "sandbox-benoit", value: { complementary: { wrap_up: ["?"] } } }],
      profiles: input.profiles.map((row) => (row.environment_id === "sandbox-benoit" ? { ...row, state_profile: { trust: 9 } } : row)),
    }, await reference());
    expect(report.environments.find((entry) => entry.environmentId === "sandbox-benoit")).toMatchObject({ anomalies: 0, exceptions: 2 });
    expect(isOffReference(report, "setting:ava_questionnaire_questions", "complementary", "sandbox-benoit")).toBe(false);
  });

  it("covers every group of the committed reference", async () => {
    const report = await compareWithReference({ settings: [], profiles: [], prompts: [], versions: [], characters: [] }, frozen as FrozenReference);
    expect(report.groups).toHaveLength(
      Object.keys(frozen.admin_settings).length + Object.keys(frozen.character_runtime_profiles).length
      + Object.keys(frozen.character_prompts).length + 1,
    );
    expect(report.fieldCount).toBeGreaterThan(500);
  });
});

describe("live reference", () => {
  it("has no gap with itself, and follows the environment when it changes", async () => {
    const input = aligned();
    const same = await compareWithReference(input, await referenceFromEnvironment(input, "sandbox-ulrich", "now"));
    expect(Object.values(anomalies(same)).every((count) => count === 0)).toBe(true);

    input.settings = [...input.settings, {
      key: "ava_llm_settings", environment_id: "sandbox-ulrich", value: { LLM_MAX_TOKENS: 360, LLM_MODEL: "m" },
    }];
    const moved = anomalies(await compareWithReference(input, await referenceFromEnvironment(input, "sandbox-ulrich", "now")));
    expect(moved["sandbox-ulrich"]).toBe(0);
    expect(moved["sandbox-benoit"]).toBe(1);
    expect(moved.prod).toBe(1);
  });
});
