import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminSettings")).fakeSupabase }));

import { ADMIN_SETTING_KEYS, applySettingChanges, saveAdminSettingChanges } from "./adminSettingsRow";
import { settingsStorageKey, setActiveEnvironment } from "./environmentContext";
import { loadDictionaryFromDB } from "./stt/dictionary";
import { ADMIN_SETTING_CASES, resetSettingCaches } from "@/test/adminSettingsCases";
import { clearFakeWrites, failFakeReads, fakeRow, fakeWrites, onNextFakeWrite, resetFakeAdminSettings, setFakeRow } from "@/test/fakeAdminSettings";

const caseOf = (key: string) => ADMIN_SETTING_CASES.find((entry) => entry.key === key)!;
/** Both rows of the reference case. */
function seed(key: string): void {
  const { prod, sandbox } = caseOf(key);
  resetFakeAdminSettings([
    { key, environment_id: "prod", value: prod },
    { key, environment_id: "sandbox-ulrich", value: sandbox },
  ]);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T12:00:00.000Z") });
  resetSettingCaches();
  setActiveEnvironment("sandbox-ulrich");
});
afterEach(() => {
  vi.useRealTimers();
  setActiveEnvironment("prod");
});

describe("mêmes objets que l'admin actuel", () => {
  it("connaît exactement les clés qui ont un écran", () => {
    expect([...ADMIN_SETTING_KEYS].sort()).toEqual(ADMIN_SETTING_CASES.map((entry) => entry.key).sort());
  });

  for (const environment of ["prod", "sandbox-ulrich", "sandbox-romed"] as const) {
    for (const { key, changes, today } of ADMIN_SETTING_CASES) {
      if (key === "ava_speech_performance" && environment === "prod") continue;
      it(`${key} dans ${environment}`, async () => {
        setActiveEnvironment(environment);
        seed(key);
        await today();
        const expected = fakeWrites();
        const browserCopy = localStorage.getItem(settingsStorageKey(key));

        resetSettingCaches();
        seed(key);
        await saveAdminSettingChanges(key, changes);
        expect(fakeWrites()).toEqual(expected);
        if (browserCopy) expect(JSON.parse(localStorage.getItem(settingsStorageKey(key))!)).toMatchObject(JSON.parse(browserCopy));
      });
    }
  }
});

describe("deux pages du même objet", () => {
  it("ne s'effacent plus, même si la seconde était ouverte avant", async () => {
    seed("ava_gameplay_settings");
    await saveAdminSettingChanges("ava_gameplay_settings", [{ path: ["TIMEOUT_SECONDS"], value: 720 }]);
    await saveAdminSettingChanges("ava_gameplay_settings", [{ path: ["RAG_TOP_K"], value: 7 }]);
    expect(fakeRow("ava_gameplay_settings", "sandbox-ulrich")).toMatchObject({
      TIMEOUT_SECONDS: 720, RAG_TOP_K: 7, SPEECH_PACE: { openWords: 30 }, champSansEcran: "gardé",
    });
    // What the current admin does instead: a page opened earlier saves its old copy.
    const { loadGameplaySettingsFromDB, saveGameplaySettingsToDB } = await import("./settingsService");
    const opened = await loadGameplaySettingsFromDB();
    await saveAdminSettingChanges("ava_gameplay_settings", [{ path: ["TIMEOUT_SECONDS"], value: 800 }]);
    await saveGameplaySettingsToDB({ ...opened, RAG_TOP_K: 9 });
    expect(fakeRow("ava_gameplay_settings", "sandbox-ulrich")).toMatchObject({ TIMEOUT_SECONDS: 720 });
  });

  it("attendent leur tour quand elles enregistrent en même temps", async () => {
    seed("ava_video_trigger_settings");
    await Promise.all([
      saveAdminSettingChanges("ava_video_trigger_settings", [{ path: ["MAX_PER_SESSION"], value: 9 }]),
      saveAdminSettingChanges("ava_video_trigger_settings", [{ path: ["MIN_TURNS_BETWEEN"], value: 6 }]),
    ]);
    expect(fakeRow("ava_video_trigger_settings", "sandbox-ulrich")).toMatchObject({ MAX_PER_SESSION: 9, MIN_TURNS_BETWEEN: 6, LIVE_TEST_MODE: true });
  });

  it("un échec ne bloque pas l'enregistrement suivant", async () => {
    seed("ava_extract_settings");
    const failed = saveAdminSettingChanges("ava_extract_settings", []);
    const next = saveAdminSettingChanges("ava_extract_settings", [{ path: ["MAX_PER_SESSION"], value: 2 }]);
    await expect(failed).rejects.toThrow("Aucun champ changé");
    await expect(next).resolves.toMatchObject({ value: { MAX_PER_SESSION: 2 }, adjusted: [] });
  });

  it("un réglage changé ailleurs entre-temps est gardé, même si ce navigateur a une vieille copie", async () => {
    seed("ava_stt_dictionary");
    await loadDictionaryFromDB();
    setFakeRow("ava_stt_provider_settings", "sandbox-ulrich", { deepgram: { model: "nova-3", punctuate: false } });
    await saveAdminSettingChanges("ava_stt_provider_settings", [{ path: ["assemblyai", "formatTurns"], value: false }]);
    expect(fakeRow("ava_stt_provider_settings", "sandbox-ulrich")).toMatchObject({ deepgram: { punctuate: false }, assemblyai: { formatTurns: false } });
  });
});

