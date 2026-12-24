// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adminTabPath, LEGACY_GROUP, resolveAdminPath, TAB_GROUPS } from "@/services/adminNavigation";
import { ADMIN_V2_FOLDED_GROUPS, ADMIN_V2_GROUPS, ADMIN_V2_MENU, OWN_ADMIN_V2_TABS, SHOWN_ADMIN_V2_PAGES, adminV2PageOf, adminV2TabPath, ownAdminV2Tab } from "@/services/adminV2Menu";
import { ADMIN_V2_PANELS } from "./panels";

const currentTabs = [...TAB_GROUPS, LEGACY_GROUP].flatMap((group) => group.tabs.map((tab) => tab.id));
const inventory: {
  pages: Array<{ id: string; titre: string; groupe: string; sousPages: Array<{ id: string; titre: string }> }>;
  anciensOnglets: Array<[string, string, string]>;
} = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8"));
/** Sub-pages of the mockup that exist today under one tab. */
const TODAY: Record<string, string> = { publier: "locales", reponses: "questionnaires", communs: "character-attitude" };

describe("menu du nouvel admin", () => {
  it("donne une place, une seule, à chacun des 38 onglets actuels, et aux pages propres au nouvel admin", () => {
    const placed = ADMIN_V2_MENU.flatMap((page) => page.tabs.map((tab) => tab.id));
    expect(currentTabs).toHaveLength(38);
    const all = [...currentTabs, ...OWN_ADMIN_V2_TABS].sort();
    expect([...placed].sort()).toEqual(all);
    expect(Object.keys(ADMIN_V2_PANELS).sort()).toEqual(all);
    for (const tab of currentTabs) expect(adminV2PageOf(tab).tabs.some(({ id }) => id === tab)).toBe(true);
    expect(() => adminV2PageOf("inconnu")).toThrow();
  });

  it("garde les adresses actuelles ; l'admin actuel ignore les adresses neuves", () => {
    for (const tab of currentTabs) expect(adminV2TabPath(tab)).toBe(adminTabPath(tab));
    for (const tab of OWN_ADMIN_V2_TABS) {
      expect(ownAdminV2Tab(`${adminV2TabPath(tab)}/`)).toBe(tab);
      expect(resolveAdminPath(adminV2TabPath(tab))).toBeNull();
    }
    expect(ownAdminV2Tab("/admin")).toBe("cockpit");
    expect(ownAdminV2Tab("/admin/video")).toBeNull();
  });

  it("suit les pages de l'inventaire : 21 dans le menu, plus la comparaison", () => {
    expect(ADMIN_V2_MENU.filter((page) => page.group !== "Hors menu")).toHaveLength(21);
    expect(ADMIN_V2_MENU.map(({ id, title, group }) => [id, title.replace("’", "'"), group ?? ""]))
      .toEqual(inventory.pages.map(({ id, titre, groupe }) => [id, titre, groupe]));
    for (const page of ADMIN_V2_MENU) for (const tab of page.tabs) {
      const planned = inventory.pages.find(({ id }) => id === page.id)!.sousPages.find(({ id }) => (TODAY[id] ?? id) === tab.id);
      expect(planned, tab.id).toBeDefined();
      if (!TODAY[planned!.id]) expect(tab.label.replace("’", "'")).toBe(planned!.titre);
    }
  });

  it("range chaque ancien onglet là où le plan l'annonce", () => {
    const labels = new Map([...TAB_GROUPS, LEGACY_GROUP].flatMap((group) => group.tabs.map((tab) => [tab.label, tab.id] as const)));
    expect(inventory.anciensOnglets).toHaveLength(38);
    for (const [label, , place] of inventory.anciensOnglets) expect(adminV2PageOf(labels.get(label)!).id, label).toBe(place.split("/")[0]);
  });

  it("ne montre pas de page vide", () => {
    expect(ADMIN_V2_MENU.filter((page) => !SHOWN_ADMIN_V2_PAGES.includes(page)).map(({ id }) => id)).toEqual([]);
    for (const group of ADMIN_V2_GROUPS) expect(SHOWN_ADMIN_V2_PAGES.some((page) => page.group === group), group).toBe(true);
    expect(ADMIN_V2_FOLDED_GROUPS).toEqual(ADMIN_V2_GROUPS.slice(-2));
  });
});
