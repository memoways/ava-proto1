import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import type { useEvalJudge } from "@/components/admin/evalJudge/useEvalJudge";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { SETTING_CHARACTERS, isWrittenCharacter } from "@/services/characterSettings";
import type { EvalResult, EvalRun } from "@/services/evalJudgePipeline";
import type { EvalCharacterFilter } from "@/services/evalJudgeRunner";
import { criterionValues, readJudgeSubScores, scoreOfResult, type EvalScoreWeights } from "@/services/evalJudgeScoring";
import type { Tag } from "./traceWords";

export type Judge = ReturnType<typeof useEvalJudge>;

export const decimal = (value: number | null | undefined, digits = 2): string => (typeof value === "number"
  ? value.toLocaleString("fr-CH", { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(".", ",") : "—");
export const signed = (value: number | null, digits = 2): string => (value === null ? "—" : `${value > 0 ? "+" : value < 0 ? "−" : ""}${decimal(Math.abs(value), digits)}`);

const REWORDED: Array<[RegExp, string]> = [
  [/gagne -([\d.]+)/g, "perd $1"],
  [/gain trop faible/g, "écart trop faible"],
  [/remplis la base Notion puis synchronise/g, "remplissez la base Notion puis importez"],
  [/ajoute des consignes/g, "ajoutez des consignes"],
  [/garde les réglages/g, "gardez les réglages"],
  [/question\(s\)/g, "questions"],
  [/(\d)\.(\d)/g, "$1,$2"],
  [/([+(\s])-(\d)/g, "$1−$2"],
];
/** Texts of the scoring service, as the new admin writes. What is between « » is a name: untouched. */
export const plain = (text: string): string => text.split(/(«[^»]*»)/).map((part) => (part.startsWith("«") ? part : REWORDED.reduce((said, [from, to]) => said.replace(from, to), part))).join("");

export const CATEGORY_NAMES: Record<string, string> = { piege: "piège", emotion: "émotion" };
export const categoryName = (category: string) => CATEGORY_NAMES[category] ?? category;

export const RUN_STATES: Record<string, Tag> = {
  queued: { text: "créé, pas commencé" },
  running: { text: "en cours", tone: "watch" },
  paused: { text: "en pause", tone: "watch" },
  done: { text: "terminé", tone: "ok" },
  failed: { text: "échoué", tone: "bad" },
};
export const runState = (run: EvalRun): Tag => RUN_STATES[run.status] ?? { text: run.status };
export const canResume = (run: EvalRun) => run.status === "paused" || run.status === "failed";

export const FACTORS: Record<string, string> = { baseline: "référence", candidate: "candidat", model: "modèle", sampling: "température", rag: "mémoire" };

/** Pages of the new admin behind the places named by the scoring service. */
export const PLACES: Record<string, { tab: string; name: string; more?: string }> = {
  "Technique → LLM Config": { tab: "llm", name: "Modèles & mémoire › Modèles" },
  "Technique → RAG Config": { tab: "rag", name: "Modèles & mémoire › Mémoire" },
  "Technique → RAG Config (variante de prompt) ou fiche Notion": { tab: "rag", name: "Modèles & mémoire › Mémoire", more: " (variante de prompt), ou la fiche dans Notion" },
  "Conversation → Réglages personnages": { tab: "character-runtime", name: "Personnages › Réglages" },
};

/** Answers behind each mean, by criterion. */
export function criterionCounts(rows: readonly EvalResult[]): Map<keyof EvalScoreWeights, number> {
  const counts = new Map<keyof EvalScoreWeights, number>();
  for (const row of rows) {
    const sub = readJudgeSubScores(row.judge_json);
    if (sub) for (const [key, value] of criterionValues(sub)) if (value !== null) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
export const scored = (rows: readonly EvalResult[], weights: EvalScoreWeights) => rows.filter((row) => scoreOfResult(row, weights) !== null).length;

/** Who was tested, or will be: every wording of the page says it the same way. */
export const testedName = (filter: EvalCharacterFilter | undefined): string | null => (!filter || filter === "all" ? null : displayNameForCharacter(filter));
/** Ava and Léo are listed, without a question: the test bank only holds questions for Max and Emma. */
export const TESTED_CHARACTERS = [
  { value: "all", label: "Max et Emma" },
  ...SETTING_CHARACTERS.map((value) => (isWrittenCharacter(value)
    ? { value, label: `${displayNameForCharacter(value)} seulement` }
    : { value, label: `${displayNameForCharacter(value)}${closedInGame(value) ? " (inactif)" : ""} : aucune question`, disabled: true })),
];
