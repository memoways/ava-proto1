import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/services/posthogService";

/**
 * Meant to record the opening of one of the two old views (`admin_legacy_access_log`).
 * Known defect, kept as it was: the insert is prepared but never sent (docs/plan_admin_v2.md, lot 2).
 */
export function useLegacyAccessLog(activeGroup: string, activeTab: string) {
  useEffect(() => {
    if (activeGroup !== "legacy") return;
    trackEvent("admin_legacy_view_opened", { tab: activeTab });
    void supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      void supabase.from("admin_legacy_access_log" as never).insert({
        user_id: data.user.id,
        tab: activeTab,
      } as never);
    });
  }, [activeGroup, activeTab]);
}
