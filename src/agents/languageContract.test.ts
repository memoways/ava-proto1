import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/openRouterLLM", () => ({ callLLM: vi.fn(), callLLMWithUsage: vi.fn(), streamLLM: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
vi.mock("@/services/debugLogger", () => ({ debugLogger: { log: vi.fn() } }));
vi.mock("@/services/settingsService", () => ({
  getGameplaySettings: vi.fn(() => ({ MAX_PROMPT_VARIANT: "compact_v1" })),
  getLLMSettings: vi.fn(),
  getAntiHallucinationValidatorSettings: vi.fn(),
  isReasoningEnabledForModel: vi.fn(() => false),
}));
vi.mock("@/services/characterPromptService", async () => {
  const sheet = {
    character_id: "max-id", name: "Max Lorenzo", updated_at: null,
    situation_summary: "Présent de Max.", identite_fondamentale: "Max, cinéaste.",
    qui_tu_es: "Tu es réservé et tu tutoies.", dynamique_conversation: "Tu réponds court.",
    ce_que_tu_ne_fais_jamais: "Tu ne mens pas.", timeline: "2019 : départ d'Ava.",
  };
  return {
    buildCharacterPromptSections: vi.fn(() => "## FICHE PERSONNAGE\nTu es réservé."),
    loadCharacterPrompt: vi.fn(async () => sheet),
    loadCharacterPromptByName: vi.fn(async () => sheet),
    clearCharacterPromptCache: vi.fn(),
  };
});

import { resetSessionLocaleForTests, setSessionLocale } from "@/services/locale/runtime";
import { LOCALES } from "@/services/locale/locales";
import { applyLanguageContract, buildLanguageContract, LANGUAGE_CONTRACT_KEY } from "./languageContract";
import { buildMaxSystemPrompt } from "./maxAgent";

const input = { conversationHistory: [], userMessage: "Where is she?", ragContext: "Souvenir : la plage." };
const variants = ["legacy", "compact_v1", "rich_v2", "optimized_v3"] as const;
const english = LOCALES[1];

afterEach(() => resetSessionLocaleForTests());

describe("language contract", () => {
  it.each(variants)("leaves the French %s prompt without any contract", async (variant) => {
    const implicit = await buildMaxSystemPrompt(input, "Max", undefined, variant);
    const explicit = await buildMaxSystemPrompt({ ...input, locale: LOCALES[0] }, "Max", undefined, variant);
    expect(explicit).toEqual(implicit);
    expect(implicit.finalSystemPrompt).toContain("à la première personne, en français");
    expect(implicit.finalSystemPrompt).not.toContain("LANGUE DE LA CONVERSATION");
    expect(applyLanguageContract(implicit, LOCALES[0])).toBe(implicit);
  });

  it.each(variants)("makes the %s prompt answer in the session language and keeps the French facts", async (variant) => {
    const french = await buildMaxSystemPrompt(input, "Max", undefined, variant);
    setSessionLocale(english);
    const trace = await buildMaxSystemPrompt(input, "Max", undefined, variant);
    expect(trace.finalSystemPrompt).toContain("à la première personne, en anglais");
    expect(trace.finalSystemPrompt).not.toContain("à la première personne, en français");
    expect(trace.finalSystemPrompt.endsWith(buildLanguageContract(english))).toBe(true);
    // Everything but the language rule is the French prompt, character for character.
    expect(trace.finalSystemPrompt.replace(`\n\n${buildLanguageContract(english)}`, "")
      .replace("à la première personne, en anglais", "à la première personne, en français")).toBe(french.finalSystemPrompt);
    expect(trace.technicalRules).toContain("en anglais");
    expect(trace.injectedSections.at(-1)?.key).toBe(LANGUAGE_CONTRACT_KEY);
    expect(trace.budget?.totalSystemChars).toBe(trace.finalSystemPrompt.length);
  });
});
