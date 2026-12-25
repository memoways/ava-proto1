/**
 * Writes the short list used by the search of the new admin from docs/inventaire_reglages_admin.json:
 * name, old name, section, and the tab where the setting is TODAY (a redone page may place it elsewhere).
 * `UPDATE_ADMIN_SEARCH=1 npx vitest run src/pages/admin-v2/adminV2Search.test.tsx` rewrites the file.
 */
import { readFileSync } from "node:fs";
import type { SearchSetting } from "@/pages/admin-v2/search";
import { adminScreenFiles } from "./adminElements";

export const SEARCH_FILE = "src/pages/admin-v2/searchSettings.json";

/** Panels of each tab of the current admin, read in Admin.tsx. */
function filesByTab(): Map<string, Set<string>> {
  const admin = readFileSync("src/pages/Admin.tsx", "utf8");
  const files = new Map([...admin.matchAll(/import (?:\{ )?(\w+)(?: \})? from ["']@\/(components\/[^"']+)["']/g)].map(([, name, path]) => [name, `src/${path}.tsx`]));
  return new Map([...admin.matchAll(/<TabsContent value="([^"]+)">([\s\S]*?)<\/TabsContent>/g)].map(([, tab, content]) => [
    tab,
    new Set([...content.matchAll(/<([A-Z]\w+)/g)].flatMap(([, name]) => (files.has(name) ? adminScreenFiles(files.get(name)) : []))),
  ]));
}

/** Settings whose file is shown by several tabs, by none, or elsewhere in the new admin. */
const TAB_OF_FILE: Record<string, string> = {
  "src/components/StreamingAvatarConfigTab.tsx": "streaming-avatar",
  "src/components/VideoTriggersEditor.tsx": "video-triggers",
  "src/components/admin/video/CinematicRules.tsx": "video-triggers",
  "src/components/admin/ConcurrencyLimitsPanel.tsx": "festival",
};
/** The reference lines have a tab of their own in the new admin only. */
const TAB_OF_SETTING: Record<string, string> = { "acces-mot-de-passe-public": "test-invitations", "personnages-repliques-reference": "character-lines" };

interface InventorySetting { id: string; sub: string; label: string; old: string; section: string; source: string }

export function buildSearchSettings(): { settings: SearchSetting[]; lost: string[] } {
  const inventory: InventorySetting[] = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8")).settings;
  const tabs = filesByTab();
  const lost: string[] = [];
  const settings: SearchSetting[] = [];
  for (const { id, sub, label, old, section, source } of inventory) {
    // No screen today: these settings arrive with the page « Modèles & mémoire ».
    if (sub === "sans-ecran") continue;
    const file = source.replace(/:.*$/, "");
    const owners = [...tabs].filter(([, files]) => files.has(file)).map(([tab]) => tab);
    const tab = TAB_OF_SETTING[id] ?? (owners.includes(sub) && TAB_OF_FILE[file] === undefined ? sub
      : TAB_OF_FILE[file] ?? (owners.length === 1 ? owners[0] : owners.length === 0 && tabs.has(sub) ? sub : undefined));
    if (!tab) lost.push(id);
    else settings.push([label, old, section, tab]);
  }
  return { settings, lost };
}
