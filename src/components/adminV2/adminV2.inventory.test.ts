// @vitest-environment node
/**
 * Nothing of the current admin may be lost on the way to the new one (docs/plan_admin_v2.md).
 * Two inventories say what exists today; this test says when the code and the inventories part.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adminElements, adminScreenFiles } from "@/test/adminElements";
import { typedSettingFields, TYPED_SETTING_KEYS } from "@/test/settingFields";
import { pageGaps, REDONE_PAGES } from "./redonePages";

interface Setting { id: string; page: string; key: string; field: string | null }
interface AdminFunction { id: string; page: string; file: string; elements?: string[] }

const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const settings: Setting[] = read("docs/inventaire_reglages_admin.json").settings;
const functions: AdminFunction[] = read("docs/inventaire_fonctions_admin.json").fonctions;
const known: Record<string, string[]> = read("docs/inventaire_elements_admin.json").elements;

/** « <personnage>, {device}, ${langue} » stand for a name that varies. */
const VARIABLE = /\$?\{[^}]*\}|<[^>]*>/g;

function sources(directory: string): string[] {
  return (readdirSync(directory, { recursive: true }) as string[])
    .filter((file) => /\.(tsx?|sql)$/.test(file) && !/\.test\.tsx?$|^test\//.test(file))
    .map((file) => `${directory}/${file}`);
}

describe("inventaire des réglages", () => {
  it("chaque clé existe encore dans le code", () => {
    const code = [...sources("src"), ...sources("supabase")].map((file) => readFileSync(file, "utf8")).join("\n");
    const lost = [...new Set(settings.map((setting) => setting.key))]
      .filter((key) => !key.split(VARIABLE).filter(Boolean).every((part) => code.includes(part)));
    expect(lost, "clés de docs/inventaire_reglages_admin.json absentes de src/ et supabase/").toEqual([]);
  });

  describe("champs des objets de réglages typés", () => {
    const NOT_SETTINGS = [
      // Written by the code.
      "ava_speech_performance version", "ava_tts_settings_gradium settingsVersion", "concurrency_limits stations.id",
      // Still an empty object.
      "ava_stt_provider_settings gradium.*",
      // Copies filled from `characterIds`, which has its entries.
      ...["agentId", "agentImageUrl", "avatarId", "personaId", "voiceId"].map((id) => `ava_streaming_avatar_settings characterLinks.*.${id}`),
    ];
    const typed = typedSettingFields();
    const patterns = (key: string) => settings.filter((setting) => setting.key === key)
      .flatMap((setting) => (setting.field ?? "").split(",")).map((field) => field.trim().replace(/\[\]/g, "").replace(VARIABLE, "*").split("."));
    const starts = (short: string[], long: string[]) => short.length <= long.length
      && short.every((step, index) => step === "*" || long[index] === "*" || step === long[index]);

    it("ont tous une entrée", () => {
      const forgotten = [...typed].flatMap(([key, fields]) => fields
        .filter((field) => !patterns(key).some((pattern) => starts(pattern, field.split("."))))
        .map((field) => `${key} ${field}`));
      expect(forgotten.sort(), "ajouter ces champs à docs/inventaire_reglages_admin.json").toEqual([...NOT_SETTINGS].sort());
    });

    it("n'ont pas d'entrée périmée", () => {
      const stale = TYPED_SETTING_KEYS.flatMap((key) => patterns(key)
        .filter((pattern) => !typed.get(key)!.some((field) => starts(pattern, field.split(".")) || starts(field.split("."), pattern)))
        .map((pattern) => `${key} ${pattern.join(".")}`));
      expect(stale).toEqual([]);
    });

    it("couvrent chaque clé d'objet de l'inventaire, sauf un identifiant et un nom de service", () => {
      const keys = [...new Set(settings.map((setting) => setting.key))].filter((key) => /^ava_|^billing\.|^festival_|^incident_|^concurrency_/.test(key));
      expect(keys.filter((key) => !typed.has(key)).sort()).toEqual(["ava_eval_notion_database_id", "ava_tts_active_provider"]);
    });
  });
});

describe("inventaire des fonctions", () => {
  it("chaque fonction renvoie à un fichier qui existe", () => {
    expect([...new Set(functions.map((item) => item.file))].filter((file) => !existsSync(file))).toEqual([]);
  });

  it("aucun écran d'admin actuel n'a gagné un bouton, un champ, un onglet ou une colonne", () => {
    const declared = new Map<string, string[]>();
    for (const item of functions) declared.set(item.file, [...(declared.get(item.file) ?? []), ...(item.elements ?? [])]);
    const gained = adminScreenFiles().flatMap((file) => {
      const left = [...(known[file] ?? []), ...(declared.get(file) ?? [])];
      return adminElements(file).filter(({ signature }) => {
        const index = left.indexOf(signature);
        if (index >= 0) left.splice(index, 1);
        return index < 0;
      }).map(({ line, signature }) => `${file}:${line} « ${signature} »`);
    });
    expect(gained, [
      "Élément absent de l'inventaire : le nouvel admin l'oublierait.",
      "Dans docs/inventaire_fonctions_admin.json, ajouter la fonction (ou compléter celle dont le nom a changé)",
      "avec \"elements\": [\"<texte entre guillemets ci-dessous>\"].",
    ].join("\n")).toEqual([]);
  });
});

/** Drawn on the mock-up, absent from the current admin, and still without any data to show: the server gives no cost per day. */
const NO_DATA_YET: Record<string, string[]> = { festival: ["fes-g-cumul"] };

describe("pages refaites du nouvel admin", () => {
  it("montrent tout ce que l'inventaire leur donne", () => {
    for (const page of REDONE_PAGES) expect(pageGaps(page, settings, functions), page.page).toEqual({ missing: NO_DATA_YET[page.page] ?? [], unknown: [] });
    expect(new Set(REDONE_PAGES.map((page) => page.page)).size).toBe(REDONE_PAGES.length);
  });

  it("un oubli ou un identifiant étranger est vu", () => {
    const wantedSettings = settings.filter((item) => item.page === "festival").map((item) => item.id);
    const wantedFunctions = functions.filter((item) => item.page === "festival").map((item) => item.id);
    expect(wantedFunctions.length).toBeGreaterThan(5);
    const whole = { page: "festival", settings: wantedSettings, functions: wantedFunctions };
    expect(pageGaps(whole, settings, functions)).toEqual({ missing: [], unknown: [] });
    expect(pageGaps({ ...whole, functions: [...wantedFunctions.slice(1), "ailleurs"] }, settings, functions))
      .toEqual({ missing: wantedFunctions.slice(0, 1), unknown: ["ailleurs"] });
  });
});
