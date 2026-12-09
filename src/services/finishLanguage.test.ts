// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  save: vi.fn(async (rows: unknown[]) => rows),
  setStatus: vi.fn(async (rows: unknown[]) => ({ confirmed: rows, failed: [] as { key: string; reason: string }[] })),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/services/locale", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/locale")>()),
  saveTranslationDrafts: store.save,
  setTranslationStatuses: store.setStatus,
}));

import {
  UI_TEXT_KEYS,
  characterLineField,
  characterLineRow,
  draftRow,
  frenchUiText,
  gateDraftRow,
  publicationGateReport,
  questionnaireLineField,
  questionnaireLineRow,
  videoTextField,
  videoTextRow,
  type GateSource,
  type PublicationGateInputs,
  type TranslationRow,
} from "@/services/locale";
import { lineDraftBatches } from "@/services/locale/translationDrafts";
import { generateMissingDrafts, missingDraftJobs, missingDraftPlan, validateAllTranslations } from "./finishLanguage";

const MAX_LINE = "C’est bien Max. Reprenons.";
const QUESTION = "Qu'avez-vous ressenti ?";
const maxSource: GateSource = { scope: "character", entity_id: "max", field: characterLineField(MAX_LINE), french: MAX_LINE, label: "Max" };
const questionSource: GateSource = { scope: "questionnaire", entity_id: "question", field: questionnaireLineField(QUESTION), french: QUESTION, label: "Q" };
const videoSource = (title: string): GateSource => ({ scope: "video", entity_id: `n-${title}`, field: videoTextField("title", title), french: title, label: title });

function uiRow(key: (typeof UI_TEXT_KEYS)[number], status: TranslationRow["status"]): TranslationRow {
  const markers = frenchUiText(key).match(/\{[a-zA-Z]+\}/g) ?? [];
  return { ...draftRow({ key, locale: "en", value: ["EN", ...markers].join(" "), origin: "llm" }), status };
}

function report(overrides: Partial<PublicationGateInputs> = {}) {
  return publicationGateReport({
    ui: { sources: [], rows: UI_TEXT_KEYS.map((key, index) => uiRow(key, index < 2 ? "draft" : "validated")) },
    character: { sources: [maxSource], rows: [] },
    questionnaire: { sources: [questionSource], rows: [questionnaireLineRow({ french: QUESTION, locale: "en", value: "Feel?", origin: "llm" })] },
    video: { sources: [videoSource("Le port"), videoSource("La gare")], rows: [] },
    ...overrides,
  }, "en");
}

describe("finishing a language (lot M10c)", () => {
  beforeEach(() => {
    store.save.mockClear();
    store.setStatus.mockClear();
  });

  it("writes the same rows as each scope's own builder", () => {
    const strip = (row: TranslationRow) => ({ ...row });
    expect(strip(gateDraftRow(maxSource, "en", " It's Max. ", "llm"))).toEqual(characterLineRow({ character: "max", french: MAX_LINE, locale: "en", value: "It's Max.", origin: "llm" }));
    expect(gateDraftRow(questionSource, "en", "Feel?", "llm")).toEqual(questionnaireLineRow({ french: QUESTION, locale: "en", value: "Feel?", origin: "llm" }));
    expect(gateDraftRow(videoSource("Le port"), "en", "The harbour", "llm"))
      .toEqual(videoTextRow({ video: { id: "x", notion_id: "n-Le port" }, field: "title", french: "Le port", locale: "en", value: "The harbour", origin: "llm" }));
  });

  it("batches lines within the per-call bound", () => {
    const long = "x".repeat(3000);
    expect(lineDraftBatches(["a", long, "b", long]).map((batch) => batch.length)).toEqual([3, 1]);
    expect(lineDraftBatches(Array.from({ length: 130 }, (_, index) => `t${index}`)).map((batch) => batch.length)).toEqual([60, 60, 10]);
  });

  it("plans one call per character and one for the other scopes, with the cost", () => {
    const jobs = missingDraftJobs(report());
    expect(jobs.map((job) => job.kind === "ui" ? "ui" : `${job.scope}:${job.owner}:${job.lines.length}`)).toEqual(["character:max:1", "video::2"]);
    const plan = missingDraftPlan(report());
    expect(plan).toMatchObject({ texts: 3, calls: 2 });
    expect(plan.costUsd).toBeGreaterThan(0);
  });

  it("generates and saves drafts for every missing text; a failed call is counted, not thrown", async () => {
    const llm = vi.fn()
      .mockResolvedValueOnce(JSON.stringify({ 1: "It's Max. Let's go on." }))
      .mockRejectedValueOnce(new Error("timeout"));
    const result = await generateMissingDrafts(report(), llm);
    expect(result).toEqual({ saved: 1, unanswered: 2, failedCalls: 1 });
    expect(store.save).toHaveBeenCalledWith([gateDraftRow(maxSource, "en", "It's Max. Let's go on.", "llm")]);
  });

  it("validates every draft or reviewed, up-to-date translation in one call, never a stale one", async () => {
    const stale = { ...questionnaireLineRow({ french: QUESTION, locale: "en", value: "Feel?", origin: "llm" }), stale: true };
    const result = await validateAllTranslations(report({ questionnaire: { sources: [questionSource], rows: [stale] } }), "admin");
    const rows = store.setStatus.mock.calls[0][0] as TranslationRow[];
    expect(rows.map((row) => row.field)).toEqual([UI_TEXT_KEYS[0], UI_TEXT_KEYS[1]]);
    expect(store.setStatus.mock.calls[0].slice(1)).toEqual(["validated", "admin"]);
    expect(result).toEqual({ confirmed: 2, failed: [] });
  });
});