describe("clés qui ont leur propre règle", () => {
  const AVATAR = "ava_streaming_avatar_settings";

  it("un identifiant d'avatar changé depuis un bac à sable arrive en production, le reste non", async () => {
    seed(AVATAR);
    const { value, adjusted } = await saveAdminSettingChanges<{ characterIds: unknown }>(AVATAR, [
      { path: ["characterIds", "max", "tavus", "faceId"], value: "face-neuve" },
      { path: ["fallbackTimeoutMs"], value: 4000 },
    ]);
    expect(adjusted).toEqual([]);
    expect(value.characterIds).toMatchObject({ max: { tavus: { faceId: "face-neuve" } } });
    const production = fakeRow(AVATAR, "prod") as Record<string, unknown>;
    expect(production.characterIds).toEqual({ max: { tavus: { faceId: "face-neuve" } }, emma: { heygen: { avatarId: "avatar-emma", voiceId: "voix-emma" } } });
    expect(production).toMatchObject({ activeProvider: "tavus" });
    expect(production).not.toHaveProperty("fallbackTimeoutMs");
    const sandbox = fakeRow(AVATAR, "sandbox-ulrich") as Record<string, unknown>;
    expect(sandbox).toMatchObject({ fallbackTimeoutMs: 4000, activeProvider: "heygen" });
    expect(sandbox).not.toHaveProperty("characterIds");
  });

  it("retirer un identifiant ne le fait pas revenir", async () => {
    seed(AVATAR);
    setFakeRow(AVATAR, "prod", { characterLinks: { max: { provider: "tavus" } }, characterIds: { max: { tavus: { faceId: "face-max" } } } });
    const { adjusted } = await saveAdminSettingChanges(AVATAR, [{ path: ["characterIds", "max", "tavus", "faceId"], value: "" }]);
    expect(adjusted).toEqual([]);
    expect(JSON.stringify(fakeRow(AVATAR, "prod"))).not.toContain("face-max");
  });

  it("un identifiant répété dans un lien ou un visage est refusé", async () => {
    seed(AVATAR);
    for (const path of [["characterLinks", "emma", "avatarId"], ["tavus", "characters", "max", "faceId"]]) {
      await expect(saveAdminSettingChanges(AVATAR, [{ path, value: "x" }])).rejects.toThrow("characterIds");
    }
    expect(fakeWrites()).toEqual([]);
  });

  it("si la production ne se relit pas, les identifiants partagés ne sont pas vidés", async () => {
    seed(AVATAR);
    // The first read (both rows) works, the loader's own read of production fails.
    failFakeReads((_key, environments) => environments.length === 1 && environments[0] === "prod");
    await expect(saveAdminSettingChanges(AVATAR, [{ path: ["fallbackTimeoutMs"], value: 4000 }])).rejects.toThrow("rien n'a été enregistré");
    expect(fakeWrites()).toEqual([]);
  });

  it("le jeu des voix est refusé en production et sa version contrôlée", async () => {
    seed("ava_speech_performance");
    setActiveEnvironment("prod");
    const change = [{ path: ["enabled"], value: false }];
    await expect(saveAdminSettingChanges("ava_speech_performance", change)).rejects.toThrow("bac à sable");
    expect(fakeWrites()).toEqual([]);
    setActiveEnvironment("sandbox-ulrich");
    const { value } = await saveAdminSettingChanges<Record<string, unknown>>("ava_speech_performance", change);
    expect(value).toMatchObject({ enabled: false, version: "2026-12-23T12:00:00.000Z", gradiumPausesEnabled: true, champSansEcran: "gardé" });
  });

  it("les voix et les forfaits s'écrivent en production seulement", async () => {
    for (const key of ["ava_tts_character_voices", "billing.service_plans"]) {
      seed(key);
      await saveAdminSettingChanges(key, caseOf(key).changes);
      expect(fakeWrites().map((write) => write.environment_id)).toEqual(["prod"]);
    }
    expect(fakeRow("billing.service_plans", "prod")).toMatchObject({ plans: { elevenlabs: { monthlyFeeUsd: 99 }, tavus: { monthlyFeeUsd: 59, included: 100 } } });
  });

  it("la compression garde les autres personnages et confirme le niveau par défaut", async () => {
    seed("ava_character_sheet_compression");
    const { adjusted } = await saveAdminSettingChanges("ava_character_sheet_compression", [
      { path: ["byCharacter", "max"], value: "full" }, { path: ["byCharacter", "emma"], value: "current" },
    ]);
    expect(adjusted).toEqual([]);
    expect(fakeRow("ava_character_sheet_compression", "sandbox-ulrich")).toEqual({ byCharacter: { emma: "current" } });
  });

  it("un festival impossible est refusé avant l'écriture", async () => {
    seed("festival_budget");
    await expect(saveAdminSettingChanges("festival_budget", [{ path: ["startsOn"], value: null }, { path: ["endsOn"], value: "2027-01-30" }])).rejects.toThrow("premier jour");
    expect(fakeWrites()).toEqual([]);
  });
});

