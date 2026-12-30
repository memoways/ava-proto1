import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeCanonicalPresentFixture } from "@/agents/__fixtures__/canonicalPresentFixture";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeAnswer, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeWrites } from "@/test/fakeAdminSettings";
import { getActiveEnvironment } from "./environmentContext";
import { checkCharacterSheets, playableKey } from "./characterSheetCheck";
import { getGameplaySettings, saveGameplaySettings } from "./settingsService";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const RUNTIME = "get_character_runtime_readiness_for_environment";
const ID = "22222222-2222-4222-8222-222222222222";
const UPDATED = "2026-12-28T19:13:00+00:00";

/** Emma as the database holds her; the real compiler of the game runs on it. */
const emma = (over: Record<string, unknown> = {}, runtime: Record<string, unknown> = {}) => {
  const { name, ...sheet } = makeCanonicalPresentFixture("emma");
  setFakeTable("character_prompts", [{ ...sheet, character_id: ID, environment_id: getActiveEnvironment(), characters: { name }, updated_at: UPDATED, ...over }]);
  setFakeAnswer(RUNTIME, [{ character_key: "emma", display_name: "Emma", character_id: ID, notion_page_id: "30462322-e595-8005-bebf-dc7119043a7d", environment_id: getActiveEnvironment(), prompt_updated_at: UPDATED,
    opening_line: "Allô ?", portrait_url: "emma.jpg", tts_provider: "gradium", tts_voice_id: "voix", ready: true, ...runtime }]);
};
const check = async () => (await checkCharacterSheets(["emma"]))[0];

describe("contrôle des fiches", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient();
    saveGameplaySettings({ MAX_PROMPT_VARIANT: "optimized_v3" });
    emma();
  });

  it("une fiche normale peut répondre, sans rien écrire", async () => {
    expect(getGameplaySettings().MAX_PROMPT_VARIANT).toBe("optimized_v3");
    const result = await check();
    expect(result).toMatchObject({ key: "emma", name: "Emma", status: "ok", notes: [] });
    expect(result.requestChars).toBeGreaterThan(5_000);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("une « Situation actuelle » bien plus longue ne rend pas muet", async () => {
    emma({ situation_summary: "Emma est dans la cuisine et attend un appel. ".repeat(250).trim() });
    expect((await check()).status).toBe("ok");
  });

  it("avertit près de la limite du serveur, et bloque au-delà", async () => {
    emma({ situation_summary: "Emma est dans la cuisine et attend un appel. ".repeat(2_100).trim() });
    const near = await check();
    expect(near.status).toBe("watch");
    expect(near.notes.join(" ")).toContain("approche de la taille acceptée");
    emma({ situation_summary: "Emma est dans la cuisine et attend un appel. ".repeat(3_000).trim() });
    expect(await check()).toMatchObject({ status: "blocked", notes: [expect.stringContaining("Demande trop longue")] });
  });

  it("nomme les champs obligatoires vides", async () => {
    emma({ timeline: " ", situation_summary: "" });
    expect(await check()).toMatchObject({ status: "blocked", notes: ["Champs obligatoires vides : « Situation actuelle », « Timeline »."] });
  });

  it("voit une fiche attribuée au mauvais personnage ou d'une autre version", async () => {
    emma({ characters: { name: "Max Lorenzo" } });
    expect(await check()).toMatchObject({ status: "blocked", notes: [expect.stringContaining("attribution ou version incorrecte")] });
    emma({ updated_at: "2026-12-22T10:00:00+00:00" });
    expect(await check()).toMatchObject({ status: "blocked", notes: [expect.stringContaining("attribution ou version incorrecte")] });
  });

  it("sans fiche dans l'environnement : ne peut pas répondre", async () => {
    setFakeAnswer(RUNTIME, []);
    expect(await check()).toMatchObject({ status: "blocked", notes: ["Aucune fiche utilisable dans cet environnement."] });
  });

  it("un appel que le jeu refuserait n'est pas « peut répondre »", async () => {
    emma({}, { ready: false, portrait_url: null });
    expect(await check()).toMatchObject({ status: "blocked", notes: [expect.stringContaining("il manque portrait")] });
    emma({}, { ready: false });
    expect(await check()).toMatchObject({ status: "blocked", notes: [expect.stringContaining("validations")] });
    emma({}, { enabled: false, ready: false });
    expect(await check()).toMatchObject({ status: "blocked", notes: [expect.stringContaining("désactivé")] });
  });

  it("réglages illisibles : non vérifié, au lieu de juger sur la copie du navigateur", async () => {
    failFakeReads(() => true);
    expect(await check()).toMatchObject({ status: "unknown", notes: [expect.stringContaining("Contrôle impossible")] });
  });

  it("une lecture refusée est « non vérifiée », jamais « tout va bien »", async () => {
    failFake(RUNTIME, "réseau coupé");
    expect(await check()).toMatchObject({ status: "unknown", notes: ["Contrôle impossible : réseau coupé"] });
  });

  it("contrôle Ava là où elle a une fiche, se tait là où elle n'en a pas, et reconnaît Léo", async () => {
    // No sheet here: her absence is expected, Max and Emma are still reported.
    setFakeAnswer(RUNTIME, []);
    expect((await checkCharacterSheets()).map((item) => item.name)).toEqual(["Max", "Emma"]);
    setFakeAnswer(RUNTIME, [{ character_key: "ava", display_name: "Ava", character_id: null, prompt_updated_at: null, ready: false, enabled: false }]);
    expect((await checkCharacterSheets(["ava"]))).toEqual([]);
    // Switched on without a sheet: a failed synchronisation must not stay silent.
    setFakeAnswer(RUNTIME, [{ character_key: "ava", display_name: "Ava", character_id: null, prompt_updated_at: null, ready: false, enabled: true }]);
    expect((await checkCharacterSheets(["ava"])).map((item) => item.status)).toEqual(["blocked"]);
    emma({}, { character_key: "ava", display_name: "Ava" });
    expect((await checkCharacterSheets(["ava"])).map((item) => item.name)).toEqual(["Ava"]);
    expect([playableKey("Max Lorenzo"), playableKey("Emma Munz"), playableKey("Ava"), playableKey("Léo"), playableKey(undefined)]).toEqual(["max", "emma", "ava", "leo", null]);
  });
});
