import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEVICE_CHARACTERS, LOCALE_CHARACTERS } from "@/components/admin/characters/preparedCharacters";
import { fakeRow, setFakeRow } from "@/test/fakeAdminSettings";
import { resetFakeAdminClient } from "@/test/fakeAdminClient";
import { AVA_CHARACTER_REGISTRY } from "./characterRegistry";
import { CALLABLE_CHARACTERS, callShortcutTargets } from "./callShortcut";
import { DEVICE_CLASSES } from "./deviceClass";
import { DEVICE_SERVICES_KEY, deviceVoiceChoice, loadDeviceServicesFromDB, normalizeDeviceServices, saveDeviceServicesToDB, serializeDeviceServices } from "./deviceServices";
import { setActiveEnvironment } from "./environmentContext";
import { normalizeActiveCharacters } from "./experienceOrchestration";
import { applyLocaleAvatar, loadLocaleServicesFromDB, LOCALE_SERVICES_KEY, LOCALES, normalizeLocaleServices, resolveLocaleVoice, saveLocaleServicesToDB } from "./locale";
import { PREPARED_CHARACTERS, SETTING_CHARACTERS } from "./characterSettings";
import { getStreamingAvatarSettings } from "./streamingAvatar/settings";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const ENVIRONMENT = "sandbox-ulrich";
const CATALOGUE = { max: { gradium: "max-g" }, emma: { gradium: "emma-g" }, ava: { gradium: "ava-g" }, leo: { cartesia: "leo-c" } };

const devicesWithTwo = normalizeDeviceServices({
  tablet: { output: "avatar", avatarProvider: "tavus", characters: { max: { ttsProvider: "gradium" }, emma: { ttsProvider: "fish", legacyVoiceId: "emma-main" } } },
});
const devicesWithFour = normalizeDeviceServices({
  ...devicesWithTwo,
  tablet: { ...devicesWithTwo.tablet, characters: { ...devicesWithTwo.tablet.characters, ava: { ttsProvider: "gradium" }, leo: { ttsProvider: "cartesia" } } },
});
const localesWithTwo = normalizeLocaleServices({
  en: {
    characters: { max: { engine: "gradium", voices: { gradium: "max-en" } }, emma: { engine: null, voices: { fish: "emma-en" } } },
    devices: { tablet: { max: "fish", emma: null } },
    avatar: { provider: "heygen", voices: { max: { heygen: "max-video-en" }, emma: {} } },
  },
});
const localesWithFour = normalizeLocaleServices({
  ...localesWithTwo,
  en: {
    ...localesWithTwo.en,
    characters: { ...localesWithTwo.en.characters, ava: { engine: "gradium", voices: { gradium: "ava-en" } } },
    devices: { ...localesWithTwo.en.devices, tablet: { ...localesWithTwo.en.devices.tablet, leo: "cartesia" } },
    avatar: { ...localesWithTwo.en.avatar, voices: { ...localesWithTwo.en.avatar.voices, leo: { anam: "leo-video-en" } } },
  },
});

