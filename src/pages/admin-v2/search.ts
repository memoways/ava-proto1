import { LEGACY_GROUP, TAB_GROUPS } from "@/services/adminNavigation";
import { SHOWN_ADMIN_V2_PAGES } from "@/services/adminV2Menu";

/** One setting of docs/inventaire_reglages_admin.json, as written by `src/test/adminSearchData.ts`. */
export type SearchSetting = readonly [label: string, oldLabel: string, section: string, tab: string];

export interface SearchEntry {
  key: string;
  label: string;
  /** Name in the current admin, shown when it differs. */
  old: string | null;
  /** Where it opens: « Personnages › Fiches ». */
  place: string;
  tab: string;
  words: { label: string; old: string; all: string };
}

/** Same letters whatever the accents, the capitals, the ligatures and the punctuation. */
export function plainText(text: string): string {
  return text.replace(/œ/gi, "oe").replace(/æ/gi, "ae").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const OLD_TABS = new Map([...TAB_GROUPS, LEGACY_GROUP].flatMap((group) => group.tabs.map((tab) => [tab.id, tab.label] as const)));
const PLACES = new Map(SHOWN_ADMIN_V2_PAGES.flatMap((page) => page.tabs.map((tab) => [
  tab.id, page.tabs.length > 1 ? `${page.title} › ${tab.label}` : page.title,
] as const)));

function entry(key: string, label: string, old: string, place: string, tab: string, more: string): SearchEntry {
  return {
    key, label, place, tab,
    old: plainText(old) === plainText(label) ? null : old,
    words: { label: plainText(label), old: plainText(old), all: plainText(`${label} ${old} ${place} ${more}`) },
  };
}

export const PAGE_ENTRIES: readonly SearchEntry[] = SHOWN_ADMIN_V2_PAGES.flatMap((page) => page.tabs.map((tab) =>
  entry(`page:${tab.id}`, PLACES.get(tab.id)!, OLD_TABS.get(tab.id) ?? "", page.description, tab.id, "")));

export function settingEntries(settings: readonly SearchSetting[]): SearchEntry[] {
  return settings.map(([label, old, section, tab], index) =>
    entry(`reglage:${index}`, label, old, `${PLACES.get(tab)} · ${section}`, tab, OLD_TABS.get(tab) ?? ""));
}

/** Every word asked must be found. Names first, then old names, then places. */
export function searchEntries(entries: readonly SearchEntry[], query: string): SearchEntry[] {
  const asked = plainText(query);
  if (!asked) return [];
  const words = asked.split(" ");
  const within = (text: string) => words.every((word) => text.includes(word));
  const rank = ({ words: { label, old, all } }: SearchEntry) => {
    if (label === asked || old === asked) return 0;
    if (label.startsWith(asked)) return 1;
    if (old.startsWith(asked)) return 2;
    if (within(label)) return 3;
    if (within(old)) return 4;
    return within(all) ? 5 : null;
  };
  return entries.map((item) => ({ item, rank: rank(item) }))
    .filter((found): found is { item: SearchEntry; rank: number } => found.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}
