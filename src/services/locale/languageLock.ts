/**
 * The session language never changes during a game (Ulrich, 16 December 2026).
 *
 * The speech service listens in that single language; spoken to in another one it
 * returns almost nothing (measured 16 December 2026). Two pure signs of it:
 * - words recognised that clearly belong to another language (`foreignLocaleOf`);
 * - a real voice without a single recognised word (`createUnheardVoice`).
 * Both only show `LanguageLockNotice`; nothing ever switches the language.
 */
import { LOCALES, parseLocaleTag, type Locale } from "./locales";

/**
 * Code sent to the speech recognition: the session language, or a regional form of it (`en-GB`).
 * Detection and any other language are ignored.
 */
export function lockedLanguageCode(locale: Locale, explicit: string): string {
  return parseLocaleTag(explicit) === locale ? explicit : locale;
}

/** Frequent words, each belonging to one language only among ours (« on », « me », « no »… are left out). */
const WORDS: Record<Locale, ReadonlySet<string>> = {
  fr: new Set("je il elle nous vous ils elles le les une et est pas qui quoi ce ça c cette dans pour avec sur mais ne n j l d qu suis était es êtes oui ouais non où pourquoi comment allô moi toi bonjour merci".split(" ")),
  en: new Set("the and is are you i it that to of what where who why how my your he she they we this with have did does do don't i'm can could should would please speak english hello yes course sorry not happened know think".split(" ")),
  de: new Set("der das und ist ich du nicht ein eine mit zu wir sie auf mich dich wer wo warum wie bitte sprichst sprechen deutsch hallo ja nein verstehe kann bist hast".split(" ")),
  es: new Set("el los las y está qué quién dónde cómo por yo tú usted hola sí puedo puedes hablar español entiendo pero muy gracias".split(" ")),
};

const FOREIGN_WORDS = 3;

/** Another known language spoken in `text`, or `null`. One word of the session language is enough to accept the text. */
export function foreignLocaleOf(text: string, session: Locale): Locale | null {
  const words = text.toLowerCase().replace(/’/g, "'").split(/[^\p{L}']+/u).filter(Boolean);
  const own = words.some((word) => WORDS[session].has(word) || word.split("'").some((part) => WORDS[session].has(part) && !wordOfAnother(word, session)));
  if (own) return null;
  const heard = LOCALES.filter((locale) => locale !== session)
    .map((locale) => ({ locale, count: words.filter((word) => WORDS[locale].has(word)).length }))
    .sort((a, b) => b.count - a.count)[0];
  return heard && heard.count >= FOREIGN_WORDS ? heard.locale : null;
}

function wordOfAnother(word: string, session: Locale): boolean {
  return LOCALES.some((locale) => locale !== session && WORDS[locale].has(word));
}

/** One long unrecognised utterance is enough; shorter ones must come twice in a row. */
export const UNHEARD_LONG_MS = 1800;
export const UNHEARD_SHORT_MS = 600;
/** Silence after the voice before concluding: the words of the service have arrived by then. */
export const UNHEARD_SETTLE_MS = 1500;
/** Once shown, the same sign stays quiet this long (noise, music, another person talking). */
export const UNHEARD_COOLDOWN_MS = 60_000;

/** Follows the local voice detector and tells when the player spoke and nothing was recognised. */
export function createUnheardVoice(onUnheard: () => void) {
  let voicedMs = 0, lastSampleAt = -Infinity, lastVoicedAt = -Infinity, recognised = false, missed = 0, quietUntil = -Infinity;
  const clear = () => { voicedMs = 0; lastSampleAt = -Infinity; lastVoicedAt = -Infinity; recognised = false; };
  const conclude = (ms: number, at: number) => {
    const heard = recognised;
    clear();
    if (heard || ms < UNHEARD_SHORT_MS) return;
    missed += 1;
    if (ms < UNHEARD_LONG_MS && missed < 2) return;
    missed = 0;
    if (at < quietUntil) return;
    quietUntil = at + UNHEARD_COOLDOWN_MS;
    onUnheard();
  };
  return {
    /** Every detector frame while the player may speak. */
    voice(voiced: boolean, at: number) {
      // A frame gap (tab asleep, capture replaced) is never counted as voice.
      if (voiced) { voicedMs += Math.min(100, Math.max(0, at - lastSampleAt)); lastVoicedAt = at; }
      lastSampleAt = at;
      if (!voiced && voicedMs > 0 && at - lastVoicedAt >= UNHEARD_SETTLE_MS) conclude(voicedMs, at);
    },
    /** Push to talk, without a detector: the button was held this long. */
    held(ms: number, at: number) { conclude(Math.min(ms, UNHEARD_LONG_MS - 1), at); },
    /** Words of the player arrived. */
    words() { recognised = true; missed = 0; },
    /** The current sound is not the player's turn (character speaking, microphone closed). */
    skip: clear,
  };
}

interface LockText {
  notice: (language: string, name: string) => string;
  restart: string;
  close: string;
}

/**
 * Here and not in the interface catalogue: this notice is read by someone who speaks
 * another language than the session, so it is shown in several languages at once.
 */
const TEXTS: Record<Locale, LockText> = {
  fr: {
    notice: (language, name) => `Cette partie se joue en ${language}. ${name} ne comprend pas d’autre langue. Pour changer de langue, il faut recommencer.`,
    restart: "Recommencer en français",
    close: "Continuer",
  },
  en: {
    notice: (language, name) => `This game is played in ${language}. ${name} doesn’t understand any other language. To change language, you have to start again.`,
    restart: "Start again in English",
    close: "Continue",
  },
  de: {
    notice: (language, name) => `Dieses Spiel läuft auf ${language}. ${name} versteht keine andere Sprache. Um die Sprache zu wechseln, musst du neu beginnen.`,
    restart: "Auf Deutsch neu beginnen",
    close: "Weiter",
  },
  es: {
    notice: (language, name) => `Esta partida se juega en ${language}. ${name} no entiende ningún otro idioma. Para cambiar de idioma, hay que empezar de nuevo.`,
    restart: "Empezar de nuevo en español",
    close: "Continuar",
  },
};

export interface LanguageLockTexts {
  /** Session language first, then the language heard when it is known. */
  lines: Array<{ locale: Locale; text: string }>;
  /** Other languages open to this player: each starts a new game. */
  restarts: Array<{ locale: Locale; label: string }>;
  close: string;
}

export function languageLockTexts(session: Locale, heard: Locale | null, open: readonly Locale[], name: string): LanguageLockTexts {
  const line = (locale: Locale) => ({
    locale,
    text: TEXTS[locale].notice(new Intl.DisplayNames([locale], { type: "language" }).of(session) ?? session, name),
  });
  return {
    lines: heard && heard !== session ? [line(session), line(heard)] : [line(session)],
    restarts: open.filter((locale) => locale !== session).map((locale) => ({ locale, label: TEXTS[locale].restart })),
    close: TEXTS[session].close,
  };
}

/** Address of the welcome screen in another language (`?lang=` decides first, see `resolve.ts`). */
export function restartUrl(href: string, locale: Locale): string {
  const url = new URL(href);
  url.searchParams.set("lang", locale);
  return url.toString();
}
