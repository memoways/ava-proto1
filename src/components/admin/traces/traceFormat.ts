import type { ConversationTraceOutboxRecord } from "@/services/conversationTraceOutbox";
import type { ConversationTurnTraceRow } from "@/types";

export interface DiagnosticSession {
  id: string;
  name: string | null;
  started_at: string | null;
  ended_at: string | null;
}

export function sessionLabel(session: DiagnosticSession): string {
  const date = session.started_at ? new Date(session.started_at).toLocaleString("fr-CH") : "date inconnue";
  return `${session.name || session.id.slice(0, 8)} · ${date}`;
}

export function formatMs(value: number | null | undefined): string {
  return typeof value === "number" ? `${value} ms` : "—";
}

export function formatChars(value: number | null | undefined): string {
  return typeof value === "number" ? `${value.toLocaleString("fr-CH")} car.` : "—";
}

export const MEMORY_LISTS = ["userFacts", "maxDisclosures", "commitments", "openThreads", "topics"] as const;

/** Length of each list of the structured memory, in the order of `MEMORY_LISTS`. */
export function memoryListSizes(value: unknown): number[] {
  const memory = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return MEMORY_LISTS.map((key) => (Array.isArray(memory[key]) ? (memory[key] as unknown[]).length : 0));
}

export function countMemoryItems(value: unknown): number {
  return memoryListSizes(value).reduce((sum, size) => sum + size, 0);
}

export function countStatuses(entries: ReadonlyArray<{ status: string }> | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of entries ?? []) counts[entry.status] = (counts[entry.status] ?? 0) + 1;
  return counts;
}

/** Traduit un message technique brut en explication lisible pour l'admin. */
export function explainStepError(raw: string | null | undefined): string | null {
  const message = raw?.trim();
  if (!message) return null;
  const timeout = message.match(/timed out after (\d+)\s*ms/i);
  if (timeout) {
    return `RAG interrompu après ${timeout[1]} ms (délai de dégradation) : la requête Voyage était encore en vol, le tour a continué sans contexte narratif. Message brut : ${message}`;
  }
  const http = message.match(/^HTTP (\d{3})/);
  if (http) {
    return `Échec serveur ${http[1]} sur query-rag : ${message}`;
  }
  return message;
}

/** Where the trace of the chosen turn is, between this browser and the database. */
export function traceStateLabel(local: Pick<ConversationTraceOutboxRecord, "status"> | null, found: boolean): string {
  if (!local) return found ? "Enregistrée" : "Aucune trace";
  return local.status === "pending" ? "En attente locale"
    : local.status === "syncing" ? "Synchronisation"
      : local.status === "uploaded" ? "Enregistrée"
        : "Erreur";
}

/** A trace still kept by this browser, read like a saved one. */
export function localTraceRow(record: ConversationTraceOutboxRecord): ConversationTurnTraceRow {
  return {
    id: `local:${record.key}`,
    session_id: record.sessionId,
    turn_id: record.trace.identity.turnId,
    turn_index: record.turnIndex,
    schema_version: record.trace.schemaVersion,
    character_name: record.trace.identity.characterName,
    status: record.status,
    trace: record.trace,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}
export const isLocalOnly = (row: { id: string }): boolean => row.id.startsWith("local:");

/** What OpenRouter really received, without the messages. */
export function sentSettings(upstream: Record<string, unknown> | null | undefined) {
  return upstream
    ? { model: upstream.model, temperature: upstream.temperature, top_p: upstream.top_p, max_tokens: upstream.max_tokens, reasoning: upstream.reasoning }
    : null;
}
