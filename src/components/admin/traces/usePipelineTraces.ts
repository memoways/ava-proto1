import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { supabase } from "@/integrations/supabase/client";
import { getBrowserDiagnostics } from "@/services/browserCapabilities";
import { materializeConversationTurnTrace } from "@/services/conversationTraceFormat";
import {
  discardConversationTraceOutboxRecord,
  listConversationTraceOutboxRecords,
  prewarmConversationTraceOutbox,
  retryConversationTraceOutboxRecord,
  subscribeConversationTraceOutbox,
  type ConversationTraceOutboxRecord,
} from "@/services/conversationTraceOutbox";
import {
  fetchConversationTurnTrace,
  fetchConversationTurnTraceSummaries,
  type ConversationTurnTraceSummary,
} from "@/services/conversationTraceService";
import { getPassiveNetworkVerdict, getPassiveVoiceNetworkObservation } from "@/services/networkDiagnostics";
import type { ConversationTurnTraceRow } from "@/types";
import { countStatuses, isLocalOnly, localTraceRow, type DiagnosticSession } from "./traceFormat";

/** Sessions proposed at most, and turns read at most in one session (`fetchConversationTurnTraceSummaries`). */
export const TRACED_SESSIONS_MAX = 100;
export const TRACED_TURNS_MAX = 200;

export interface TraceErrors {
  sessions?: string;
  turns?: string;
  trace?: string;
  /** The traces kept by this browser could not be read: those of the database are shown. */
  local?: string;
}

interface Options {
  /** Asks before a local trace is erased. */
  confirm?: Confirm;
  /** Failures are given in `errors` for the page to show, instead of a toast that goes away. */
  ownErrors?: boolean;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Sessions played in diagnostic mode, their turns and the trace of the chosen one. `?session=` and `?turn=` hold the choice. */
export function usePipelineTraces({ confirm, ownErrors = false }: Options = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sessions, setSessions] = useState<DiagnosticSession[]>([]);
  const [sessionsRead, setSessionsRead] = useState(false);
  const [traceSummaries, setTraceSummaries] = useState<ConversationTurnTraceSummary[]>([]);
  /** Session whose turns are in `traceSummaries`. */
  const [turnsOf, setTurnsOf] = useState<string | null>(null);
  const [selectedTrace, setSelectedTrace] = useState<ConversationTurnTraceRow | null>(null);
  const [localRecords, setLocalRecords] = useState<ConversationTraceOutboxRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<TraceErrors>({});
  /** Rereading the turns must reread the open trace too, even when its turn did not change. */
  const [turnReads, setTurnReads] = useState(0);
  const turnsRequestId = useRef(0);
  const traceRequestId = useRef(0);
  const traceCache = useRef(new Map<string, ConversationTurnTraceRow>());
  const selectedSessionId = searchParams.get("session") || "";
  const requestedTurn = Number(searchParams.get("turn") || 0);

  const fail = useCallback((what: keyof TraceErrors, error: unknown, text = messageOf(error)) => {
    if (ownErrors) setErrors((current) => ({ ...current, [what]: messageOf(error) }));
    else toast.error(text);
  }, [ownErrors]);
  const clear = useCallback((...what: Array<keyof TraceErrors>) => {
    setErrors((current) => (what.some((name) => current[name]) ? { ...current, ...Object.fromEntries(what.map((name) => [name, undefined])) } : current));
  }, []);

  const selectedTurnIndex = useMemo(() => {
    if (!traceSummaries.length) return null;
    return traceSummaries.find((row) => row.turn_index === requestedTurn)?.turn_index
      ?? traceSummaries[traceSummaries.length - 1].turn_index;
  }, [requestedTurn, traceSummaries]);

