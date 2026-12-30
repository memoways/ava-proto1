/**
 * Voice services per language (multilingual plan, lot M2, section 3.4):
 * `ava_locale_services` in admin_settings, per environment (production is the
 * base, a sandbox overrides it), same model as `ava_device_services`.
 *
 * Per language:
 * - STT: provider, model, language code sent to the provider, extra proper
 *   nouns added to the shared dictionary;
 * - TTS: language code sent to the engine, pronunciations (written form →
 *   spoken form, applied after the text clean-up);
 * - per character: engine of the language and one voice per engine;
 * - per device × character: engine of the language on that screen;
 * - avatar: video service and avatar voices of the language (lot M7).
 *
 * Every empty field inherits: the resolution reads device × language, then
 * language, then device (`ava_device_services`), then the global setting. With
 * no row (the default), every language inherits everything and French plays
 * exactly as before. The fallback is that chain: a language without its own
 * voice plays the character's French voice (a multilingual voice reads the
 * language code it receives).
 */
import { DEVICE_CLASSES, type DeviceClass } from "../deviceClass";
import { loadEnvironmentSetting, readEnvironmentStorage, saveEnvironmentSetting } from "../environmentContext";
import type { STTProviderId } from "../stt/types";
import type { TTSProviderId } from "../tts/types";
import { PREPARED_CHARACTERS, settingCharacter, type PerCharacter, type WrittenCharacter } from "../characterSettings";
import { DEFAULT_LOCALE, LOCALES, isLocale, parseLocaleTag, type Locale } from "./locales";
import { emptyLocaleAvatar, normalizeLocaleAvatar, type LocaleAvatarSettings } from "./avatars";

export const LOCALE_SERVICES_KEY = "ava_locale_services";

export const LOCALE_STT_PROVIDERS: readonly STTProviderId[] = ["deepgram", "assemblyai", "openai_whisper", "gradium"];
export const LOCALE_TTS_ENGINES: readonly TTSProviderId[] = ["elevenlabs", "gradium", "fish", "inworld", "cartesia"];

/** The characters the game makes speak today (Ava and Léo can be prepared: `characterSettings.ts`). */
export type LocaleVoiceCharacter = WrittenCharacter;
export const LOCALE_VOICE_CHARACTERS: readonly LocaleVoiceCharacter[] = ["max", "emma"];

export interface LocaleSTTServices {
  /** `null`: the STT Config provider. */
  provider: STTProviderId | null;
  /** Empty: the provider's model of STT Config. */
  model: string;
  /** Empty: any language is understood. The language itself or a regional form (`en-GB`) limits the listening to it; anything else is ignored. */
  languageCode: string;
  /** Proper nouns added to the shared dictionary for this language. */
  dictionary: string[];
}

export interface Pronunciation {
  /** Word as written by the character (whole word, case sensitive). */
  written: string;
  /** Spelling sent to the engine. */
  spoken: string;
}

export interface LocaleTTSServices {
  /** Empty: French keeps the engine setting; another language sends its own code. */
  languageCode: string;
  pronunciations: Pronunciation[];
}

export interface LocaleCharacterVoice {
  /** `null`: the engine chosen by the device, else the character's own engine. */
  engine: TTSProviderId | null;
  /** Voice per engine for this language; a missing one keeps the character's voice. */
  voices: Partial<Record<TTSProviderId, string>>;
}

export interface LocaleServiceSettings {
  stt: LocaleSTTServices;
  tts: LocaleTTSServices;
  characters: PerCharacter<LocaleCharacterVoice>;
  /** Engine of this language per device and character (`null`: inherit). */
  devices: Record<DeviceClass, PerCharacter<TTSProviderId | null>>;
  /** Avatar of the language (lot M7, `./avatars.ts`). */
  avatar: LocaleAvatarSettings;
}

export type LocaleServicesSettings = Record<Locale, LocaleServiceSettings>;

const MAX_TERMS = 100;
const MAX_PRONUNCIATIONS = 40;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? value as T : null;
}

function text(value: unknown, max = 80): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Language code typed in the admin: a known language, `multi`/`auto`, or a regional tag (`en-US`). */
export function normalizeServiceLanguageCode(value: unknown): string {
  const code = text(value, 16);
  if (!code) return "";
  if (/^(multi|auto|any)$/i.test(code)) return code.toLowerCase();
  return /^[a-z]{2}(?:[-_][a-z0-9]{2,8})?$/i.test(code) ? code.replace("_", "-") : "";
}

