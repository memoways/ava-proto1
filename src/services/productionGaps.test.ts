import { describe, expect, it, vi } from "vitest";
import { NOTHING_STORED, productionGaps, type GapRows, type SettingSource } from "./productionGaps";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const EMPTY: GapRows = { settings: [], profiles: [], prompts: [], versions: [], characters: [] };
const settings = (key: string, here: unknown, prod: unknown): GapRows => ({ ...EMPTY, settings: [
  ...(prod === undefined ? [] : [{ key, environment_id: "prod", value: prod }]),
  ...(here === undefined ? [] : [{ key, environment_id: "sandbox-benoit", value: here }]),
] });
const gaps = (rows: GapRows, sources: SettingSource[]) => productionGaps(rows, sources, "sandbox-benoit");

describe("différent de la production", () => {
  it("compare ce que l'application lit : le champ absent du bac à sable vient de la production", () => {
    const rows = settings("ava_gameplay_settings", { A: 1 }, { A: 2, B: 3 });
    expect(gaps(rows, [["Réglage A", "ava_gameplay_settings", "A"], ["Réglage B", "ava_gameplay_settings", "B"]])).toEqual([
      { label: "Réglage A", of: null, key: "ava_gameplay_settings", path: "A", here: "1", production: "2", stored: "both" },
    ]);
  });

  it("nomme le personnage, l'appareil ou le modèle, même quand son nom contient un point", () => {
    const rows = settings("ava_llm_settings", { LLM_REASONING: { "x/m-5.2": "low" } }, { LLM_REASONING: { "x/m-5.2": "high" } });
    expect(gaps(rows, [["Raisonnement", "ava_llm_settings", "LLM_REASONING.<modèle>"]])[0]).toMatchObject({ label: "Raisonnement", of: "x/m-5.2", here: "low", production: "high" });
  });

  it("montre un champ que l'écran ne nomme pas, au lieu de le taire", () => {
    const rows = settings("ava_gameplay_settings", { A: 1, CACHE: true }, { A: 1, CACHE: false });
    expect(gaps(rows, [["Réglage A", "ava_gameplay_settings", "A"]])).toMatchObject([{ label: null, path: "CACHE", here: "oui", production: "non" }]);
  });

  it("dit qu'un champ n'est enregistré que d'un côté", () => {
    const rows = settings("ava_gameplay_settings", { A: 1 }, {});
    expect(gaps(rows, [["Réglage A", "ava_gameplay_settings", "A"]])).toMatchObject([{ here: "1", production: NOTHING_STORED, stored: "here" }]);
  });

  it.each(["festival_budget", "incident_alerts"])("%s ne vient jamais de la production", (key) => {
    expect(gaps(settings(key, undefined, { enabled: true }), [["Actif", key, "enabled"]])).toMatchObject([{ here: NOTHING_STORED, production: "oui" }]);
  });

  it("prend entière la ligne des places du festival, comme le serveur", () => {
    const sources: SettingSource[] = [["Actives", "concurrency_limits", "enabled"], ["Postes", "concurrency_limits", "stations[].label, stations[].codeHash"]];
    expect(gaps(settings("concurrency_limits", undefined, { enabled: true, stations: [] }), sources)).toEqual([]);
    expect(gaps(settings("concurrency_limits", { enabled: true, stations: [{ label: "Un" }] }, { enabled: true, stations: [] }), sources)).toMatchObject([{ label: "Postes" }]);
  });

  it("montre deux longs textes autour de leur première différence", () => {
    const start = "même début ".repeat(30);
    const [gap] = gaps(settings("ava_gameplay_settings", { A: `${start}ICI` }, { A: `${start}LÀ-BAS` }), [["Consigne", "ava_gameplay_settings", "A"]]);
    expect(gap.here).toContain("ICI (333 signes)");
    expect(gap.production).toContain("LÀ-BAS (336 signes)");
  });

  it("compare fiches, profils et version publiée, sans leurs dates", () => {
    const rows: GapRows = {
      ...EMPTY,
      characters: [{ id: "c1", name: "Max" }],
      profiles: [{ character_key: "max", environment_id: "prod", enabled: true, updated_at: "1", portrait_url: "/p.png?token=a" }, { character_key: "max", environment_id: "sandbox-benoit", enabled: false, updated_at: "2", portrait_url: "/p.png?token=b" }],
      prompts: [{ character_id: "c1", environment_id: "prod", timeline: "avant" }],
      versions: [
        { environment_id: "prod", version_number: 3, config: { frame: { posture: "a" } } },
        { environment_id: "sandbox-benoit", version_number: 7, config: { frame: { posture: "vieux" } } },
        { environment_id: "sandbox-benoit", version_number: 8, config: { frame: { posture: "b" } } },
      ],
    };
    expect(gaps(rows, [
      ["Actif", "character_runtime_profiles", "enabled"], ["Chronologie", "character_prompts", "timeline"], ["Posture", "experience_orchestration_versions", "config.frame.posture"],
    ])).toMatchObject([{ label: "Actif", of: "max", here: "non", production: "oui" }, { label: "Posture", here: "b", production: "a" }]);
  });
});
