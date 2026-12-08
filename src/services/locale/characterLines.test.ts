import { afterEach, describe, expect, it, vi } from "vitest";

const rows: Array<{ entity_id: string; field: string; value: string }> = [];
const select = vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(async () => ({ data: rows, error: null })) })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(() => ({ select })) } }));

import { characterRecallGreeting, characterRecoveryLine, createInitialGreetingSelector, scriptedCharacterSources } from "@/services/characterConversationContinuity";
import { characterLineField, characterLineRow, loadCharacterLines, resetCharacterLinesForTests, sayCharacterLine } from "./characterLines";
import { DEFAULT_LOCALE, LOCALES } from "./locales";
import { resetSessionLocaleForTests, setSessionLocale } from "./runtime";
import { estimateLineDrafts, generateLineDrafts, MAX_DRAFT_COST_USD } from "./translationDrafts";

const english = LOCALES[1];
const opening = "Allô. Max à l’appareil. Je vous écoute.";
const translate = (french: string) => `EN(${french})`;

function seedTranslations() {
  rows.splice(0, rows.length, ...scriptedCharacterSources("max", opening)
    .map((french) => ({ entity_id: "max", field: characterLineField(french), value: translate(french) })));
}

afterEach(() => {
  rows.splice(0);
  select.mockClear();
  resetCharacterLinesForTests();
  resetSessionLocaleForTests();
  vi.restoreAllMocks();
});

describe("scripted character lines", () => {
  it("speaks French without any read", async () => {
    await loadCharacterLines(DEFAULT_LOCALE);
    expect(select).not.toHaveBeenCalled();
    expect(createInitialGreetingSelector()("call", "prod", "max", opening)).toBe(opening);
    expect(characterRecallGreeting("max", [], opening)).toBe(opening);
  });

  it("speaks the translated greeting, recall and recovery lines", async () => {
    seedTranslations();
    setSessionLocale(english);
    await loadCharacterLines();
    const select_ = createInitialGreetingSelector();
    expect(select_("call", "prod", "max", opening)).toBe(translate(opening));
    expect(select_("call", "prod", "max", opening)).toBe(translate(opening));
    expect(characterRecallGreeting("max", [], opening)).toBe(translate(opening));
    const first = characterRecoveryLine("max", []);
    expect(first.startsWith("EN(")).toBe(true);
    // A translated line already heard is not repeated while others remain.
    const history = [{ role: "max" as const, content: first, timestamp: 1, spokenWith: "max" as const }];
    expect(characterRecoveryLine("max", history)).not.toBe(first);
  });

  it("falls back to the French line and reports it once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    setSessionLocale(english);
    await loadCharacterLines();
    expect(sayCharacterLine("max", "Reprenez, je vous écoute.")).toBe("Reprenez, je vous écoute.");
    sayCharacterLine("max", "Reprenez, je vous écoute.");
    expect(warn.mock.calls.length + error.mock.calls.length).toBe(1);
  });

  it("lists the French sources and saves a draft keyed by the French line", () => {
    const sources = scriptedCharacterSources("emma", null);
    expect(sources).toContain("Allô ?");
    expect(new Set(sources).size).toBe(sources.length);
    expect(characterLineRow({ character: "emma", french: "Allô ?", locale: "en", value: " Hello? ", origin: "human" }))
      .toMatchObject({ scope: "character", entity_id: "emma", field: characterLineField("Allô ?"), value: "Hello?", status: "draft" });
  });

  it("drafts every line within the displayed estimate", async () => {
    const lines = scriptedCharacterSources("max", opening);
    expect(estimateLineDrafts(lines).costUsd).toBeLessThan(MAX_DRAFT_COST_USD);
    const llm = vi.fn(async () => JSON.stringify({ "1": "Hello.", "2": "" }));
    const drafts = await generateLineDrafts(lines.slice(0, 2), "Max", "en", llm);
    expect([...drafts]).toEqual([[lines[0], "Hello."]]);
  });
});
