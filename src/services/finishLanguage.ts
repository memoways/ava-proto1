/**
 * Finishing a language in one go (multilingual plan, lot M10c), from the
 * publication gate report of Expérience › Langues:
 * - drafts for every text without translation, every scope, cost shown before;
 * - validation of every draft or reviewed translation, in one confirmed action.
 * Every write goes through the same functions as the panels (saved, then reread).
 */
import { callLLM } from "@/services/openRouterLLM";
import {
  estimateLineDrafts,
  estimateTranslationDrafts,
  generateLineDrafts,
  generateQuestionnaireDrafts,
  generateTranslationDrafts,
  generateVideoTextDrafts,
  lineDraftBatches,
} from "@/services/locale/translationDrafts";
import {
  draftRow,
  gateDraftRow,
  isUiTextKey,
  missingGateItems,
  saveTranslationDrafts,
  setTranslationStatuses,
  validatableGateRows,
  type GateItem,
  type PublicationGateReport,
  type TranslatableLocale,
  type TranslationRow,
  type UiTextKey,
} from "@/services/locale";

const CHARACTER_NAMES: Record<string, string> = { max: "Max", emma: "Emma" };

type DraftJob =
  | { kind: "ui"; keys: UiTextKey[]; items: GateItem[] }
  | { kind: "lines"; scope: "character" | "questionnaire" | "video"; owner: string; lines: string[]; items: GateItem[] };

/** The calls needed for the missing texts, grouped by scope and owner, each within the per-call limits. */
export function missingDraftJobs(report: PublicationGateReport): DraftJob[] {
  const missing = missingGateItems(report);
  const jobs: DraftJob[] = [];
  const ui = missing.filter((item) => item.source.scope === "ui" && isUiTextKey(item.source.field));
  if (ui.length) jobs.push({ kind: "ui", keys: ui.map((item) => item.source.field as UiTextKey), items: ui });
  const groups = new Map<string, GateItem[]>();
  for (const item of missing) {
    if (item.source.scope === "ui") continue;
    // Scripted lines are drafted per character (its name is in the prompt); other scopes together.
    const owner = item.source.scope === "character" ? item.source.entity_id : "";
    const key = `${item.source.scope}:${owner}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  for (const [key, items] of groups) {
    const [scope, owner] = key.split(":") as ["character" | "questionnaire" | "video", string];
    const french = [...new Set(items.map((item) => item.source.french))];
    for (const lines of lineDraftBatches(french)) {
      jobs.push({ kind: "lines", scope, owner, lines, items: items.filter((item) => lines.includes(item.source.french)) });
    }
  }
  return jobs;
}

export interface DraftPlan {
  texts: number;
  calls: number;
  costUsd: number;
}

export function missingDraftPlan(report: PublicationGateReport): DraftPlan {
  return missingDraftJobs(report).reduce((plan, job) => {
    const estimate = job.kind === "ui" ? estimateTranslationDrafts(job.keys) : estimateLineDrafts(job.lines);
    return { texts: plan.texts + job.items.length, calls: plan.calls + estimate.calls, costUsd: plan.costUsd + estimate.costUsd };
  }, { texts: 0, calls: 0, costUsd: 0 });
}

export interface DraftRunResult {
  /** Drafts written and reread. */
  saved: number;
  /** Texts the model left unusable (still missing). */
  unanswered: number;
  /** Calls that failed (their texts stay missing). */
  failedCalls: number;
}

/** Generates and saves drafts for every missing text; a failed call leaves its texts missing and goes on. */
export async function generateMissingDrafts(
  report: PublicationGateReport,
  llm: typeof callLLM = callLLM,
): Promise<DraftRunResult> {
  const locale: TranslatableLocale = report.locale;
  const result: DraftRunResult = { saved: 0, unanswered: 0, failedCalls: 0 };
  for (const job of missingDraftJobs(report)) {
    let rows: TranslationRow[] = [];
    try {
      if (job.kind === "ui") {
        const drafts = await generateTranslationDrafts(job.keys, locale, llm);
        rows = job.keys.flatMap((key) => drafts.drafts[key] ? [draftRow({ key, locale, value: drafts.drafts[key]!, origin: "llm" })] : []);
      } else {
        const drafts = job.scope === "character"
          ? await generateLineDrafts(job.lines, CHARACTER_NAMES[job.owner] ?? job.owner, locale, llm)
          : job.scope === "questionnaire"
            ? await generateQuestionnaireDrafts(job.lines, locale, llm)
            : await generateVideoTextDrafts(job.lines, locale, llm);
        rows = job.items.flatMap((item) => {
          const value = drafts.get(item.source.french);
          return value ? [gateDraftRow(item.source, locale, value, "llm")] : [];
        });
      }
    } catch (error) {
      console.warn("[traductions] Brouillons : appel en échec", error);
      result.failedCalls += 1;
      result.unanswered += job.items.length;
      continue;
    }
    const saved = await saveTranslationDrafts(rows);
    result.saved += saved.length;
    result.unanswered += job.items.length - saved.length;
  }
  return result;
}

export interface ValidateAllResult {
  confirmed: number;
  failed: { key: string; reason: string }[];
}

/** Validates every draft or reviewed, up-to-date translation of the report; each status is reread. */
export async function validateAllTranslations(report: PublicationGateReport, userId: string | null): Promise<ValidateAllResult> {
  const rows = validatableGateRows(report);
  if (rows.length === 0) return { confirmed: 0, failed: [] };
  const result = await setTranslationStatuses(rows, "validated", userId);
  return { confirmed: result.confirmed.length, failed: result.failed };
}
