/** The four character keys the database and the functions accept, with their names. Same list as the game registry. */
export const CHARACTER_NAMES = { max: "Max", emma: "Emma", ava: "Ava", leo: "Léo" } as const;
export type CharacterKey = keyof typeof CHARACTER_NAMES;
export const CHARACTER_KEYS = Object.keys(CHARACTER_NAMES) as CharacterKey[];

/** A key exactly as written, or null: never a default character. */
export const characterKeyOf = (value: unknown): CharacterKey | null =>
  CHARACTER_KEYS.find((key) => key === value) ?? null;
