/**
 * Where each setting of a page is stored, taken from docs/inventaire_reglages_admin.json, for
 * « Différent de la production ». Settings shared by every environment are not in it: they cannot differ.
 * `UPDATE_ADMIN_SEARCH=1 npx vitest run src/pages/admin-v2/production` rewrites the file.
 */
import { readFileSync } from "node:fs";
import type { SettingSource } from "@/services/productionGaps";

export const SOURCES_FILE = "src/pages/admin-v2/production/settingSources.json";
/** Test tools of a sandbox, never settings of the game. */
const TOOLS = new Set(["external_test_invitations", "speech_workshop_documents"]);

interface InventorySetting { page: string; label: string; key: string; field: string; scope: string }

export function buildSettingSources(): Record<string, SettingSource[]> {
  const inventory: InventorySetting[] = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8")).settings;
  const pages: Record<string, SettingSource[]> = {};
  for (const { page, label, key, field, scope } of inventory) {
    if ((scope !== "env" && scope !== "sandbox-only") || TOOLS.has(key)) continue;
    (pages[page] ??= []).push([label.replace(/'/g, "’"), key, field]);
  }
  return pages;
}
