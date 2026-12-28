import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { checkCharacterSheets, type PlayableKey, type SheetCheck } from "@/services/characterSheetCheck";

const names = (checks: SheetCheck[]) => checks.map((check) => check.name).join(" et ");

/** Checks that the characters can still answer, and says it at once when one cannot. Shared by the two admins. */
export function useSheetCheck() {
  const [checks, setChecks] = useState<SheetCheck[] | null>(null);
  const [checking, setChecking] = useState(false);
  const last = useRef(0);

  const run = useCallback(async (keys?: readonly PlayableKey[]) => {
    const mine = ++last.current;
    setChecking(true);
    const found = await checkCharacterSheets(keys);
    if (mine !== last.current) return;
    setChecks(found);
    setChecking(false);
    const blocked = found.filter((check) => check.status === "blocked");
    const unknown = found.filter((check) => check.status === "unknown");
    if (blocked.length) toast.error(`${names(blocked)} ne ${blocked.length > 1 ? "peuvent" : "peut"} pas répondre avec cette fiche. Le détail est dans la page.`, { duration: 30_000 });
    else if (unknown.length) toast.warning(`Fiche de ${names(unknown)} non vérifiée. Relancez le contrôle avant de jouer.`);
  }, []);

  /** Forgets a verdict that no longer speaks of what is on screen. */
  const reset = useCallback(() => { last.current += 1; setChecks(null); setChecking(false); }, []);

  return { checks, checking, run, reset };
}
export type SheetCheckState = ReturnType<typeof useSheetCheck>;
