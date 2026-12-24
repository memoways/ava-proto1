import { createContext, useContext, useId, useLayoutEffect } from "react";

export const HoldPageContext = createContext<((id: string, held: boolean) => void) | null>(null);

/**
 * No typing on the page while `busy`: for a rereading that will replace the fields. A save needs nothing, `saving` of
 * `useUnsavedChanges` is enough. Outside the new admin (isolated tests) it does nothing.
 */
export function useHoldPage(busy: boolean): void {
  const hold = useContext(HoldPageContext);
  const id = useId();
  useLayoutEffect(() => {
    hold?.(id, busy);
    return () => hold?.(id, false);
  }, [hold, id, busy]);
}
