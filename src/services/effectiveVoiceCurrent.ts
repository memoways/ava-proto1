/**
 * Current-settings reader for `describeEffectiveVoice()` (kept apart so the
 * description stays pure and testable). Reads the local copy of the active
 * environment's settings: filled from the database by
 * `hydrateExperienceSettings()` on the player side and by the admin page loads.
 */
import { describeEffectiveVoice, type EffectiveVoice, type EffectiveVoiceInput } from "./effectiveVoice";
import type { SettingCharacter } from "./characterSettings";
import type { DeviceClass } from "./deviceClass";
import { getDeviceServices, type DeviceServiceSettings } from "./deviceServices";
import { getTTSSettings } from "./settingsService";
import {
  getActiveProviderId,
  getCartesiaSettings,
  getFishSettings,
  getGradiumSettings,
  getInworldSettings,
} from "./tts/providerSettings";
import { getCharacterVoices, type CharacterVoiceCatalogue } from "./tts/characterVoices";
import { getOutputSettings, getStreamingAvatarSettings } from "./streamingAvatar/settings";
import { getLocaleServices, type LocaleServicesSettings } from "./locale/services";
import type { Locale } from "./locale/locales";
import type { OutputMode, StreamingAvatarSettings } from "./streamingAvatar/types";

export interface EffectiveVoiceOverrides {
  deviceServices?: DeviceServiceSettings;
  configuredOutput?: OutputMode;
  avatar?: StreamingAvatarSettings;
  /** Catalogue just loaded by an editor (else the local copy). */
  catalogue?: CharacterVoiceCatalogue;
  /** Language to describe (lot M2); absent: no language applied. */
  locale?: Locale;
  /** Language services just edited (else the local copy). */
  localeServices?: LocaleServicesSettings;
}

export function currentEffectiveVoiceInput(
  device: DeviceClass,
  character: SettingCharacter,
  profile: EffectiveVoiceInput["profile"],
  overrides: EffectiveVoiceOverrides = {},
): EffectiveVoiceInput {
  return {
    device,
    character,
    profile,
    deviceServices: overrides.deviceServices ?? getDeviceServices()[device],
    configuredOutput: overrides.configuredOutput ?? getOutputSettings().mode,
    avatar: overrides.avatar ?? getStreamingAvatarSettings(),
    activeProvider: getActiveProviderId(),
    catalogue: overrides.catalogue ?? getCharacterVoices(),
    engines: {
      elevenlabs: getTTSSettings(),
      gradium: getGradiumSettings(),
      fish: getFishSettings(),
      inworld: getInworldSettings(),
      cartesia: getCartesiaSettings(),
    },
    ...(overrides.locale ? { locale: { code: overrides.locale, services: overrides.localeServices ?? getLocaleServices() } } : {}),
  };
}

export function describeCurrentEffectiveVoice(
  device: DeviceClass,
  character: SettingCharacter,
  profile: EffectiveVoiceInput["profile"],
  overrides: EffectiveVoiceOverrides = {},
): EffectiveVoice {
  return describeEffectiveVoice(currentEffectiveVoiceInput(device, character, profile, overrides));
}
