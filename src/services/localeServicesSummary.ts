/**
 * Plain-French reading of one language's services for Admin › Diffusion › Langues
 * (admin readability, languages lot 1). Pure, display only: what the listening
 * code typed in the admin does is read from the STT rule itself
 * (`sttLanguageRequest`), never restated here.
 */
import { DEVICE_CLASSES } from "@/services/deviceClass";
import type { SettingCharacter } from "@/services/characterSettings";
import { LOCALE_VOICE_CHARACTERS, emptyLocaleServices, type Locale, type LocaleServiceSettings } from "@/services/locale";
import { sttLanguageRequest } from "@/services/stt/localeRequest";

/** The language as the object of « comprend » : « l'anglais », « le français ». */
export const LISTENED_LANGUAGE: Record<Locale, string> = {
  fr: "le français",
  en: "l'anglais",
  de: "l'allemand",
  es: "l'espagnol",
};

export type ListeningKind = "session" | "regional" | "detection" | "ignored";

export interface ListeningEffect {
  kind: ListeningKind;
  /** One sentence shown under the « Langue écoutée » field. */
  text: string;
  /** A few words for the folded line of the section. */
  short: string;
}

/** What the game understands in this language with this code typed in « Langue écoutée ». */
export function listeningEffect(locale: Locale, typed: string): ListeningEffect {
  const code = typed.trim();
  const language = LISTENED_LANGUAGE[locale];
  const only = `Le jeu comprend seulement ${language}.`;
  if (!code) return { kind: "session", text: only, short: "écoute la langue de la partie" };
  const sent = sttLanguageRequest(
    { code: locale, stt: { ...emptyLocaleServices().stt, languageCode: code } } as Parameters<typeof sttLanguageRequest>[0],
    "deepgram",
  ).code;
  // Deepgram is asked for detection with « multi » (the provider of this reading only).
  if (sent === "multi") {
    return {
      kind: "detection",
      text: "Le jeu devine la langue du joueur ; il comprend moins bien, surtout en français.",
      short: "devine la langue du joueur",
    };
  }
  if (sent !== locale) return { kind: "regional", text: `Le jeu comprend seulement ${language}, accent « ${code} ».`, short: `écoute l'accent ${code}` };
  return { kind: "ignored", text: `« ${code} » n'est pas reconnu : le jeu comprend seulement ${language}.`, short: "écoute la langue de la partie" };
}

export interface ModifiedCounts {
  /** Provider, model, dictionary. */
  listening: number;
  /** Code sent to the voice, pronunciations, engine and voices of each character. */
  voice: number;
  avatar: number;
  /** Engine per device and character. */
  devices: number;
}

/**
 * Settings of this language that differ from « nothing set » (every field empty = default), for the
 * characters shown: the current admin shows Max and Emma, and never counts what is prepared for others.
 */
export function modifiedServiceCounts(entry: LocaleServiceSettings, characters: readonly SettingCharacter[] = LOCALE_VOICE_CHARACTERS): ModifiedCounts {
  const listening = (entry.stt.provider ? 1 : 0) + (entry.stt.model ? 1 : 0) + (entry.stt.dictionary.length ? 1 : 0);
  let voice = (entry.tts.languageCode ? 1 : 0) + (entry.tts.pronunciations.length ? 1 : 0);
  let avatar = entry.avatar.provider ? 1 : 0;
  for (const character of characters) {
    const own = entry.characters[character];
    voice += (own?.engine ? 1 : 0) + Object.keys(own?.voices ?? {}).length;
    avatar += Object.keys(entry.avatar.voices[character] ?? {}).length;
  }
  let devices = 0;
  for (const device of DEVICE_CLASSES) {
    for (const character of characters) devices += entry.devices[device][character] ? 1 : 0;
  }
  return { listening, voice, avatar, devices };
}

/** Folded line of « Écoute et voix » : « Anglais : écoute la langue de la partie · 2 réglages modifiés ». */
export function servicesSummary(name: string, locale: Locale, entry: LocaleServiceSettings): string {
  const counts = modifiedServiceCounts(entry);
  const total = counts.listening + counts.voice + counts.avatar + counts.devices;
  const listening = listeningEffect(locale, entry.stt.languageCode).short;
  const rest = total === 0 ? "rien de modifié" : `${total} ${total > 1 ? "réglages modifiés" : "réglage modifié"}`;
  return `${name} : ${listening} · ${rest}`;
}
