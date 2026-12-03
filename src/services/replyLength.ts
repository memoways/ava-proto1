/**
 * Length of the heard replies (speech lot 6, 3 December 2026): the figures compared before and after a change
 * of speech instructions. Word counts only; whether a reply answers the person stays a human reading.
 */
import { countWords } from "@/services/speechPace";
import type { RuntimeCharacter } from "@/types";

export const SHORT_REPLY_MAX_WORDS = 15;
export const SHORT_QUESTION_MAX_WORDS = 6;
export const LONG_REPLY_MIN_WORDS = 71;
/** Rough spoken rate used to estimate a voice duration; not measured on the audio. */
export const SPOKEN_WORDS_PER_SECOND = 2.5;

/** The image once ordered by the character sheets: Mona kicking the door. */
const DOOR_IMAGE = /(coup de pied[^.!?…]*porte|porte[^.!?…]*(claqu|coup de pied)|claqu[^.!?…]*porte)/i;

export interface LengthLine {
  character: RuntimeCharacter;
  kind: "opening" | "reply";
  question: string;
  text: string;
}

export interface LengthSummary {
  replies: number;
  medianWords: number;
  maxWords: number;
  short: number;
  long: number;
  /** Replies to a player sentence of six words or less. */
  shortQuestions: number;
  medianWordsOnShortQuestions: number;
  endsWithQuestion: number;
  doorImage: number;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
}

export function summarizeReplyLengths(lines: LengthLine[], character: RuntimeCharacter): LengthSummary {
  // An empty reply (failed or fully cut) says nothing about length.
  const replies = lines.filter((line) => line.kind === "reply" && line.character === character && line.text.trim());
  const sizes = replies.map((line) => countWords(line.text));
  const onShort = replies.filter((line) => countWords(line.question) <= SHORT_QUESTION_MAX_WORDS);
  return {
    replies: replies.length,
    medianWords: median(sizes),
    maxWords: sizes.length ? Math.max(...sizes) : 0,
    short: sizes.filter((size) => size <= SHORT_REPLY_MAX_WORDS).length,
    long: sizes.filter((size) => size >= LONG_REPLY_MIN_WORDS).length,
    shortQuestions: onShort.length,
    medianWordsOnShortQuestions: median(onShort.map((line) => countWords(line.text))),
    endsWithQuestion: replies.filter((line) => /\?[\s»”"']*$/.test(line.text.trim())).length,
    doorImage: replies.filter((line) => DOOR_IMAGE.test(line.text)).length,
  };
}

export function formatLengthReport(lines: LengthLine[]): string {
  const share = (count: number, total: number) => (total ? `${count} (${Math.round((count / total) * 100)} %)` : "–");
  const seconds = (words: number) => `≈ ${Math.round(words / SPOKEN_WORDS_PER_SECOND)} s`;
  const [max, emma] = (["max", "emma"] as const).map((character) => summarizeReplyLengths(lines, character));
  const row = (label: string, read: (summary: LengthSummary) => string) => `| ${label} | ${read(max)} | ${read(emma)} |`;
  return [
    "## Longueur des répliques entendues",
    "",
    "| Mesure | Max | Emma |",
    "|---|---|---|",
    row("Répliques", (s) => String(s.replies)),
    row("Médiane (mots)", (s) => (s.replies ? `${s.medianWords} (${seconds(s.medianWords)} de voix)` : "–")),
    row("La plus longue (mots)", (s) => (s.replies ? `${s.maxWords} (${seconds(s.maxWords)})` : "–")),
    row(`Courtes (≤ ${SHORT_REPLY_MAX_WORDS} mots)`, (s) => share(s.short, s.replies)),
    row(`Longues (≥ ${LONG_REPLY_MIN_WORDS} mots)`, (s) => share(s.long, s.replies)),
    row(`Médiane quand le joueur dit ≤ ${SHORT_QUESTION_MAX_WORDS} mots`, (s) => (s.shortQuestions ? `${s.medianWordsOnShortQuestions} (${s.shortQuestions} cas)` : "–")),
    row("Finissent par une question", (s) => share(s.endsWithQuestion, s.replies)),
    row("Image du coup de pied dans la porte", (s) => share(s.doorImage, s.replies)),
    "",
    `Voix estimée à ${String(SPOKEN_WORDS_PER_SECOND).replace(".", ",")} mots par seconde, non mesurée. La réponse au propos de la personne se juge à la lecture.`,
    "",
  ].join("\n");
}
