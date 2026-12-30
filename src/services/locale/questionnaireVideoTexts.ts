/**
 * Words of the questions about the videos a player saw (contextual questionnaire, lot 1).
 *
 * The titles and descriptions of the videos tell the story (« Max tue… ») and are never shown. A video is named by
 * who is on screen (only the characters a player calls) and one visual detail from the closed list
 * below: nothing else can come out, so nothing is invented or revealed. Written here for every language, not in
 * `translations_global`: the sentences are assembled in code, around a detail read in the French AI description.
 */
import { DEFAULT_LOCALE, type Locale } from "./locales";

export type VideoDetail = "snow" | "phone" | "animal" | "fire" | "car" | "rain" | "fog" | "night" | "table" | "forest" | "mountain" | "indoors";

/** Whole words, accents included (`\b` stops at « é »). */
const word = (words: string) => new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, "iu");

/** Tried in this order: what is easiest to recognize first. Read on the French description. */
export const VIDEO_DETAIL_PATTERNS: ReadonlyArray<readonly [VideoDetail, RegExp]> = [
  ["snow", word("neiges?|enneigée?s?|flocons?")],
  ["phone", word("smartphones?|téléphones?")],
  ["animal", word("biches?|cerfs?|faons?")],
  ["fire", word("bougies?|cheminée|feu de camp|d'un feu")],
  ["car", word("voitures?|véhicules?")],
  ["rain", word("pluie")],
  ["fog", word("brouillard|brume|brumeux")],
  ["night", word("la nuit|de nuit")],
  ["table", word("à une table|autour d'une table")],
  ["forest", word("forêts?|boisée?s?")],
  ["mountain", word("montagnes?|montagneux")],
  ["indoors", word("pièce|cuisine")],
];

export type VideoPlace = "only" | "first" | "last";
export const VIDEO_NAMES = { max: "Max", emma: "Emma", ava: "Ava", leo: "Léo" } as const;
/** Who is on screen among the characters a player calls; empty when none is. */
export type VideoWho = ReadonlyArray<keyof typeof VIDEO_NAMES>;
export type VideoNature = "cinematic" | "extract";

interface VideoWords {
  details: Record<VideoDetail, string>;
  and: string;
  /** Scene where no called character is named. */
  scene: string;
  /** « Max et Emma, dans la neige ». */
  intro: Record<VideoNature, (label: string) => string>;
  introPartial: Record<VideoNature, (label: string) => string>;
  /** No usable description: only the place in the call. */
  place: Record<VideoNature, Record<VideoPlace, string>>;
  /** Open and the same for a video that worked or not; the last one asks about the link with the talk. */
  ask: readonly [string, string];
}

