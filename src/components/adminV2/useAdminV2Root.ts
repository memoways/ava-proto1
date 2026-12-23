import { useLayoutEffect } from "react";

/** Puts `data-admin="v2"` on <html> while a page of the new admin is shown: without it, none of its styles apply. */
export function useAdminV2Root(): void {
  useLayoutEffect(() => {
    document.documentElement.dataset.admin = "v2";
    return () => { delete document.documentElement.dataset.admin; };
  }, []);
}