describe("réglages d'Ava et Léo", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient();
    setActiveEnvironment(ENVIRONMENT);
  });

  it("suit l'ordre du registre, sans rien y ouvrir", () => {
    expect(SETTING_CHARACTERS).toEqual(["max", "emma", "ava", "leo"]);
    expect(AVA_CHARACTER_REGISTRY.entries.filter(({ availability }) => availability === "active").map(({ key }) => key)).toEqual(["max", "emma", "ava"]);
  });

  it("n'ajoute rien à l'objet enregistré tant que rien n'est préparé", () => {
    expect(Object.keys(normalizeDeviceServices(undefined).tablet.characters)).toEqual(["max", "emma"]);
    const empty = normalizeLocaleServices(undefined);
    for (const locale of LOCALES) {
      expect(Object.keys(empty[locale].characters)).toEqual(["max", "emma"]);
      expect(Object.keys(empty[locale].avatar.voices)).toEqual(["max", "emma"]);
      for (const device of DEVICE_CLASSES) expect(Object.keys(empty[locale].devices[device])).toEqual(["max", "emma"]);
    }
    for (const value of [devicesWithTwo, devicesWithFour]) expect(JSON.stringify(DEVICE_CHARACTERS.keep(DEVICE_CHARACTERS.fill(value)))).toBe(JSON.stringify(value));
    for (const value of [localesWithTwo, localesWithFour]) expect(JSON.stringify(LOCALE_CHARACTERS.keep(LOCALE_CHARACTERS.fill(value)))).toBe(JSON.stringify(value));
  });

  it("garde les entrées d'Ava et Léo quand l'admin classique enregistre son objet entier", async () => {
    setFakeRow(DEVICE_SERVICES_KEY, ENVIRONMENT, serializeDeviceServices(devicesWithFour));
    setFakeRow(LOCALE_SERVICES_KEY, ENVIRONMENT, localesWithFour);
    const devices = await loadDeviceServicesFromDB();
    await saveDeviceServicesToDB({ ...devices, desktop: { ...devices.desktop, output: "voice" } });
    const locales = await loadLocaleServicesFromDB();
    await saveLocaleServicesToDB({ ...locales, de: { ...locales.de, stt: { ...locales.de.stt, languageCode: "de-CH" } } });
    expect(fakeRow(DEVICE_SERVICES_KEY, ENVIRONMENT)).toEqual({ ...serializeDeviceServices(devicesWithFour), desktop: { ...devicesWithFour.desktop, output: "voice" } });
    expect(fakeRow(LOCALE_SERVICES_KEY, ENVIRONMENT)).toEqual({ ...localesWithFour, de: { ...localesWithFour.de, stt: { ...localesWithFour.de.stt, languageCode: "de-CH" } } });
  });

  it("laisse un bac à sable enlever une voix d'Ava que la production a réglée", async () => {
    setFakeRow(DEVICE_SERVICES_KEY, "prod", serializeDeviceServices(devicesWithFour));
    setFakeRow(LOCALE_SERVICES_KEY, "prod", localesWithFour);
    const devices = await loadDeviceServicesFromDB();
    expect(devices.tablet.characters.ava?.ttsProvider).toBe("gradium");
    const noVoice = { ttsProvider: null, legacyVoiceId: "" };
    await saveDeviceServicesToDB({ ...devices, tablet: { ...devices.tablet, characters: { ...devices.tablet.characters, ava: noVoice } } });
    // Nothing left behind, and production's voice does not come back.
    expect((fakeRow(DEVICE_SERVICES_KEY, ENVIRONMENT) as typeof devices).tablet.characters).not.toHaveProperty("ava");
    expect((await loadDeviceServicesFromDB()).tablet.characters).not.toHaveProperty("ava");
    expect((await loadDeviceServicesFromDB()).tablet.characters.leo?.ttsProvider).toBe("cartesia");
    const locales = await loadLocaleServicesFromDB();
    await saveLocaleServicesToDB({ ...locales, en: { ...locales.en, devices: { ...locales.en.devices, tablet: { ...locales.en.devices.tablet, leo: null } } } });
    expect((await loadLocaleServicesFromDB()).en.devices.tablet).not.toHaveProperty("leo");
    expect((await loadLocaleServicesFromDB()).en.characters.ava?.engine).toBe("gradium");
  });

  it("donne à Max et Emma la même voix et la même vidéo avec ou sans eux", () => {
    const avatar = getStreamingAvatarSettings();
    for (const character of ["max", "emma"] as const) {
      const profile = { ttsProvider: "gradium", ttsVoiceId: `${character}-fr` };
      for (const device of DEVICE_CLASSES) {
        expect(deviceVoiceChoice(profile, character, devicesWithFour[device], CATALOGUE)).toEqual(deviceVoiceChoice(profile, character, devicesWithTwo[device], CATALOGUE));
        for (const locale of LOCALES) {
          expect(resolveLocaleVoice(profile, character, device, locale, localesWithFour, CATALOGUE)).toEqual(resolveLocaleVoice(profile, character, device, locale, localesWithTwo, CATALOGUE));
        }
      }
      const video = (settings: typeof localesWithTwo) => applyLocaleAvatar(avatar, { locale: "en", character, linked: false, settings: settings.en.avatar });
      expect(video(localesWithFour)).toEqual(video(localesWithTwo));
    }
  });

  it("ne rend pas Léo proposé ni appelable, même tout réglé, et Ava seulement si la version la nomme", () => {
    expect(CALLABLE_CHARACTERS).toEqual(["max", "emma", "ava"]);
    expect(normalizeActiveCharacters(["max", "emma", ...PREPARED_CHARACTERS])).toEqual(["max", "emma", "ava"]);
    expect(normalizeActiveCharacters(undefined)).toEqual(["max", "emma"]);
    const ready = { enabled: true, ready: true };
    const targets = callShortcutTargets({
      current: "max", history: [], threshold: 0, activeCharacters: SETTING_CHARACTERS,
      readiness: Object.fromEntries(SETTING_CHARACTERS.map((key) => [key, ready])),
    });
    expect(targets).toEqual(["emma", "ava"]);
  });
});
