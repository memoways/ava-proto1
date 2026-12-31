import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CharacterPrompt } from "@/services/characterPromptService";

const sheet = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/services/characterPromptService", async (original) => ({
  ...await original<typeof import("@/services/characterPromptService")>(),
  loadCharacterPrompt: async () => sheet.current,
}));

import { buildMaxSystemPrompt } from "./maxAgent";
import { displayNameForCharacter } from "@/services/characterRegistry";

const CHARACTER_ID = "11111111-1111-4111-8111-111111111111";
const UPDATED_AT = "2026-12-30T15:08:35.837Z";
const NAMES = { max: "Max Munz", emma: "Emma Munz", ava: "Ava Munz", leo: "Léo Munz" } as const;
type Key = keyof typeof NAMES;

const contextOf = (key: Key) => ({
  characterKey: key, displayName: displayNameForCharacter(key), characterId: CHARACTER_ID,
  notionPageId: "22222222222242228222222222222222", environmentId: "sandbox-ulrich", promptUpdatedAt: UPDATED_AT,
});

const text = "Un texte de fiche assez long pour être lu par le compilateur.";
const sheetOf = (key: Key) => ({
  character_id: CHARACTER_ID, name: NAMES[key], updated_at: UPDATED_AT, situation_summary: text, identite_fondamentale: text, qui_tu_es: text,
  ce_que_tu_ne_fais_jamais: text, ce_que_tu_sais_utilisateur: text, dynamique_conversation: text, sujets_sensibles: text,
  profondeur_par_niveau: text, timeline: text, politique_relationnelle: "", references_intellectuelles: "", maniere_de_parler: text,
}) as unknown as CharacterPrompt;

const input = { userMessage: "Allô ?", conversationHistory: [] } as unknown as Parameters<typeof buildMaxSystemPrompt>[0];

/** 31 Dec 2026: « Léo » was compared to the key `leo` with its accent, so every reply of Léo was refused. */
describe.each(["legacy", "optimized_v3"] as const)("a sheet is recognised by its first name, accent or not (%s)", (variant) => {
  beforeEach(() => { sheet.current = null; });

  it.each(Object.keys(NAMES) as Key[])("%s answers in the three languages", async (key) => {
    sheet.current = sheetOf(key);
    for (const locale of ["fr", "en", "de"] as const) {
      const trace = await buildMaxSystemPrompt({ ...input, locale }, displayNameForCharacter(key), contextOf(key), variant);
      expect(trace.finalSystemPrompt).toContain(`Tu es ${displayNameForCharacter(key)}`);
    }
  });

  it("still refuses the sheet of another character", async () => {
    sheet.current = sheetOf("max");
    await expect(buildMaxSystemPrompt(input, "Léo", contextOf("leo"), variant)).rejects.toThrow(/attribution/);
  });
});
