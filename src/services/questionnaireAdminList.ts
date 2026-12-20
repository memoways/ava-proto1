/**
 * Admin › Données › Questionnaires: the list as Ulrich reads it (20 December 2026).
 *
 * - Notion is the reference: a questionnaire whose row was deleted in the base « Questionnaire AVA »
 *   is hidden (never deleted) and can be shown again on demand.
 * - Each line names the person: « 🤼 People » in Notion, else the tester label of the invitation,
 *   else the e-mail left in the questionnaire, else « Anonyme ».
 * - Each line carries the useful context: date, device, language, call mode, duration, replies,
 *   global note and the number of bugs of the session.
 * Pure except `loadNotionIndex`.
 */
import { supabase } from "@/integrations/supabase/client";
import type { QuestionnaireConversationalData } from "@/types";
import { CONVERSATIONAL_DIMENSIONS, isConversationalQuestionnaire, normalizeScore } from "./conversationalQuestionnaire";
import { DIMENSION_LABELS } from "./conversationalQuestionnaireFlow";
import { countIssues, type IssueCounts, type SessionIssue } from "./questionnaireSessionIssues";

export interface NotionQuestionnaireRow {
  sessionId: string;
  pageId: string;
  url: string;
  title: string;
  status: string | null;
  people: string[];
}

export type NotionIndexState =
  | { state: "loading" }
  | { state: "ok"; rows: ReadonlyMap<string, NotionQuestionnaireRow>; readAt: string }
  | { state: "unavailable"; error: string };

/** Reads the Notion base through `questionnaire-notion-index` (admin, read only). */
export async function loadNotionIndex(): Promise<NotionIndexState> {
  try {
    const { data, error } = await supabase.functions.invoke("questionnaire-notion-index", { body: {} });
    const payload = data as { success?: boolean; rows?: NotionQuestionnaireRow[]; read_at?: string; error?: string } | null;
    if (error || !payload?.success || !Array.isArray(payload.rows)) {
      return { state: "unavailable", error: error?.message ?? payload?.error ?? "Réponse de Notion illisible" };
    }
    return {
      state: "ok",
      rows: new Map(payload.rows.map((row) => [row.sessionId, row])),
      readAt: payload.read_at ?? new Date().toISOString(),
    };
  } catch (error) {
    return { state: "unavailable", error: error instanceof Error ? error.message : String(error) };
  }
}

/** What the list needs from an admin session row. */
export interface QuestionnaireSessionInput {
  id: string;
  started_at: string | null;
  duration_seconds: number | null;
  tester_label: string | null;
  environment_id: string;
  context_type?: string | null;
  locale?: string | null;
  device_class?: string | null;
  game_over_reason?: string | null;
  conversation_log?: unknown[] | null;
  questionnaire_responses: unknown;
}

export type NameSource = "notion" | "tester" | "email" | "none";

/** « Mael - 17.12.2026 » → « Mael »: the date is already in its own column. */
export function cleanTesterLabel(label: string | null | undefined): string {
  return (label ?? "").replace(/\s*[-–·]\s*\d{1,2}[./]\d{1,2}[./]\d{2,4}\s*$/, "").trim();
}

export function personName(session: QuestionnaireSessionInput, notion: NotionQuestionnaireRow | undefined): { name: string; source: NameSource } {
  const people = (notion?.people ?? []).filter(Boolean);
  if (people.length) return { name: people.join(", "), source: "notion" };
  const tester = cleanTesterLabel(session.tester_label);
  if (tester) return { name: tester, source: "tester" };
  const email = conversationalData(session)?.consent?.contact_email?.trim();
  if (email) return { name: email, source: "email" };
  return { name: "Anonyme", source: "none" };
}

export function conversationalData(session: Pick<QuestionnaireSessionInput, "questionnaire_responses">): QuestionnaireConversationalData | null {
  return isConversationalQuestionnaire(session.questionnaire_responses) ? session.questionnaire_responses : null;
}

/** Global note of the wrap-up step, else the mean of the rated steps; null when nothing is rated. */
export function globalNote(data: QuestionnaireConversationalData | null): { value: number; kind: "global" | "mean" } | null {
  if (!data) return null;
  const global = normalizeScore(data.dimensions?.wrap_up?.score);
  if (global !== null) return { value: global, kind: "global" };
  const scores = CONVERSATIONAL_DIMENSIONS
    .map((key) => normalizeScore(data.dimensions?.[key]?.score))
    .filter((score): score is 1 | 2 | 3 | 4 | 5 => score !== null);
  if (!scores.length) return null;
  return { value: Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10, kind: "mean" };
}

export interface QuestionnaireListRow {
  sessionId: string;
  name: string;
  nameSource: NameSource;
  testerLabel: string | null;
  email: string | null;
  startedAt: string | null;
  device: string | null;
  locale: string | null;
  callMode: "streaming_avatar" | "tts" | null;
  avatarFallback: boolean;
  durationSeconds: number | null;
  turnCount: number | null;
  note: { value: number; kind: "global" | "mean" } | null;
  issues: IssueCounts;
  notion: NotionQuestionnaireRow | null;
  /** True when Notion was read and has no row for this session. */
  missingInNotion: boolean;
  environmentId: string;
}

