import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAdminSessionHistory } from "@/services/adminSessionHistory";
import type { SessionRow } from "@/components/admin/SessionsTab";

/** History shared by « Sessions » and « Questionnaires ». Read once, the first time `enabled` is true. */
export function useAdminSessions(enabled = true) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionLoadError, setSessionLoadError] = useState<string | null>(null);
  /** The list was received at least once: an empty one is then really empty. */
  const [sessionsRead, setSessionsRead] = useState(false);
  const sessionLoadController = useRef<AbortController | null>(null);
  const requested = useRef(false);

  const loadSessions = useCallback(async () => {
    sessionLoadController.current?.abort();
    const controller = new AbortController();
    sessionLoadController.current = controller;
    setSessionLoadError(null);
    try {
      const [data, { data: members }] = await Promise.all([
        fetchAdminSessionHistory<SessionRow>({ signal: controller.signal }),
        supabase.from("admin_users" as never).select("user_id,display_name").abortSignal(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      const memberNames = new Map(
        ((members ?? []) as Array<{ user_id: string; display_name: string }>)
          .map((member) => [member.user_id, member.display_name]),
      );
      setSessions(data.map(session => ({
        ...session,
        account_display_name: session.started_by_user_id
          ? memberNames.get(session.started_by_user_id) ?? "membre"
          : "public",
      })));
      setSessionsRead(true);
    } catch (error) {
      if (!controller.signal.aborted) setSessionLoadError(error instanceof Error ? error.message : "Historique indisponible");
    }
  }, []);

  useEffect(() => {
    if (!enabled || requested.current) return;
    requested.current = true;
    void loadSessions();
  }, [enabled, loadSessions]);

  useEffect(() => () => {
    sessionLoadController.current?.abort();
    requested.current = false;
  }, []);

  return { sessions, sessionsRead, sessionLoadError, loadSessions };
}
