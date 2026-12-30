import { describe, expect, it, vi } from "vitest";
import { loadPublicationGateInputs } from "@/services/publicationGateSources";

vi.mock("@/services/experienceOrchestration", () => ({ getCharacterRuntimeReadiness: vi.fn(async () => null) }));
vi.mock("@/services/videoTriggerService", () => ({ listVideoTriggers: vi.fn(async () => []) }));
vi.mock("@/services/settingsService", () => ({ loadQuestionnaireQuestionsSettingsFromDB: vi.fn(async () => ({})), getQuestionnaireQuestionsSettings: () => ({}) }));
vi.mock("@/services/locale", async (original) => ({
  ...await original<typeof import("@/services/locale")>(),
  loadTranslationRowsForAdmin: vi.fn(async () => []),
  questionnaireLineSources: () => [],
}));

describe("publication check of the scripted lines", () => {
  it("lists Ava as not open beside Max and Emma, and nothing for Léo", async () => {
    const { character } = await loadPublicationGateInputs();
    const owners = new Set(character!.sources.map(({ entity_id }) => entity_id));
    expect([...owners]).toEqual(["max", "emma", "ava"]);
    expect(character!.sources.find(({ entity_id }) => entity_id === "ava")!.label).toMatch(/^Ava \(inactif\) — /);
    expect(character!.sources.find(({ entity_id }) => entity_id === "max")!.label).toMatch(/^Max — /);
  });
});
