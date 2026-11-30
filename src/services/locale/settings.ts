/**
 * Language status per environment (multilingual plan, lot M1, section 3.1):
 * `ava_locale_settings` in admin_settings, same inheritance as the other
 * settings (production is the base, a sandbox overrides it).
 *
 * - `closed`: nobody plays this language in the environment;
 * - `sandbox`: the team and invited testers only (context sandbox, internal or
 *   user_test), never the public;
 * - `public`: everyone.
 *
 * French is always public. A missing or unknown value reads as `closed`, so the
 * default (no row) keeps today's behaviour: French only, selector hidden.
 */
import { loadEnvironmentSetting, readEnvironmentStorage, saveEnvironmentSetting, type SessionContextType } from "../environmentContext";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./locales";

export const LOCALE_SETTINGS_KEY = "ava_locale_settings";

export const LOCALE_STATUSES = ["closed", "sandbox", "public"] as const;
export type LocaleStatus = (typeof LOCALE_STATUSES)[number];

export const LOCALE_STATUS_LABELS: Record<LocaleStatus, string> = {
  closed: "Fermée",
  sandbox: "Sandbox (équipe et testeurs)",
  public: "Publique",
};

export type LocaleSettings = Record<Locale, LocaleStatus>;

export function defaultLocaleSettings(): LocaleSettings {
  const settings = {} as LocaleSettings;
  for (const locale of LOCALES) settings[locale] = locale === DEFAULT_LOCALE ? "public" : "closed";
  return settings;
}

function isLocaleStatus(value: unknown): value is LocaleStatus {
  return typeof value === "string" && (LOCALE_STATUSES as readonly string[]).includes(value);
}

export function normalizeLocaleSettings(value: unknown): LocaleSettings {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const settings = defaultLocaleSettings();
  for (const locale of LOCALES) {
    if (locale === DEFAULT_LOCALE) continue;
    if (isLocaleStatus(raw[locale])) settings[locale] = raw[locale];
  }
  return settings;
}

/** `sandbox` opens a language to the team and invited testers, never to the public. */
export function isLocaleOpen(status: LocaleStatus, contextType: SessionContextType): boolean {
  if (status === "public") return true;
  if (status === "sandbox") return contextType !== "public";
  return false;
}

/** Languages a player in this context may play, French first. */
export function openLocales(settings: LocaleSettings, contextType: SessionContextType): Locale[] {
  return LOCALES.filter((locale) => locale === DEFAULT_LOCALE || isLocaleOpen(settings[locale], contextType));
}

let cached: LocaleSettings | null = null;

/** Last loaded value (local copy of the environment's setting, else defaults). */
export function getLocaleSettings(): LocaleSettings {
  if (cached) return cached;
  try {
    const stored = readEnvironmentStorage(LOCALE_SETTINGS_KEY);
    return normalizeLocaleSettings(stored ? JSON.parse(stored) : undefined);
  } catch {
    return defaultLocaleSettings();
  }
}

export async function loadLocaleSettingsFromDB(): Promise<LocaleSettings> {
  cached = normalizeLocaleSettings(await loadEnvironmentSetting<unknown>(LOCALE_SETTINGS_KEY, {}));
  return cached;
}

/** Saves, then rereads; a different readback is reported, never assumed saved. */
export async function saveLocaleSettingsToDB(value: LocaleSettings): Promise<LocaleSettings> {
  const normalized = normalizeLocaleSettings(value);
  await saveEnvironmentSetting(LOCALE_SETTINGS_KEY, normalized);
  const confirmed = await loadLocaleSettingsFromDB();
  if (JSON.stringify(confirmed) !== JSON.stringify(normalized)) {
    throw new Error("Relecture différente : statut des langues non confirmé. Rechargez la page.");
  }
  return confirmed;
}

/** Adopt the local copy just refreshed from the database (experience settings load). */
export function primeLocaleSettingsFromLocal(): LocaleSettings {
  cached = null;
  cached = getLocaleSettings();
  return cached;
}

/** Test helper. */
export function resetLocaleSettingsCacheForTests(): void {
  cached = null;
}