describe("refus et relecture", () => {
  it("refuse une clé sans fonction connue", async () => {
    resetFakeAdminSettings();
    for (const key of ["public_access.password", "ava_questionnaire_followup_settings", "ava_inconnue", "toString"]) {
      await expect(saveAdminSettingChanges(key, [{ path: ["a"], value: 1 }])).rejects.toThrow("Réglage inconnu");
    }
    expect(fakeWrites()).toEqual([]);
  });

  it("n'écrit rien quand la lecture échoue, pour chaque clé", async () => {
    for (const { key, changes } of ADMIN_SETTING_CASES) {
      seed(key);
      // A stale copy in this browser must not be saved as if it were the database.
      localStorage.setItem(settingsStorageKey(key), JSON.stringify({ vieux: true }));
      failFakeReads(() => true);
      await expect(saveAdminSettingChanges(key, changes), key).rejects.toBeTruthy();
      expect(fakeWrites(), key).toEqual([]);
    }
  });

  it("sans ligne en base, part des défauts du code et non d'une vieille copie", async () => {
    resetFakeAdminSettings();
    localStorage.setItem(settingsStorageKey("ava_extract_settings"), JSON.stringify({ ENABLED: true, MAX_PER_SESSION: 99 }));
    await saveAdminSettingChanges("ava_extract_settings", [{ path: ["MIN_TURNS_BETWEEN"], value: 4 }]);
    expect(fakeRow("ava_extract_settings", "sandbox-ulrich")).toMatchObject({ ENABLED: false, MAX_PER_SESSION: 0, MIN_TURNS_BETWEEN: 4 });
  });

  it("dit quand la valeur enregistrée n'est pas celle demandée", async () => {
    seed("ava_llm_settings");
    const { adjusted } = await saveAdminSettingChanges("ava_llm_settings", [{ path: ["LLM_TOP_P"], value: 1 }, { path: ["LLM_TEMPERATURE"], value: 0.5 }]);
    expect(adjusted).toEqual([{ path: ["LLM_TOP_P"], asked: 1, saved: 0.9 }]);
  });

  it("ne dit pas « enregistré » quand la relecture échoue", async () => {
    seed("ava_extract_settings");
    const save = saveAdminSettingChanges("ava_extract_settings", [{ path: ["MAX_PER_SESSION"], value: 3 }]);
    onNextFakeWrite(() => failFakeReads(() => true));
    await expect(save).rejects.toThrow("relecture a échoué");
    expect(fakeWrites()).toHaveLength(1);
  });

  it("n'écrit pas dans un autre environnement choisi entre-temps", async () => {
    seed("ava_extract_settings");
    const save = saveAdminSettingChanges("ava_extract_settings", [{ path: ["MAX_PER_SESSION"], value: 3 }]);
    setActiveEnvironment("prod");
    await expect(save).rejects.toThrow("environnement a changé");
    expect(fakeWrites()).toEqual([]);
  });
});

describe("applySettingChanges", () => {
  it("pose les champs changés sans toucher l'objet reçu", () => {
    const value = { a: { b: 1, c: 2 }, liste: [1, 2] };
    expect(applySettingChanges<object>(value, [{ path: ["a", "b"], value: 5 }, { path: ["x", "y"], value: 1 }, { path: ["liste"], value: [3] }, { path: ["a", "c"], value: undefined }]))
      .toEqual({ a: { b: 5 }, x: { y: 1 }, liste: [3] });
    expect(value).toEqual({ a: { b: 1, c: 2 }, liste: [1, 2] });
  });

  it("refuse un chemin vide, dangereux ou à travers une valeur simple", () => {
    for (const path of [[], [""], ["__proto__", "x"], ["a", "constructor"], ["liste", "0"], ["n", "x"]]) {
      expect(() => applySettingChanges({ a: {}, liste: [1], n: 2 }, [{ path, value: 1 }])).toThrow("invalide");
    }
  });
});