export function buildQuestionnaireRow(
  session: QuestionnaireSessionInput,
  notionState: NotionIndexState,
  issues: readonly SessionIssue[] | undefined,
): QuestionnaireListRow {
  const notion = notionState.state === "ok" ? notionState.rows.get(session.id) ?? null : null;
  const data = conversationalData(session);
  const context = data?.session_context;
  const { name, source } = personName(session, notion ?? undefined);
  return {
    sessionId: session.id,
    name,
    nameSource: source,
    testerLabel: session.tester_label,
    email: data?.consent?.contact_email?.trim() || null,
    startedAt: session.started_at,
    device: context?.device_class ?? session.device_class ?? null,
    locale: session.locale ?? null,
    callMode: context?.call_mode ?? null,
    avatarFallback: context?.avatar_fallback === true,
    durationSeconds: context?.duration_seconds ?? session.duration_seconds ?? null,
    turnCount: context?.turn_count ?? (Array.isArray(session.conversation_log) ? session.conversation_log.length : null),
    note: globalNote(data),
    issues: countIssues(issues),
    notion,
    missingInNotion: notionState.state === "ok" && !notion,
    environmentId: session.environment_id,
  };
}

/** Lines shown (Notion is the reference) and lines hidden because their Notion row is gone. */
export function splitByNotion(rows: readonly QuestionnaireListRow[]): { shown: QuestionnaireListRow[]; hidden: QuestionnaireListRow[] } {
  return {
    shown: rows.filter((row) => !row.missingInNotion),
    hidden: rows.filter((row) => row.missingInNotion),
  };
}

/** Notion rows without a questionnaire in the app (answers erased, or written by another project). */
export function notionOnlyRows(notionState: NotionIndexState, sessionIds: ReadonlySet<string>): NotionQuestionnaireRow[] {
  if (notionState.state !== "ok") return [];
  return [...notionState.rows.values()].filter((row) => !sessionIds.has(row.sessionId));
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || !Number.isFinite(totalSeconds)) return "—";
  const rounded = Math.round(totalSeconds);
  const minutes = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return minutes ? `${minutes} min ${String(rest).padStart(2, "0")}` : `${rest} s`;
}

export function formatNote(note: QuestionnaireListRow["note"]): string {
  if (!note) return "—";
  const value = Number.isInteger(note.value) ? String(note.value) : note.value.toFixed(1).replace(".", ",");
  return note.kind === "global" ? `${value}/5` : `moy. ${value}/5`;
}

/**
 * Text to paste into a debugging session: who, when, where, what the person said about the technique
 * and every issue found in the traces. No transcript, no secret.
 */
export function diagnosticText(row: QuestionnaireListRow, data: QuestionnaireConversationalData | null, issues: readonly SessionIssue[]): string {
  const context = data?.session_context;
  const lines = [
    `# Bugs de la session ${row.sessionId}`,
    "",
    `- Personne : ${row.name}`,
    `- Date : ${row.startedAt ?? "inconnue"} · environnement ${row.environmentId}`,
    `- Appareil : ${row.device ?? "inconnu"} · mode : ${row.callMode ?? "inconnu"}${row.avatarFallback ? " (repli voix)" : ""} · langue : ${row.locale ?? "inconnue"}`,
    `- Durée : ${formatDuration(row.durationSeconds)} · répliques : ${row.turnCount ?? "—"} · fin : ${context?.end_reason ?? "inconnue"}`,
    `- Temps de réponse moyen / max : ${context?.avg_latency_ms ?? "—"} ms / ${context?.max_latency_ms ?? "—"} ms`,
  ];
  const technical = data?.dimensions?.technical;
  if (technical && (technical.answer?.trim() || technical.follow_up?.answer?.trim())) {
    lines.push("", `## Ce que la personne a dit (${DIMENSION_LABELS.technical}, ${technical.score ?? "non évalué"}/5)`, "");
    if (technical.answer?.trim()) lines.push(`> ${technical.answer.trim()}`);
    if (technical.follow_up?.answer?.trim()) lines.push(`> ${technical.follow_up.question} — ${technical.follow_up.answer.trim()}`);
  }
  lines.push("", `## Traces (${issues.length})`, "");
  if (!issues.length) lines.push("Aucune erreur enregistrée pour cette session.");
  for (const issue of issues) {
    const kind = issue.kind === "failure" ? "PANNE" : issue.kind === "fallback" ? "REPLI" : "LENT";
    lines.push(`- [${kind}] ${issue.at ?? "session"}${issue.turnIndex != null ? ` · réplique ${issue.turnIndex}` : ""} · ${issue.title}${issue.detail ? `\n  ${issue.detail}` : ""}`);
  }
  return lines.join("\n");
}
