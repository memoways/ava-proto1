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
  origin: "session" | "covered" | "lacking";
}

export interface FollowUpBenchRecord {
  itemId: string;
  origin: FollowUpBenchItem["origin"];
  expectFollowUp: boolean;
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
  errors: number;
  costUsd: number;
}

export function summarizeFollowUps(records: readonly FollowUpBenchRecord[]): FollowUpBenchSummary {
  const unexpected = records.filter((r) => !r.error && !r.expectFollowUp && r.followUp);
  const missed = records.filter((r) => !r.error && r.expectFollowUp && !r.followUp);
  const errors = records.filter((r) => r.error).length;
  return {
    total: records.length,
    correct: records.length - unexpected.length - missed.length - errors,
    unexpected,
    missed,
    errors,
    costUsd: records.reduce((sum, r) => sum + (r.costUsd ?? 0), 0),
  };
}

export function followUpSummaryMarkdown(summary: FollowUpBenchSummary, records: readonly FollowUpBenchRecord[], model: string): string {
  const lines = [
    `Modèle : ${model} · ${summary.total} réponses · conformes ${summary.correct} · relances en trop ${summary.unexpected.length} · relances manquées ${summary.missed.length} · erreurs ${summary.errors} · coût ${summary.costUsd.toFixed(4)} $`,
    "",
    "| Réponse | Origine | Relance attendue | Relance obtenue |",
    "| --- | --- | --- | --- |",
    ...records.map((r) => `| ${r.itemId} | ${r.origin} | ${r.expectFollowUp ? "oui" : "non"} | ${r.error ? `erreur` : r.followUp ?? "—"} |`),
  ];
  return lines.join("\n");
}