const WORDS: Record<Locale, VideoWords> = {
  fr: {
    details: {
      snow: "dans la neige", phone: "avec un téléphone", animal: "avec un animal", fire: "à la lueur d'un feu ou d'une bougie",
      car: "avec une voiture", rain: "sous la pluie", fog: "dans le brouillard", night: "la nuit", table: "autour d'une table",
      forest: "près d'une forêt", mountain: "en montagne", indoors: "à l'intérieur",
    },
    and: "et", scene: "une scène",
    intro: {
      cinematic: (label) => `Une vidéo est apparue pendant la conversation : ${label}.`,
      extract: (label) => `Un extrait du film est apparu pendant la conversation : ${label}.`,
    },
    introPartial: {
      cinematic: (label) => `Le début d'une vidéo est apparu pendant la conversation : ${label}.`,
      extract: (label) => `Le début d'un extrait du film est apparu pendant la conversation : ${label}.`,
    },
    place: {
      cinematic: { only: "Une vidéo est apparue pendant la conversation.", first: "Repensez à la première vidéo apparue pendant la conversation.", last: "Repensez à la dernière vidéo apparue pendant la conversation." },
      extract: { only: "Un extrait du film est apparu pendant la conversation.", first: "Repensez au premier extrait ou à la première vidéo de la conversation.", last: "Repensez au dernier extrait ou à la dernière vidéo de la conversation." },
    },
    ask: ["Qu'en avez-vous pensé à ce moment-là ?", "Quel lien avez-vous fait, ou non, avec ce qui se disait ?"],
  },
  en: {
    details: {
      snow: "in the snow", phone: "with a phone", animal: "with an animal", fire: "by the light of a fire or a candle",
      car: "with a car", rain: "in the rain", fog: "in the fog", night: "at night", table: "around a table",
      forest: "near a forest", mountain: "in the mountains", indoors: "indoors",
    },
    and: "and", scene: "a scene",
    intro: {
      cinematic: (label) => `A video appeared during the conversation: ${label}.`,
      extract: (label) => `A clip from the film appeared during the conversation: ${label}.`,
    },
    introPartial: {
      cinematic: (label) => `The beginning of a video appeared during the conversation: ${label}.`,
      extract: (label) => `The beginning of a clip from the film appeared during the conversation: ${label}.`,
    },
    place: {
      cinematic: { only: "A video appeared during the conversation.", first: "Think back to the first video that appeared during the conversation.", last: "Think back to the last video that appeared during the conversation." },
      extract: { only: "A clip from the film appeared during the conversation.", first: "Think back to the first clip or video of the conversation.", last: "Think back to the last clip or video of the conversation." },
    },
    ask: ["What did you think of it at that moment?", "What connection did you make, or not, with what was being said?"],
  },
  de: {
    details: {
      snow: "im Schnee", phone: "mit einem Telefon", animal: "mit einem Tier", fire: "im Schein eines Feuers oder einer Kerze",
      car: "mit einem Auto", rain: "im Regen", fog: "im Nebel", night: "bei Nacht", table: "an einem Tisch",
      forest: "in der Nähe eines Waldes", mountain: "in den Bergen", indoors: "in einem Innenraum",
    },
    and: "und", scene: "eine Szene",
    intro: {
      cinematic: (label) => `Während des Gesprächs ist ein Video erschienen: ${label}.`,
      extract: (label) => `Während des Gesprächs ist ein Filmausschnitt erschienen: ${label}.`,
    },
    introPartial: {
      cinematic: (label) => `Während des Gesprächs ist der Anfang eines Videos erschienen: ${label}.`,
      extract: (label) => `Während des Gesprächs ist der Anfang eines Filmausschnitts erschienen: ${label}.`,
    },
    place: {
      cinematic: { only: "Während des Gesprächs ist ein Video erschienen.", first: "Denken Sie an das erste Video zurück, das während des Gesprächs erschienen ist.", last: "Denken Sie an das letzte Video zurück, das während des Gesprächs erschienen ist." },
      extract: { only: "Während des Gesprächs ist ein Filmausschnitt erschienen.", first: "Denken Sie an den ersten Ausschnitt oder das erste Video des Gesprächs zurück.", last: "Denken Sie an den letzten Ausschnitt oder das letzte Video des Gesprächs zurück." },
    },
    ask: ["Was haben Sie in diesem Moment darüber gedacht?", "Welche Verbindung zum Gespräch haben Sie gesehen, oder auch nicht?"],
  },
  es: {
    details: {
      snow: "en la nieve", phone: "con un teléfono", animal: "con un animal", fire: "a la luz de un fuego o de una vela",
      car: "con un coche", rain: "bajo la lluvia", fog: "en la niebla", night: "de noche", table: "alrededor de una mesa",
      forest: "cerca de un bosque", mountain: "en la montaña", indoors: "en un interior",
    },
    and: "y", scene: "una escena",
    intro: {
      cinematic: (label) => `Un vídeo apareció durante la conversación: ${label}.`,
      extract: (label) => `Un fragmento de la película apareció durante la conversación: ${label}.`,
    },
    introPartial: {
      cinematic: (label) => `El principio de un vídeo apareció durante la conversación: ${label}.`,
      extract: (label) => `El principio de un fragmento de la película apareció durante la conversación: ${label}.`,
    },
    place: {
      cinematic: { only: "Un vídeo apareció durante la conversación.", first: "Piense en el primer vídeo que apareció durante la conversación.", last: "Piense en el último vídeo que apareció durante la conversación." },
      extract: { only: "Un fragmento de la película apareció durante la conversación.", first: "Piense en el primer fragmento o vídeo de la conversación.", last: "Piense en el último fragmento o vídeo de la conversación." },
    },
    ask: ["¿Qué pensó en ese momento?", "¿Qué relación vio, o no, con lo que se estaba diciendo?"],
  },
};

/** « Max et Emma, dans la neige » ; null when there is nothing to name the video by. */
export function videoLabel(who: VideoWho, detail: VideoDetail | null, locale: Locale = DEFAULT_LOCALE): string | null {
  if (!who.length && !detail) return null;
  const words = WORDS[locale];
  const names = who.map((key) => VIDEO_NAMES[key]);
  const name = names.length > 1 ? `${names.slice(0, -1).join(", ")} ${words.and} ${names[names.length - 1]}` : names[0] ?? null;
  if (!detail) return name;
  return name ? `${name}, ${words.details[detail]}` : `${words.scene} ${words.details[detail]}`;
}

export function videoQuestionText(input: {
  nature: VideoNature;
  partial: boolean;
  label: string | null;
  place: VideoPlace | null;
  /** Rank of the question, so that two in a row do not read the same. */
  rank: number;
  locale?: Locale;
}): string {
  const words = WORDS[input.locale ?? DEFAULT_LOCALE];
  const intro = input.label
    ? (input.partial ? words.introPartial : words.intro)[input.nature](input.label)
    : words.place[input.nature][input.place ?? "only"];
  return `${intro} ${words.ask[input.rank % words.ask.length]}`;
}
