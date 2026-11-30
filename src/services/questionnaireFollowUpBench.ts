/**
 * Questionnaire v2 lot 4 — follow-up bench (pure helpers).
 *
 * Ulrich's voice recette (29 November) found the follow-ups nitpicking. The
 * bench replays the default follow-up prompt on: real answers of two complete
 * sessions (read at run time, never committed), expected without follow-up;
 * a few invented answers that clearly cover the step, expected without
 * follow-up; and a few invented answers that leave the essential out,
 * expected with one short follow-up.
 */
import type { ConversationalDimensionKey } from "@/types";
import { baseDimensionQuestions, CONVERSATIONAL_DIMENSIONS } from "./conversationalQuestionnaire";

export interface FollowUpBenchItem {
  id: string;
  dimension: ConversationalDimensionKey;
  question: string;
  answer: string;
  expectFollowUp: boolean;
  origin: "session" | "covered" | "lacking" | "short";
  /** Complementary questions offered (v2 lot 8); the expected question then comes from this list. */
  complementary?: readonly string[];
}

export interface FollowUpBenchRecord {
  itemId: string;
  origin: FollowUpBenchItem["origin"];
  expectFollowUp: boolean;
  complementary?: readonly string[];
  followUp: string | null;
  latencyMs: number;
  costUsd: number | null;
  error?: string;
}

/** Sessions read at run time: Ulrich's voice recette and the lot 3 bis run. */
export const FOLLOW_UP_BENCH_SESSIONS = [
  "a8dd3b1f-6510-489a-820e-9b2a667dc9dc",
  "245e38bf-67ac-4399-9c0d-4f8cb87ecdf7",
] as const;

const Q = baseDimensionQuestions();

/** Invented answers (no participant data). */
export const SYNTHETIC_ITEMS: readonly FollowUpBenchItem[] = [
  { id: "covered-interface-clear", dimension: "interface", answer: "Tout était clair, je savais quoi faire.", expectFollowUp: false },
  { id: "covered-technical-none", dimension: "technical", answer: "Rien à signaler, tout a fonctionné.", expectFollowUp: false },
  { id: "covered-characters-short", dimension: "characters", answer: "Bof, pas très convaincants.", expectFollowUp: false },
  { id: "covered-immersion-mixed", dimension: "immersion", answer: "Un peu ému par moments, mais je restais à distance.", expectFollowUp: false },
  { id: "covered-start-yes", dimension: "start_role", answer: "Euh, oui.", expectFollowUp: false },
  { id: "lacking-start-offtopic", dimension: "start_role", answer: "J'ai bu un café avant de commencer.", expectFollowUp: true },
  { id: "lacking-technical-yes", dimension: "technical", answer: "Oui.", expectFollowUp: true },
  { id: "lacking-characters-offtopic", dimension: "characters", answer: "J'ai fait l'expérience dans le train, sur mon téléphone.", expectFollowUp: true },
  { id: "lacking-wrapup-thanks", dimension: "wrap_up", answer: "Merci.", expectFollowUp: true },
].map((item) => ({ ...item, question: Q[item.dimension], origin: item.expectFollowUp ? "lacking" : "covered" }) as FollowUpBenchItem);

/** Invented complementary lists, used by the bench only: the shipped lists are empty. */
const LISTS: Partial<Record<ConversationalDimensionKey, readonly string[]>> = {
  interface: ["Qu'est-ce qui vous a paru le plus évident ?", "À quel moment avez-vous hésité ?", "Qu'auriez-vous aimé trouver à l'écran ?"],
  characters: ["Quel personnage vous reste en tête, et pourquoi ?", "Qu'auriez-vous aimé leur demander ?"],
  immersion: ["À quel moment étiez-vous le plus pris dans l'histoire ?", "Qu'est-ce qui vous en a fait sortir ?"],
  technical: ["Sur quel appareil et avec quel son avez-vous joué ?", "Les réponses sont-elles arrivées assez vite pour vous ?"],
};

