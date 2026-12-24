import { useCallback, useEffect, useRef, useState } from "react";

/**
 * One reading shown by a page, with its own failure: a block that cannot be read never hides the others.
 * `load` must be stable (module function or useCallback).
 */
export function useRead<T>(load: () => Promise<T>, everyMs?: number): { value: T | null; error: string | null; reload: () => void } {
  const [value, setValue] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);
  const reload = useCallback(() => {
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    load().then(
      (next) => { if (current()) { setValue(next); setError(null); } },
      (cause: unknown) => { if (current()) setError(cause instanceof Error ? cause.message : String(cause)); },
    );
  }, [load]);
  useEffect(() => {
    reload();
    const id = everyMs ? window.setInterval(reload, everyMs) : undefined;
    return () => { turn.current += 1; window.clearInterval(id); };
  }, [reload, everyMs]);
  return { value, error, reload };
}
