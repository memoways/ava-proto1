/**
 * Settings of the four characters as a page edits them (everyone present), and as they are kept
 * (Ava and Léo only when something is set for them, in registry order, as the loaders give them).
 */
import { PREPARED_CHARACTERS, SETTING_CHARACTERS, type PerCharacter, type SettingCharacter } from "@/services/characterSettings";
import { DEVICE_CLASSES } from "@/services/deviceClass";
import type { DeviceCharacterVoice, DeviceServicesSettings } from "@/services/deviceServices";
import { LOCALES, type LocaleCharacterVoice, type LocaleServiceSettings, type LocaleServicesSettings } from "@/services/locale";

/** `fill` shows everyone, `keep` leaves out Ava and Léo where nothing is set for them. */
export interface CharacterEntries<T> { fill: (value: T) => T; keep: (value: T) => T }

const prepared: readonly SettingCharacter[] = PREPARED_CHARACTERS;

type Change = <T>(own: PerCharacter<T>, empty: () => T, isSet: (own: T) => boolean) => PerCharacter<T>;

const fill: Change = <T,>(own: PerCharacter<T>, empty: () => T) =>
  Object.fromEntries(SETTING_CHARACTERS.map((key) => [key, own[key] === undefined ? empty() : own[key]])) as Record<SettingCharacter, T>;

const keep: Change = <T,>(own: PerCharacter<T>, _empty: () => T, isSet: (own: T) => boolean) =>
  Object.fromEntries(SETTING_CHARACTERS.flatMap((key) => (own[key] !== undefined && (!prepared.includes(key) || isSet(own[key]!)) ? [[key, own[key]]] : []))) as unknown as PerCharacter<T>;

const devices = (change: Change, value: DeviceServicesSettings): DeviceServicesSettings =>
  Object.fromEntries(DEVICE_CLASSES.map((device) => [device, {
    ...value[device],
    characters: change<DeviceCharacterVoice>(value[device].characters, () => ({ ttsProvider: null, legacyVoiceId: "" }), ({ ttsProvider }) => ttsProvider !== null),
  }])) as DeviceServicesSettings;

const filled = (voices: object) => Object.keys(voices).length > 0;
const locale = (change: Change, value: LocaleServiceSettings): LocaleServiceSettings => ({
  ...value,
  characters: change<LocaleCharacterVoice>(value.characters, () => ({ engine: null, voices: {} }), ({ engine, voices }) => engine !== null || filled(voices)),
  devices: Object.fromEntries(DEVICE_CLASSES.map((device) => [device, change(value.devices[device], () => null, (engine) => engine !== null)])) as LocaleServiceSettings["devices"],
  avatar: { ...value.avatar, voices: change(value.avatar.voices, () => ({}), filled) },
});
const locales = (change: Change, value: LocaleServicesSettings): LocaleServicesSettings =>
  Object.fromEntries(LOCALES.map((code) => [code, locale(change, value[code])])) as LocaleServicesSettings;

export const DEVICE_CHARACTERS: CharacterEntries<DeviceServicesSettings> = {
  fill: (value) => devices(fill, value),
  keep: (value) => devices(keep, value),
};
export const LOCALE_CHARACTERS: CharacterEntries<LocaleServicesSettings> = {
  fill: (value) => locales(fill, value),
  keep: (value) => locales(keep, value),
};
