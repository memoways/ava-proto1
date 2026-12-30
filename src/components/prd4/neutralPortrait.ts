import { displayNameForCharacter } from "@/services/characterRegistry";

/** Shown for a character without a portrait and without a bundled image: its initial, never Max's face. */
export function neutralPortrait(character: string): string {
  const initial = displayNameForCharacter(character).charAt(0);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#27272a"/><text x="50" y="50" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="44" fill="#a1a1aa">${initial}</text></svg>`)}`;
}