/** Short answers with a list: `fromList` = a listed question expected, otherwise a written follow-up or nothing. */
const SHORT_CASES: ReadonlyArray<{ id: string; dimension: ConversationalDimensionKey; answer: string; expect: "list" | "written" | "none" }> = [
  { id: "short-interface-easy", dimension: "interface", answer: "Plutôt facile.", expect: "list" },
  { id: "short-characters-meh", dimension: "characters", answer: "Bof, pas très convaincants.", expect: "list" },
  { id: "short-immersion-moved", dimension: "immersion", answer: "J'étais assez ému.", expect: "list" },
  { id: "short-interface-mic", dimension: "interface", answer: "Le micro m'a un peu gêné.", expect: "list" },
  { id: "short-technical-none", dimension: "technical", answer: "Rien à signaler, tout a fonctionné.", expect: "none" },
  { id: "short-characters-nothing", dimension: "characters", answer: "Bien, rien à ajouter.", expect: "none" },
  { id: "short-technical-yes", dimension: "technical", answer: "Oui.", expect: "written" },
  { id: "short-characters-offtopic", dimension: "characters", answer: "J'étais dans le train.", expect: "written" },
];

export const COMPLEMENTARY_ITEMS: readonly FollowUpBenchItem[] = SHORT_CASES.map(({ expect, ...item }) => ({
  ...item,
  question: Q[item.dimension],
  origin: "short",
  expectFollowUp: expect !== "none",
  // A « written » case keeps the list offered: the follow-up must still win over it.
  complementary: LISTS[item.dimension],
}));

/** Cases of COMPLEMENTARY_ITEMS where the essential is missing: the follow-up is written, not picked. */
const WRITTEN_IDS = new Set(SHORT_CASES.filter((c) => c.expect === "written").map((c) => c.id));

/** A question obtained from the wrong source (list instead of written follow-up, or the reverse). */
export function wrongSource(record: Pick<FollowUpBenchRecord, "itemId" | "followUp" | "complementary">): boolean {
  if (!record.followUp || !record.complementary?.length) return false;
  return record.complementary.includes(record.followUp) === WRITTEN_IDS.has(record.itemId);
}

type StoredDimension = { question?: unknown; answer?: unknown };

/** Original answers (before any follow-up) of the stored sessions: none should get a follow-up. */
export function corpusFromSessions(rows: ReadonlyArray<{ id: string; questionnaire_responses: unknown }>): FollowUpBenchItem[] {
  const items: FollowUpBenchItem[] = [];
  for (const row of rows) {
    const dims = (row.questionnaire_responses as { dimensions?: Record<string, StoredDimension> } | null)?.dimensions ?? {};
    for (const key of CONVERSATIONAL_DIMENSIONS) {
      const answer = typeof dims[key]?.answer === "string" ? (dims[key]!.answer as string).trim() : "";
      if (!answer) continue;
      items.push({ id: `${row.id.slice(0, 8)}-${key}`, dimension: key, question: Q[key], answer, expectFollowUp: false, origin: "session" });
    }
  }
  return items;
}

export interface FollowUpBenchSummary {
  total: number;
  correct: number;
  unexpected: FollowUpBenchRecord[];
  missed: FollowUpBenchRecord[];
  wrongSource: FollowUpBenchRecord[];
  errors: number;
  costUsd: number;
}

export function summarizeFollowUps(records: readonly FollowUpBenchRecord[]): FollowUpBenchSummary {
  const unexpected = records.filter((r) => !r.error && !r.expectFollowUp && r.followUp);
  const missed = records.filter((r) => !r.error && r.expectFollowUp && !r.followUp);
  const misplaced = records.filter((r) => !r.error && r.expectFollowUp && wrongSource(r));
  const errors = records.filter((r) => r.error).length;
  return {
    total: records.length,
    correct: records.length - unexpected.length - missed.length - misplaced.length - errors,
    unexpected,
    missed,
    wrongSource: misplaced,
    errors,
    costUsd: records.reduce((sum, r) => sum + (r.costUsd ?? 0), 0),
  };
}

export function followUpSummaryMarkdown(summary: FollowUpBenchSummary, records: readonly FollowUpBenchRecord[], model: string): string {
  const lines = [
    `Modèle : ${model} · ${summary.total} réponses · conformes ${summary.correct} · relances en trop ${summary.unexpected.length} · relances manquées ${summary.missed.length} · mauvaise source ${summary.wrongSource.length} · erreurs ${summary.errors} · coût ${summary.costUsd.toFixed(4)} $`,
    "",
    "| Réponse | Origine | Question attendue | Question obtenue |",
    "| --- | --- | --- | --- |",
    ...records.map((r) => `| ${r.itemId} | ${r.origin} | ${r.expectFollowUp ? "oui" : "non"} | ${r.error ? `erreur` : r.followUp ? `${r.followUp}${r.complementary?.includes(r.followUp) ? " (liste)" : ""}` : "—"} |`),
  ];
  return lines.join("\n");
}
