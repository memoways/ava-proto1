import { beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => ({ result: { data: [] as unknown[], error: null as unknown }, calls: 0 }));
vi.mock("@/integrations/supabase/client", () => {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in"]) builder[method] = vi.fn(() => builder);
  builder.then = (resolve: (value: unknown) => unknown) => {
    query.calls += 1;
    return Promise.resolve(query.result).then(resolve);
  };
  return { supabase: { from: vi.fn(() => builder) } };
});

import { sourceHash } from "./catalog";
import {
  createUiTextLookup,
  draftRow,
  loadUiTranslations,
  mergeEnvironmentRows,
  resetUiTranslationsCacheForTests,
  translationCounts,
  translationEditorLines,
  translationValueProblem,
  type TranslationRow,
} from "./translations";

function row(field: string, environment_id: string, value: string, extra: Partial<TranslationRow> = {}): TranslationRow {
  return { ...draftRow({ key: "welcome.start", locale: "en", environmentId: environment_id, value, origin: "human" }), field, ...extra };
}

describe("translations, player side", () => {
  beforeEach(() => {
    resetUiTranslationsCacheForTests();
    query.calls = 0;
    query.result = { data: [], error: null };
  });

  it("reads French from the catalogue without any call", async () => {
    expect(await loadUiTranslations("fr", "prod")).toEqual(new Map());
    expect(query.calls).toBe(0);
    const text = createUiTextLookup({ locale: "fr", environmentId: "prod", translations: new Map() });
    expect(text("welcome.start")).toBe("Commencer");
    expect(text("calling.pickingUp", { name: "Emma" })).toBe("Emma décroche…");
  });

  it("makes one call per language and environment, the sandbox overriding production", async () => {
    query.result = {
      data: [
        { environment_id: "prod", field: "welcome.start", value: "Start" },
        { environment_id: "prod", field: "welcome.resume", value: "Resume the call" },
        { environment_id: "sandbox-ulrich", field: "welcome.start", value: "Begin" },
        { environment_id: "prod", field: "not.a.key", value: "x" },
      ],
      error: null,
    };
    const first = await loadUiTranslations("en", "sandbox-ulrich");
    const again = await loadUiTranslations("en", "sandbox-ulrich");
    expect(query.calls).toBe(1);
    expect(again).toBe(first);
    expect(Object.fromEntries(first)).toEqual({ "welcome.start": "Begin", "welcome.resume": "Resume the call" });
  });

  it("does not keep a failed read, so the next screen retries", async () => {
    query.result = { data: [], error: new Error("offline") };
    await expect(loadUiTranslations("de", "prod")).rejects.toThrow("offline");
    query.result = { data: [], error: null };
    await expect(loadUiTranslations("de", "prod")).resolves.toEqual(new Map());
    expect(query.calls).toBe(2);
  });

  it("shows French for a missing text, as an alert in a sandbox and an error in production, once per key", () => {
    const onMissing = vi.fn();
    const sandbox = createUiTextLookup({ locale: "en", environmentId: "sandbox-benoit", translations: new Map([["welcome.start", "Start"]]), onMissing });
    expect(sandbox("welcome.start")).toBe("Start");
    expect(sandbox("welcome.resume")).toBe("Reprendre l’appel");
    expect(sandbox("welcome.resume")).toBe("Reprendre l’appel");
    expect(onMissing).toHaveBeenCalledTimes(1);
    expect(onMissing.mock.calls[0][0]).toMatchObject({ key: "welcome.resume", severity: "alert" });

    const production = createUiTextLookup({ locale: "de", environmentId: "prod", translations: new Map(), onMissing });
    production("welcome.start");
    expect(onMissing.mock.calls[1][0]).toMatchObject({ key: "welcome.start", severity: "error", locale: "de" });
  });

  it("refuses a translation that lost a marker", () => {
    const onMissing = vi.fn();
    const text = createUiTextLookup({ locale: "en", environmentId: "prod", translations: new Map([["calling.pickingUp", "Max picks up…"]]), onMissing });
    expect(text("calling.pickingUp", { name: "Max" })).toBe("Max décroche…");
    expect(onMissing).toHaveBeenCalledTimes(1);
  });
});

describe("translations, back-office", () => {
  it("lists every key, inherited from production unless the environment has its own", () => {
    const rows = [
      row("welcome.start", "prod", "Start", { status: "validated" }),
      row("welcome.resume", "prod", "Resume"),
      row("welcome.resume", "sandbox-ulrich", "Resume the call", { status: "reviewed" }),
    ];
    const lines = translationEditorLines(rows, "en", "sandbox-ulrich");
    const start = lines.find((line) => line.key === "welcome.start")!;
    const resume = lines.find((line) => line.key === "welcome.resume")!;
    expect(start).toMatchObject({ inherited: true, state: "validated", stale: false });
    expect(resume.stale).toBe(true);
    expect(resume).toMatchObject({ inherited: false, state: "reviewed" });
    expect(lines.find((line) => line.key === "welcome.title")!.state).toBe("missing");
    expect(translationCounts(lines)).toMatchObject({ validated: 1, reviewed: 1, missing: lines.length - 2 });
    expect(mergeEnvironmentRows(rows, "prod").get("welcome.resume")!.value).toBe("Resume");
  });

  it("marks a translation stale when its French source changed", () => {
    const fresh = draftRow({ key: "welcome.start", locale: "en", environmentId: "prod", value: "Start", origin: "human" });
    expect(fresh.source_hash).toBe(sourceHash("Commencer"));
    const [line] = translationEditorLines([fresh], "en", "prod").filter((candidate) => candidate.key === "welcome.start");
    expect(line.stale).toBe(false);
    const changed = { ...fresh, source_text: "Démarrer", source_hash: sourceHash("Démarrer") };
    expect(translationEditorLines([changed], "en", "prod").find((candidate) => candidate.key === "welcome.start")!.stale).toBe(true);
    expect(translationEditorLines([{ ...fresh, stale: true }], "en", "prod").find((candidate) => candidate.key === "welcome.start")!.stale).toBe(true);
  });

  it("saves a text as a draft with its current French source", () => {
    const saved = draftRow({ key: "welcome.title", locale: "de", environmentId: "sandbox-ulrich", value: "  Wo ist Ava? ", origin: "llm" });
    expect(saved).toMatchObject({ value: "Wo ist Ava?", status: "draft", source_text: "Où est Ava ?", origin: "llm", stale: false, entity_id: "", scope: "ui" });
    expect(translationValueProblem("welcome.title", " ")).toBe("Traduction vide.");
    expect(translationValueProblem("calling.pickingUp", "picks up")).toMatch(/\{name\}/);
    expect(translationValueProblem("calling.pickingUp", "{name} picks up…")).toBeNull();
  });
});
