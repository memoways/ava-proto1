import { afterEach, describe, expect, it } from "vitest";
import { callStateFromHistory } from "@/services/callState";
import { LOCALES, type Locale } from "@/services/locale/locales";
import { resetSessionLocaleForTests, setSessionLocale } from "@/services/locale/runtime";
import { buildSouvenirSearch } from "@/services/prd4Orchestrator";
import { matchThresholdForLocale } from "./ragLocaleThreshold";
import { getGameplaySettings } from "@/services/settingsService";

const search = () => buildSouvenirSearch({
  callState: callStateFromHistory([]), activeCharacter: "emma", userMessage: "How are you?", recentConversation: [],
  characterContext: { characterKey: "emma", displayName: "Emma", characterId: "11111111-1111-4111-8111-111111111111",
    notionPageId: "22222222222242228222222222222222", environmentId: "sandbox-ulrich", promptUpdatedAt: "2026-12-30T15:08:35.837Z" },
  gameplay: { ...getGameplaySettings(), RAG_MATCH_THRESHOLD: 0.35 }, promptVariant: "optimized_v3",
}).search.matchThreshold;

/** 31 Dec 2026: an English question resembles the French souvenirs less, and lost 43 % of the right ones. */
describe("similarity threshold of the souvenirs, by session language", () => {
  afterEach(() => resetSessionLocaleForTests());

  it.each<[Locale, number]>([["fr", 0.35], ["en", 0.25], ["de", 0.25]])("a session in %s searches from %s", (locale, expected) => {
    expect(LOCALES).toContain(locale);
    setSessionLocale(locale);
    expect(search()).toBe(expected);
  });

  it("keeps the French value as set, never goes below zero, and lowers the server default", () => {
    expect(matchThresholdForLocale(undefined, "fr")).toBeUndefined();
    expect(matchThresholdForLocale(undefined, "de")).toBe(0.2);
    expect(matchThresholdForLocale(0.05, "en")).toBe(0);
  });
});
