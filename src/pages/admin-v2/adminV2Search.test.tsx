// @vitest-environment node
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adminV2TabPath, SHOWN_ADMIN_V2_PAGES } from "@/services/adminV2Menu";
import { buildSearchSettings, SEARCH_FILE } from "@/test/adminSearchData";
import { PAGE_ENTRIES, plainText, searchEntries, settingEntries, type SearchSetting } from "./search";

const { settings, lost } = buildSearchSettings();
const text = `[\n${settings.map((setting) => JSON.stringify(setting)).join(",\n")}\n]\n`;
if (process.env.UPDATE_ADMIN_SEARCH) writeFileSync(SEARCH_FILE, text);

const entries = [...PAGE_ENTRIES, ...settingEntries(JSON.parse(readFileSync(SEARCH_FILE, "utf8")) as SearchSetting[])];
const first = (query: string) => searchEntries(entries, query)[0];

describe("recherche du nouvel admin", () => {
  it("connaît chaque réglage qui a un écran, à l'onglet où il est aujourd'hui", () => {
    expect(lost, "onglet introuvable : compléter TAB_OF_FILE dans src/test/adminSearchData.ts").toEqual([]);
    expect(readFileSync(SEARCH_FILE, "utf8"), "inventaire modifié : relancer ce test avec UPDATE_ADMIN_SEARCH=1").toBe(text);
    const known = SHOWN_ADMIN_V2_PAGES.flatMap((page) => page.tabs.map(({ id }) => id));
    for (const [label, , , tab] of settings) expect(known, label).toContain(tab);
  });

  it("ignore accents, majuscules, ligatures et ponctuation", () => {
    expect(plainText("Cœur d’Été : ÇA & là")).toBe("coeur d ete ca la");
    expect(first("CINEMATIQUES").tab).toBe("video-triggers");
  });

  it.each([
    ["TTS Config", "voice"], ["Laboratoire RAG", "max-test"], ["llm as judge", "eval-judge"], ["Validateur", "validator"],
    ["Orchestration", "gamemaster"], ["Vidéos AVA", "videos"], ["comparer les environnements", "compare-environments"],
  ])("trouve la page « %s »", (query, tab) => { expect(first(query).tab).toBe(tab); });

  it.each([
    ["mot de passe d'accès public", "test-invitations"], ["Actif, le joueur peut l'appeler", "gamemaster"],
    ["vidéo des avatars tous les personnages", "devices"], ["Maximum Initiative", "character-runtime"],
    ["Montrer les répliques de référence", "character-lines"],
  ])("trouve le réglage « %s » là où il est aujourd'hui", (query, tab) => { expect(first(query).tab).toBe(tab); });

  it("montre l'ancien nom seulement quand il a changé", () => {
    expect(first("Laboratoire RAG").old).toBe("Laboratoire RAG");
    expect(entries.filter(({ old, label }) => old !== null && plainText(old) === plainText(label))).toEqual([]);
  });

  it("ne trouve rien quand un mot manque, ni sans question", () => {
    expect(searchEntries(entries, "voix zzz")).toEqual([]);
    expect(searchEntries(entries, "  ")).toEqual([]);
  });

  it("n'ouvre que des adresses connues", () => {
    expect(entries.length).toBeGreaterThan(480);
    for (const { tab } of entries) expect(adminV2TabPath(tab) === "/admin/donnees/sessions").toBe(tab === "sessions");
  });
});
