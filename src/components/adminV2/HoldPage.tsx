import { useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import { UnsavedChangesContext, type UnsavedStore } from "@/components/admin/unsaved/context";
import { HoldPageContext } from "./useHoldPage";

/**
 * Holds the page while a save or a rereading runs: its answer replaces the fields, so a text typed meanwhile
 * would be lost. Every page that declares its draft with `saving` is covered; a rereading asks with `useHoldPage`.
 */
export function HoldPage({ children }: { children: ReactNode }) {
  const store = useContext(UnsavedChangesContext);
  const page = useRef<HTMLDivElement>(null);
  const holders = useRef(new Set<string>());
  const focused = useRef<HTMLElement | null>(null);

  const hold = useCallback((id: string, held: boolean) => {
    if (held) holders.current.add(id);
    else holders.current.delete(id);
    const node = page.current;
    const next = holders.current.size > 0;
    if (!node || node.inert === next) return;
    if (next) focused.current = node.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    node.inert = next;
    // `inert` drops the focus: give it back where it was, unless the person moved on.
    if (!next && focused.current?.isConnected && document.activeElement === document.body) focused.current.focus({ preventScroll: true });
  }, []);

  const watched = useMemo<UnsavedStore | null>(() => store && {
    ...store,
    set: (id, section) => { store.set(id, section); hold(id, Boolean(section.saving)); },
    remove: (id) => { store.remove(id); hold(id, false); },
  }, [store, hold]);

  return (
    <HoldPageContext.Provider value={hold}>
      <UnsavedChangesContext.Provider value={watched}>
        <div ref={page}>{children}</div>
      </UnsavedChangesContext.Provider>
    </HoldPageContext.Provider>
  );
}
