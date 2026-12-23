/**
 * What each page of the new admin really shows, by the ids of docs/inventaire_reglages_admin.json
 * and docs/inventaire_fonctions_admin.json. A page may only be called redone when nothing of the
 * current admin is missing from it (adminV2.inventory.test.ts, blocking page by page).
 * Empty in lot 1. Lot 2 shows the current tabs as they are: no page is redone there either.
 */
export interface RedonePage {
  /** `page` of the inventories. */
  page: string;
  settings: readonly string[];
  functions: readonly string[];
}

export const REDONE_PAGES: readonly RedonePage[] = [];

interface InventoryItem { id: string; page: string }

/** Ids of the inventory a redone page forgets, and ids it declares that the inventory does not place there. */
export function pageGaps(
  page: RedonePage,
  settings: readonly InventoryItem[],
  functions: readonly InventoryItem[],
): { missing: string[]; unknown: string[] } {
  const compare = (declared: readonly string[], items: readonly InventoryItem[]) => {
    const wanted = new Set(items.filter((item) => item.page === page.page).map((item) => item.id));
    return { missing: [...wanted].filter((id) => !declared.includes(id)), unknown: declared.filter((id) => !wanted.has(id)) };
  };
  const [a, b] = [compare(page.settings, settings), compare(page.functions, functions)];
  return { missing: [...a.missing, ...b.missing], unknown: [...a.unknown, ...b.unknown] };
}
