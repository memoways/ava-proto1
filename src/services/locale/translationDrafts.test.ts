import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("../openRouterLLM", () => ({ callLLM: vi.fn() }));

import { UI_TEXT_KEYS } from "./catalog";
import {
  DRAFT_BATCH_SIZE,
  MAX_DRAFT_COST_USD,
  MAX_DRAFT_TEXTS,
  draftBatches,
  buildDraftMessages,
  estimateTranslationDrafts,
  formatUsd,
  generateTranslationDrafts,
  parseDraftAnswer,
} from "./translationDrafts";

describe("LLM drafts of interface translations", () => {
  it("estimates the whole catalogue (lot M3b) at about two cents, in calls of 60 texts, and allows it", () => {
    const estimate = estimateTranslationDrafts(UI_TEXT_KEYS);
    expect(estimate.allowed).toBe(true);
    expect(estimate.calls).toBe(Math.ceil(UI_TEXT_KEYS.length / DRAFT_BATCH_SIZE));
    expect(estimate.costUsd).toBeGreaterThan(0.005);
    expect(estimate.costUsd).toBeLessThan(0.03);
    expect(formatUsd(0.004)).toBe("< 0,01 $");
    expect(formatUsd(0.034)).toBe("0,03 $");
    expect(draftBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("refuses an empty selection or one above the limits", () => {
    expect(estimateTranslationDrafts([]).allowed).toBe(false);
    const many = Array.from({ length: MAX_DRAFT_TEXTS + 1 }, () => UI_TEXT_KEYS[0]);
    expect(estimateTranslationDrafts(many).reason).toMatch(/Plus de/);
    expect(MAX_DRAFT_COST_USD).toBeLessThanOrEqual(0.05);
  });

  it("sends the French, the screen and the notes, never other data", () => {
    const [system, user] = buildDraftMessages(["welcome.title", "calling.pickingUp"], "de");
    expect(system.content).toContain("German");
    expect(system.content).toContain("{marker}");
    expect(JSON.parse(user.content)).toEqual({
      "welcome.title": { fr: "Où est Ava ?", screen: "Accueil", note: "Titre du film." },
      "calling.pickingUp": { fr: "{name} décroche…", screen: "Appel", note: "{name} : prénom du personnage." },
    });
  });

  it("keeps only usable answers", () => {
    const keys = ["welcome.start", "calling.pickingUp", "welcome.resume"] as const;
    const result = parseDraftAnswer('```json\n{"welcome.start":"Start","calling.pickingUp":"Max picks up…","welcome.resume":"  "}\n```', keys);
    expect(result.drafts).toEqual({ "welcome.start": "Start" });
    expect(result.rejected).toEqual(["calling.pickingUp", "welcome.resume"]);
    expect(parseDraftAnswer("not json", keys).rejected).toEqual([...keys]);
  });

  it("calls the model once, through proxy-llm, with a strict JSON schema", async () => {
    const llm = vi.fn(async () => '{"welcome.start":"Start","calling.pickingUp":"{name} picks up…"}');
    const result = await generateTranslationDrafts(["welcome.start", "calling.pickingUp"], "en", llm);
    expect(result.drafts).toEqual({ "welcome.start": "Start", "calling.pickingUp": "{name} picks up…" });
    expect(llm).toHaveBeenCalledTimes(1);
    const options = (llm.mock.calls[0] as unknown[])[1] as { feature_key: string; response_format: { json_schema: { schema: { required: string[] } } } };
    expect(options.feature_key).toBe("translation_draft");
    expect(options.response_format.json_schema.schema.required).toEqual(["welcome.start", "calling.pickingUp"]);
    await expect(generateTranslationDrafts([], "en", llm)).rejects.toThrow("Aucun texte");
    expect(llm).toHaveBeenCalledTimes(1);
  });

  it("sends a large request in batches and merges the answers", async () => {
    const llm = vi.fn(async (messages: Array<{ content: string }>) => {
      const keys = Object.keys(JSON.parse(messages[1].content) as Record<string, unknown>);
      return JSON.stringify(Object.fromEntries(keys.map((key) => [key, key === "calling.pickingUp" ? "{name} picks up…" : `EN ${key}`])));
    });
    const result = await generateTranslationDrafts(UI_TEXT_KEYS, "en", llm as never);
    expect(llm).toHaveBeenCalledTimes(Math.ceil(UI_TEXT_KEYS.length / DRAFT_BATCH_SIZE));
    // A French text with markers whose stand-in answer lost them is refused; every other one is drafted.
    expect(Object.keys(result.drafts).length + result.rejected.length).toBe(UI_TEXT_KEYS.length);
    expect(result.drafts["calling.pickingUp"]).toBe("{name} picks up…");
    expect(result.drafts["welcome.start"]).toBe("EN welcome.start");
  });
});
