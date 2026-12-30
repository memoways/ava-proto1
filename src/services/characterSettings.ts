/**
 * Settings kept per character (devices, languages, avatar voices). Max and Emma are always
 * written, as before. Ava and Léo can be prepared in the new admin although the game does not
 * offer them yet: they are written only when something is set for them, so an object where
 * nothing is prepared stays exactly the one Max and Emma had alone.
 *
 * Opening a character in the game is another matter: `availability` in the registry decides.
 */
import { AVA_CHARACTER_REGISTRY, type CharacterKey } from "./characterRegistry";

export type SettingCharacter = CharacterKey;
/** The two whose settings are always written; the older admin edits only these. */
export type WrittenCharacter = "max" | "emma";
export const isWrittenCharacter = (value: unknown): value is WrittenCharacter => value === "max" || value === "emma";
export type PreparedCharacter = Exclude<SettingCharacter, WrittenCharacter>;
export interface PerCharacter<T> extends Record<WrittenCharacter, T>, Partial<Record<PreparedCharacter, T>> {}

/** The four characters, in registry order. */
export const SETTING_CHARACTERS: readonly SettingCharacter[] = AVA_CHARACTER_REGISTRY.entries.map(({ key }) => key);
export const PREPARED_CHARACTERS = SETTING_CHARACTERS.filter((key): key is PreparedCharacter => key !== "max" && key !== "emma");

export const settingCharacter = (key: string): SettingCharacter | undefined => SETTING_CHARACTERS.find((known) => known === key);
