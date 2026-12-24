/**
 * Name, help and limits of every setting, taken from docs/inventaire_reglages_admin.json: the pages
 * of the new admin never write them a second time.
 * `UPDATE_ADMIN_SEARCH=1 npx vitest run src/components/adminV2/facts.test.ts` rewrites the file.
 */
import { readFileSync } from "node:fs";
import type { SettingFact } from "@/components/adminV2/facts";

export const FACTS_FILE = "src/components/adminV2/settingFacts.json";

interface InventorySetting {
  id: string; label: string; old: string; help: string; type: string; scope: string; save: string;
  unit?: string; min?: number; max?: number; step?: number;
}

const typographic = (text: string) => text.replace(/([\p{L}\d.)])'(?=[\p{L}\d«])/gu, "$1’");
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function buildSettingFacts(): Record<string, SettingFact> {
  const inventory: InventorySetting[] = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8")).settings;
  return Object.fromEntries(inventory.map(({ id, label, old, help, type, scope, save, unit, min, max, step }) => [id, {
    label: typographic(label),
    help: typographic(help),
    ...(plain(old) === plain(label) ? {} : { old: typographic(old) }),
    type,
    ...(scope === "env" ? {} : { scope }),
    ...(save === "immediate" ? { immediate: true as const } : {}),
    ...(unit && unit !== "date" ? { unit } : {}),
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
    ...(step === undefined ? {} : { step }),
  }]));
}