function emptyCharacters(): Record<LocaleVoiceCharacter, LocaleCharacterVoice> {
  return { max: { engine: null, voices: {} }, emma: { engine: null, voices: {} } };
}

function emptyDevices(): LocaleServiceSettings["devices"] {
  const devices = {} as LocaleServiceSettings["devices"];
  for (const device of DEVICE_CLASSES) devices[device] = { max: null, emma: null };
  return devices;
}

export function emptyLocaleServices(): LocaleServiceSettings {
  return {
    stt: { provider: null, model: "", languageCode: "", dictionary: [] },
    tts: { languageCode: "", pronunciations: [] },
    characters: emptyCharacters(),
    devices: emptyDevices(),
    avatar: emptyLocaleAvatar(),
  };
}

export function defaultLocaleServicesSettings(): LocaleServicesSettings {
  const settings = {} as LocaleServicesSettings;
  for (const locale of LOCALES) settings[locale] = emptyLocaleServices();
  return settings;
}

function terms(value: unknown): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const term = text(item);
    if (!term || seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    result.push(term);
    if (result.length >= MAX_TERMS) break;
  }
  return result;
}

function pronunciations(value: unknown): Pronunciation[] {
  const result: Pronunciation[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const entry = record(item);
    const written = text(entry.written);
    const spoken = text(entry.spoken);
    // A spoken form that still holds the written word would be rewritten twice (text is prepared more than once).
    if (!written || !spoken || applyPronunciations(spoken, [{ written, spoken: "" }]) !== spoken) continue;
    result.push({ written, spoken });
    if (result.length >= MAX_PRONUNCIATIONS) break;
  }
  return result;
}

function voices(value: unknown): Partial<Record<TTSProviderId, string>> {
  const raw = record(value);
  const result: Partial<Record<TTSProviderId, string>> = {};
  for (const engine of LOCALE_TTS_ENGINES) {
    const id = text(raw[engine], 200);
    if (id && !/\s/.test(id)) result[engine] = id;
  }
  return result;
}

function normalizeLocale(value: unknown): LocaleServiceSettings {
  const raw = record(value);
  const stt = record(raw.stt);
  const tts = record(raw.tts);
  const characters = record(raw.characters);
  const devices = record(raw.devices);
  const result = emptyLocaleServices();
  result.stt = {
    provider: pick(stt.provider, LOCALE_STT_PROVIDERS),
    model: text(stt.model),
    languageCode: normalizeServiceLanguageCode(stt.languageCode),
    dictionary: terms(stt.dictionary),
  };
  result.tts = { languageCode: normalizeServiceLanguageCode(tts.languageCode), pronunciations: pronunciations(tts.pronunciations) };
  for (const character of LOCALE_VOICE_CHARACTERS) {
    const entry = record(characters[character]);
    result.characters[character] = { engine: pick(entry.engine, LOCALE_TTS_ENGINES), voices: voices(entry.voices) };
    for (const device of DEVICE_CLASSES) {
      result.devices[device][character] = pick(record(devices[device])[character], LOCALE_TTS_ENGINES);
    }
  }
  // Only what is set: a sandbox replaces production one language at a time, so an entry left out does not come back.
  for (const character of PREPARED_CHARACTERS) {
    const entry = record(characters[character]);
    const own = { engine: pick(entry.engine, LOCALE_TTS_ENGINES), voices: voices(entry.voices) };
    if (own.engine || Object.keys(own.voices).length > 0) result.characters[character] = own;
    for (const device of DEVICE_CLASSES) {
      const engine = pick(record(devices[device])[character], LOCALE_TTS_ENGINES);
      if (engine) result.devices[device][character] = engine;
    }
  }
  result.avatar = normalizeLocaleAvatar(raw.avatar);
  return result;
}

export function normalizeLocaleServices(value: unknown): LocaleServicesSettings {
  const raw = record(value);
  const result = {} as LocaleServicesSettings;
  for (const locale of LOCALES) result[locale] = normalizeLocale(raw[locale]);
  return result;
}

let cached: LocaleServicesSettings | null = null;

/** Last loaded value (local copy of the environment's setting, else defaults). */
export function getLocaleServices(): LocaleServicesSettings {
  if (cached) return cached;
  try {
    const stored = readEnvironmentStorage(LOCALE_SERVICES_KEY);
    return normalizeLocaleServices(stored ? JSON.parse(stored) : undefined);
  } catch {
    return defaultLocaleServicesSettings();
  }
}

