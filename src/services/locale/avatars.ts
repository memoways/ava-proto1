/**
 * Avatar of each language (multilingual plan, lot M7, section 3.4): stored in
 * `ava_locale_services[locale].avatar`, next to the STT and TTS of the language.
 *
 * Per language:
 * - `provider`: video service of the language for a call without a character
 *   link (`null`: the device's, else the global one). A character link keeps
 *   its own service: it names a face, the language does not.
 * - per character: the HeyGen and Anam voice of the language (empty: the
 *   character's voice).
 *
 * The language code sent to the provider follows the session: French keeps
 * the provider setting (requests unchanged), another language sends its own
 * code (HeyGen `language`, Anam `languageCode`, Tavus `languages`).
 *
 * Voice fallback (the provider has no voice of the language): HeyGen and
 * Anam keep the character's voice, which reads the text with the language
 * code it receives (a multilingual voice speaks the language, a monolingual
 * one keeps its accent); a Tavus PAL voice and a Nuance persona speak with
 * their own voice (no language voice can be set here). Tavus with Ava's voice
 * and LemonSlice play Ava's speech, which follows the language voice of lot M2.
 * The fallback is reported (`voice: "fallback"`), never silent.
 */
import type { StreamingAvatarProviderId, StreamingAvatarSettings } from "../streamingAvatar/types";
import { SELECTABLE_STREAMING_AVATAR_PROVIDERS } from "../../../supabase/functions/_shared/streamingAvatarRequest";
import { PREPARED_CHARACTERS, settingCharacter, type PerCharacter, type WrittenCharacter } from "../characterSettings";
import { DEFAULT_LOCALE, type Locale } from "./locales";

/** Providers whose voice is set in Ava (the others speak with Ava's speech or their own voice). */
export const LOCALE_AVATAR_VOICE_PROVIDERS = ["heygen", "anam"] as const;
export type LocaleAvatarVoiceProvider = (typeof LOCALE_AVATAR_VOICE_PROVIDERS)[number];

export type LocaleAvatarCharacter = WrittenCharacter;
export const LOCALE_AVATAR_CHARACTERS: readonly LocaleAvatarCharacter[] = ["max", "emma"];

type AvatarVoices = Partial<Record<LocaleAvatarVoiceProvider, string>>;

export interface LocaleAvatarSettings {
  /** `null`: the device's service, else the global one. */
  provider: StreamingAvatarProviderId | null;
  /** Voice of the language per character and provider; a missing one keeps the character's voice. */
  voices: PerCharacter<AvatarVoices>;
}

export function emptyLocaleAvatar(): LocaleAvatarSettings {
  return { provider: null, voices: { max: {}, emma: {} } };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

const VOICE_ID_MAX = 200;

export function normalizeLocaleAvatar(value: unknown): LocaleAvatarSettings {
  const raw = record(value);
  const result = emptyLocaleAvatar();
  const provider = SELECTABLE_STREAMING_AVATAR_PROVIDERS.find((id) => id === raw.provider);
  if (provider) result.provider = provider;
  const voices = record(raw.voices);
  const read = (character: string): AvatarVoices => {
    const entry = record(voices[character]);
    const kept: AvatarVoices = {};
    for (const voiceProvider of LOCALE_AVATAR_VOICE_PROVIDERS) {
      const id = typeof entry[voiceProvider] === "string" ? (entry[voiceProvider] as string).trim() : "";
      if (id && id.length <= VOICE_ID_MAX && !/\s/.test(id)) kept[voiceProvider] = id;
    }
    return kept;
  };
  for (const character of LOCALE_AVATAR_CHARACTERS) result.voices[character] = read(character);
  for (const character of PREPARED_CHARACTERS) {
    const prepared = read(character);
    if (Object.keys(prepared).length > 0) result.voices[character] = prepared;
  }
  return result;
}

/** Where the avatar voice of the call comes from. */
export type LocaleAvatarVoice =
  /** French, or a provider playing Ava's speech: nothing changes here. */
  | "unchanged"
  /** Voice set for the language. */
  | "locale"
  /** The provider has no voice of the language: its own or the character's voice reads it. */
  | "fallback";

export interface LocaleAvatarResolution {
  avatar: StreamingAvatarSettings;
  /** The language chose the provider. */
  providerFromLocale: boolean;
  voice: LocaleAvatarVoice;
}

/**
 * Settings of a call in a language, over the settings already resolved by the
 * device and the character link (`callVideoRouting.ts`). French with an empty
 * entry returns the same object: requests identical to before lot M7.
 */
export function applyLocaleAvatar(
  avatar: StreamingAvatarSettings,
  input: { locale: Locale; character: string; linked: boolean; settings: LocaleAvatarSettings },
): LocaleAvatarResolution {
  const { locale, character, linked, settings } = input;
  const providerFromLocale = !linked && settings.provider !== null && settings.provider !== avatar.activeProvider;
  const provider = providerFromLocale ? settings.provider! : avatar.activeProvider;
  const known = settingCharacter(character);
  const voiceId = known && (provider === "heygen" || provider === "anam") ? settings.voices[known]?.[provider] : undefined;
  const french = locale === DEFAULT_LOCALE;
  if (french && !providerFromLocale && !voiceId) return { avatar, providerFromLocale: false, voice: "unchanged" };

  let next: StreamingAvatarSettings = providerFromLocale ? { ...avatar, activeProvider: provider } : avatar;
  let voice: LocaleAvatarVoice = "unchanged";
  switch (provider) {
    case "heygen":
      next = {
        ...next,
        heygen: {
          ...next.heygen,
          ...(voiceId ? { voiceId } : {}),
          ...(french ? {} : { language: locale }),
        },
      };
      voice = voiceId ? "locale" : french ? "unchanged" : "fallback";
      break;
    case "anam":
      next = {
        ...next,
        anam: {
          ...next.anam,
          ...(voiceId ? { voiceId } : {}),
          ...(french ? {} : { languageCode: locale }),
        },
      };
      voice = voiceId ? "locale" : french ? "unchanged" : "fallback";
      break;
    case "tavus": {
      if (!french) next = { ...next, tavus: { ...next.tavus, languages: [locale] } };
      const override = known ? next.tavus.characters?.[known] : undefined;
      const source = override?.voiceSource ?? next.tavus.voiceSource ?? "ava";
      voice = !french && source !== "ava" ? "fallback" : "unchanged";
      break;
    }
    case "nuance":
      // No language parameter: the persona reads the line with its own voice.
      voice = french ? "unchanged" : "fallback";
      break;
    case "lemonslice":
      // Ava's speech (lot M2 voice of the language) drives the face.
      break;
  }
  return { avatar: next, providerFromLocale, voice };
}