  const loadSessions = useCallback(async () => {
    const { data, error } = await supabase
      .from("sessions")
      .select("id, name, started_at, ended_at")
      .eq("diagnostic_trace_enabled", true)
      .order("started_at", { ascending: false })
      .limit(TRACED_SESSIONS_MAX);
    if (error) throw new Error(error.message);
    setSessions(data || []);
    setSessionsRead(true);
    clear("sessions");
    if (!selectedSessionId && data?.[0]) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.set("session", data[0].id);
        return next;
      }, { replace: true });
    }
  }, [clear, selectedSessionId, setSearchParams]);

  const loadTraceSummaries = useCallback(async () => {
    const requestId = ++turnsRequestId.current;
    const current = () => requestId === turnsRequestId.current;
    if (!selectedSessionId) {
      setTraceSummaries([]);
      setSelectedTrace(null);
      // The reading under way, if any, is no longer the current one: it will not say it is over.
      setLoading(false);
      return;
    }
    setLoading(true);
    // With its own errors, the page keeps the open trace on screen until the reread one arrives.
    if (!ownErrors) setSelectedTrace(null);
    traceCache.current.clear();
    try {
      const [remote, local] = await Promise.all([
        fetchConversationTurnTraceSummaries(selectedSessionId),
        ownErrors
          ? listConversationTraceOutboxRecords(selectedSessionId).then(
            (records) => { if (current()) clear("local"); return records; },
            (error) => { if (current()) fail("local", error); return []; },
          )
          : listConversationTraceOutboxRecords(selectedSessionId),
      ]);
      if (!current()) return;
      setLocalRecords(local);
      const remoteTurns = new Set(remote.map((row) => row.turn_index));
      const pending = local
        .filter((record) => !remoteTurns.has(record.turnIndex))
        .map((record) => {
          const { trace: _trace, ...summary } = localTraceRow(record);
          return summary;
        });
      setTraceSummaries([...remote, ...pending].sort((a, b) => a.turn_index - b.turn_index));
      setTurnsOf(selectedSessionId);
      if (ownErrors) setTurnReads((reads) => reads + 1);
      clear("turns", "trace");
    } catch (error) {
      if (current()) fail("turns", error, `Chargement impossible : ${messageOf(error)}`);
    } finally {
      if (current()) setLoading(false);
    }
  }, [clear, fail, ownErrors, selectedSessionId]);

  const readSessions = useCallback(() => loadSessions().catch((error) => fail("sessions", error)), [fail, loadSessions]);
  useEffect(() => { void readSessions(); }, [readSessions]);

  useEffect(() => {
    const ready = prewarmConversationTraceOutbox();
    void (ownErrors ? ready.catch(() => undefined) : ready).then(() => loadTraceSummaries()).catch(() => {});
    return subscribeConversationTraceOutbox(() => void loadTraceSummaries());
  }, [loadTraceSummaries, ownErrors]);

  const loadSelectedTrace = useCallback(async () => {
    if (!selectedSessionId || selectedTurnIndex === null) {
      setSelectedTrace(null);
      return;
    }
    const requestId = ++traceRequestId.current;
    const cacheKey = `${selectedSessionId}:${selectedTurnIndex}`;
    const cachedTrace = traceCache.current.get(cacheKey);
    if (cachedTrace) {
      setSelectedTrace(cachedTrace);
      clear("trace");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let row = await fetchConversationTurnTrace(selectedSessionId, selectedTurnIndex);
      if (!row) {
        const local = (await listConversationTraceOutboxRecords(selectedSessionId))
          .find((record) => record.turnIndex === selectedTurnIndex);
        if (local) row = localTraceRow(local);
      }
      if (requestId === traceRequestId.current) {
        if (row) traceCache.current.set(cacheKey, row);
        setSelectedTrace(row);
        clear("trace");
      }
    } catch (error) {
      if (requestId === traceRequestId.current) fail("trace", error, `Chargement impossible : ${messageOf(error)}`);
    } finally {
      if (requestId === traceRequestId.current) setLoading(false);
    }
  }, [clear, fail, selectedSessionId, selectedTurnIndex]);

  useEffect(() => {
    void loadSelectedTrace();
  }, [loadSelectedTrace, turnReads]);

  const selectSession = (sessionId: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("session", sessionId);
      next.delete("turn");
      return next;
    }, { replace: true });
  };

  const selectTurn = (turn: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("turn", turn);
      return next;
    }, { replace: true });
  };

  const exportTrace = () => {
    if (!selectedTrace) return;
    const materialized = materializeConversationTurnTrace(selectedTrace.trace);
    const blob = new Blob([JSON.stringify(materialized, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `max-trace-${selectedTrace.session_id}-turn-${selectedTrace.turn_index}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  // Keep V2 compact while the accordions are closed. Exact large strings are
  // only materialized inside the prompt/payload accordion content.
  const trace = selectedTrace?.trace ?? null;
  const localRecord = localRecords.find((record) => record.turnIndex === selectedTurnIndex) ?? null;
  const rawTimings = selectedTrace?.trace.schemaVersion === 2 ? selectedTrace.trace.timings : null;
  const networkVerdict = getPassiveNetworkVerdict(getBrowserDiagnostics(), {
    bps: rawTimings?.traceUploadBps,
    durationMs: rawTimings?.traceUploadMs,
  }, getPassiveVoiceNetworkObservation());
  const promptBudget = trace?.prompt?.budget;
  const unitStatusCounts = useMemo(() => countStatuses(promptBudget?.units), [promptBudget?.units]);
  const ragStatusCounts = useMemo(() => countStatuses(promptBudget?.ragSelection), [promptBudget?.ragSelection]);
  const postTurnOutput = trace
    ? (trace.gm.postTurn as { parsedOutput?: { memory_delta?: unknown; memory_after?: unknown } }).parsedOutput
    : undefined;

  const retryLocal = async () => {
    if (!localRecord) return;
    if (!ownErrors) return retryConversationTraceOutboxRecord(localRecord.key);
    await retryConversationTraceOutboxRecord(localRecord.key).catch((error) => toast.error(`Nouvel essai impossible : ${messageOf(error)}`));
  };
  const discardLocal = async () => {
    if (!localRecord) return;
    const { key } = localRecord;
    const alone = !selectedTrace || isLocalOnly(selectedTrace);
    if (confirm && !await confirm({
      title: `Supprimer la trace du tour ${localRecord.turnIndex} de ce navigateur ?`,
      text: alone
        ? "Elle n’est pas encore enregistrée dans la base : elle sera perdue pour toujours."
        : "Ce qui est déjà enregistré dans la base reste. Ce qui attend encore dans ce navigateur est perdu.",
      action: "Supprimer",
    })) return;
    if (!ownErrors) return discardConversationTraceOutboxRecord(key);
    await discardConversationTraceOutboxRecord(key).catch((error) => toast.error(`Suppression impossible : ${messageOf(error)}`));
  };

  return {
    sessions, sessionsRead, readSessions,
    selectedSessionId, selectSession,
    traceSummaries, turnsOf, loadTraceSummaries,
    requestedTurn, selectedTurnIndex, selectTurn,
    selectedTrace, trace, loadSelectedTrace, exportTrace,
    localRecord, retryLocal, discardLocal,
    loading, errors, networkVerdict,
    promptBudget, unitStatusCounts, ragStatusCounts,
    memoryBefore: trace?.memory.structuredMemoryBefore,
    memoryDelta: postTurnOutput?.memory_delta,
    memoryAfter: postTurnOutput?.memory_after,
  };
}
