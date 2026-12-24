import { useEffect, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  DEFAULT_ADMIN_TAB,
  adminSessionPath,
  adminTabPath,
  findAdminTab,
  movedAdminPath,
  resolveAdminPath,
} from "@/services/adminNavigation";

/**
 * Which page the address names. Both admins read the same addresses, with the same redirections.
 * `ownTab`: the pages only the new admin has (`adminV2Menu.ts`); the current admin does not know them.
 */
export function useAdminLocation(ownTab?: (pathname: string) => string | null) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // A moved page is resolved at once, so the first render already knows which screen it opens.
  const movedPath = movedAdminPath(location.pathname);
  const pathLocation = useMemo(() => resolveAdminPath(movedPath ?? location.pathname), [movedPath, location.pathname]);
  const legacyTab = searchParams.get("tab");
  const requestedLocation = legacyTab ? findAdminTab(legacyTab) : null;
  const defaultLocation = findAdminTab(DEFAULT_ADMIN_TAB)!;
  const own = legacyTab ? null : ownTab?.(location.pathname) ?? null;
  const activeGroup = own ? "" : requestedLocation?.group.id ?? pathLocation?.group ?? defaultLocation.group.id;
  const activeTab = own ?? requestedLocation?.tab.id ?? pathLocation?.tab ?? defaultLocation.tab.id;
  const selectedSessionId = activeTab === "sessions" ? pathLocation?.sessionId ?? null : null;

  // Canonicaliser les anciennes URL ?tab=... et les chemins admin incomplets/inconnus.
  useEffect(() => {
    if (own) return;
    if (requestedLocation) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("tab");
      navigate({ pathname: adminTabPath(requestedLocation.tab.id), search: nextParams.toString() }, { replace: true });
      return;
    }
    if (legacyTab) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("tab");
      navigate({
        pathname: pathLocation ? location.pathname : adminTabPath(DEFAULT_ADMIN_TAB),
        search: nextParams.toString(),
      }, { replace: true });
      return;
    }
    if (movedPath || !pathLocation) {
      navigate({ pathname: movedPath ?? adminTabPath(DEFAULT_ADMIN_TAB), search: searchParams.toString() }, { replace: true });
    }
  }, [legacyTab, location.pathname, movedPath, navigate, own, pathLocation, requestedLocation, searchParams]);

  const navigateToTab = (tabId: string) => navigate(adminTabPath(tabId));
  const openSession = (sessionId: string | null) => navigate(sessionId ? adminSessionPath(sessionId) : adminTabPath("sessions"));

  return { activeGroup, activeTab, selectedSessionId, searchParams, navigateToTab, openSession };
}
