import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("../openRouterLLM", () => ({ callLLM: vi.fn() }));

import { UI_TEXT_KEYS } from "./catalog";
import {
  DRAFT_BATCH_SIZE,
  MAX_DRAFT_CALL_TOKENS,
  MAX_DRAFT_COST_USD,
  MAX_DRAFT_SCHEMA_CHARS,
  MAX_DRAFT_TEXTS,
  draftBatches,
  draftCallMaxTokens,
  draftKeyBatches,
  draftResponseFormat,
  buildDraftMessages,
  buildLineDraftMessages,
  buildQuestionnaireDraftMessages,
  buildVideoTextDraftMessages,
  estimateTranslationDrafts,
  formatUsd,
  generateTranslationDrafts,
  parseDraftAnswer,
} from "./translationDrafts";

describe("LLM drafts of interface translations", () => {
  it("estimates the whole catalogue (lot M3b) at about three cents, in a few calls, and allows it", () => {
    const estimate = estimateTranslationDrafts(UI_TEXT_KEYS);
    expect(estimate.allowed).toBe(true);
    expect(estimate.calls).toBe(draftKeyBatches(UI_TEXT_KEYS).length);
    expect(estimate.calls).toBeLessThanOrEqual(8);
    expect(estimate.costUsd).toBeGreaterThan(0.005);
    expect(estimate.costUsd).toBeLessThan(0.04);
    expect(formatUsd(0.004)).toBe("< 0,01 $");
    expect(formatUsd(0.034)).toBe("0,03 $");
    expect(draftBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("keeps every call within proxy-llm's bounds (max_tokens and schema size)", () => {
    const batches = draftKeyBatches(UI_TEXT_KEYS);
    expect(batches.flat()).toEqual([...UI_TEXT_KEYS]);
    for (const batch of batches) {
      expect(batch.length).toBeLessThanOrEqual(DRAFT_BATCH_SIZE);
      expect(draftCallMaxTokens(batch)).toBeLessThanOrEqual(MAX_DRAFT_CALL_TOKENS);
      expect(JSON.stringify(draftResponseFormat(batch).json_schema.schema).length).toBeLessThanOrEqual(MAX_DRAFT_SCHEMA_CHARS);
    }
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

  it("passes German the register of the French text (lot M9a: « tu » → « du », « vous » → « Sie »), English unchanged", () => {
    const german = [
      buildDraftMessages(["welcome.title"], "de")[0].content,
      buildLineDraftMessages(["Allô ?"], "Max", "de")[0].content,
      buildQuestionnaireDraftMessages(["Qu'avez-vous ressenti ?"], "", "de")[0].content,
    ];
    for (const system of german) {
      expect(system).toContain("« tu » becomes « du »");
      expect(system).toContain("formal « Sie »");
    }
    expect(german[0]).not.toContain("informal (French");
    expect(buildVideoTextDraftMessages(["Une porte"], "", "de")[0].content).not.toContain("Sie");
    const english = [
      buildDraftMessages(["welcome.title"], "en")[0].content,
      buildLineDraftMessages(["Allô ?"], "Max", "en")[0].content,
      buildQuestionnaireDraftMessages(["Qu'avez-vous ressenti ?"], "", "en")[0].content,
    ];
    expect(english[0]).toContain("Keep the tone: short, warm, informal (French « tu » becomes the informal register of the target language when it has one).");
    for (const system of english) expect(system).not.toContain("Register:");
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
    expect(llm).toHaveBeenCalledTimes(draftKeyBatches(UI_TEXT_KEYS).length);
    for (const call of llm.mock.calls as unknown as Array<[unknown, { max_tokens: number }]>) {
      expect(call[1].max_tokens).toBeLessThanOrEqual(MAX_DRAFT_CALL_TOKENS);
    }
    // A French text with markers whose stand-in answer lost them is refused; every other one is drafted.
    expect(Object.keys(result.drafts).length + result.rejected.length).toBe(UI_TEXT_KEYS.length);
    expect(result.drafts["calling.pickingUp"]).toBe("{name} picks up…");
    expect(result.drafts["welcome.start"]).toBe("EN welcome.start");
  });
});
