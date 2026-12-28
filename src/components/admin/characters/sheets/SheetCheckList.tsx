import { SHEET_CHECK_VERDICT } from "@/services/characterSheetCheck";
import type { SheetCheckState } from "./useSheetCheck";

/** Result of the sheet check in the current admin. */
export function SheetCheckList({ checks, checking }: Pick<SheetCheckState, "checks" | "checking">) {
  if (checking) return <p className="text-xs text-muted-foreground" role="status">Contrôle des fiches en cours…</p>;
  if (!checks?.length) return null;
  const blocked = checks.some((check) => check.status === "blocked");
  return (
    <div role={blocked ? "alert" : "status"} className={`rounded border px-3 py-2 text-xs space-y-1 ${blocked ? "border-destructive/50 bg-destructive/10 text-destructive" : "bg-muted/30"}`}>
      <p className="font-medium">Contrôle des fiches</p>
      <ul className="list-disc pl-4 space-y-0.5">
        {checks.map(({ key, name, status, notes }) => <li key={key}><strong>{name}</strong> {SHEET_CHECK_VERDICT[status]}{notes.length ? `. ${notes.join(" ")}` : ""}</li>)}
      </ul>
    </div>
  );
}