export async function loadLocaleServicesFromDB(): Promise<LocaleServicesSettings> {
  cached = normalizeLocaleServices(await loadEnvironmentSetting<unknown>(LOCALE_SERVICES_KEY, {}));
  return cached;
}

/** Saves, then rereads; a different readback is reported, never assumed saved. */
export async function saveLocaleServicesToDB(value: LocaleServicesSettings): Promise<LocaleServicesSettings> {
  const normalized = normalizeLocaleServices(value);
  await saveEnvironmentSetting(LOCALE_SERVICES_KEY, normalized);
  const confirmed = await loadLocaleServicesFromDB();
  if (JSON.stringify(confirmed) !== JSON.stringify(normalized)) {
    throw new Error("Relecture différente : services par langue non confirmés. Rechargez la page.");
  }
  return confirmed;
}

/** Adopt the local copy just refreshed from the database (experience settings load). */
export function primeLocaleServicesFromLocal(): LocaleServicesSettings {
  cached = null;
  cached = getLocaleServices();
  return cached;
}

/** Test helper. */
export function resetLocaleServicesCacheForTests(): void {
  cached = null;
}

// ---------------- Resolution (pure) ----------------

/**
 * Language code a voice engine receives: the code written for the language, else
 * the engine's own setting in French, else the session language. Detection or the
 * code of another language always gives the session language: the voice
 * always keeps the language chosen at the start, whatever the player speaks.
 * An empty engine setting, or one that is not a language (Gradium rewrite rules), is kept.
 */
export function serviceLanguageCode(locale: Locale, explicit: string, providerSetting: string): string {
  const code = explicit || (locale === DEFAULT_LOCALE ? providerSetting ?? "" : locale);
  const named = parseLocaleTag(code);
  return /^(auto|multi|any)$/i.test(code.trim()) || (named && named !== locale) ? locale : code;
}

/** Inworld: same rule; its default setting `AUTO` would detect the language from the text. */
export function inworldLanguage(setting: string, locale: Locale, explicit: string): string {
  return serviceLanguageCode(locale, explicit, setting);
}

export interface VoiceProfileLike {
  ttsProvider: string | null;
  ttsVoiceId: string | null;
}

export type LocaleVoiceSource = "device_locale" | "locale" | null;

/**
 * Engine and voice of a character in a language on a device. `base` is the
 * profile already resolved by the device (`resolveDeviceVoice`: device engine
 * else the character's own). Order: device × language → language → device →
 * global. A language engine without its own voice takes the catalogue voice of
 * the character for that engine, else the base voice when the engine is the
 * same, else the engine's default voice. Without any language entry the base is
 * returned unchanged (French by default).
 */
export function resolveLocaleVoice<T extends VoiceProfileLike>(
  base: T,
  character: string,
  device: DeviceClass,
  locale: Locale,
  services: LocaleServicesSettings,
  catalogue: Record<string, Partial<Record<TTSProviderId, string>> | undefined>,
): T & { localeVoiceSource: LocaleVoiceSource } {
  const entry = services[isLocale(locale) ? locale : DEFAULT_LOCALE];
  const known = settingCharacter(character);
  if (!known) return { ...base, localeVoiceSource: null };
  const deviceEngine = entry.devices[device]?.[known] ?? null;
  const own = entry.characters[known];
  const localeEngine = deviceEngine ?? own?.engine ?? null;
  const engine = localeEngine ?? (pick(base.ttsProvider, LOCALE_TTS_ENGINES));
  const localeVoice = engine ? own?.voices[engine] : undefined;
  if (!localeEngine && !localeVoice) return { ...base, localeVoiceSource: null };
  const voiceId = localeVoice
    ?? (engine === base.ttsProvider ? base.ttsVoiceId : catalogue[known]?.[engine as TTSProviderId]?.trim() || null);
  return {
    ...base,
    ttsProvider: engine,
    ttsVoiceId: voiceId,
    localeVoiceSource: deviceEngine ? "device_locale" : "locale",
  };
}

/** STT dictionary of a language: shared terms first, then the language's own (deduplicated, capped). */
export function mergeDictionaryTerms(shared: readonly string[], extra: readonly string[]): string[] {
  if (!extra.length) return [...shared];
  return terms([...shared, ...extra]);
}

/** Applies the language's pronunciations to text already cleaned for speech (whole words). */
export function applyPronunciations(value: string, list: readonly Pronunciation[]): string {
  let result = value;
  for (const { written, spoken } of list) {
    const escaped = written.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "gu"), spoken);
  }
  return result;
}
