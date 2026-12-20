/**
 * The bugs of one questionnaire's session (Admin › Données › Questionnaires, detail): failures,
 * fallbacks and very slow replies read in the session's traces, a link to the session's pipeline
 * and a text to copy for a debugging session.
 */
import { Link } from "react-router-dom";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminTabPath } from "@/services/adminNavigation";
import type { SessionIssue } from "@/services/questionnaireSessionIssues";

const KIND_STYLES: Record<SessionIssue["kind"], { label: string; className: string }> = {
  failure: { label: "Panne", className: "bg-destructive/10 text-destructive border-destructive/30" },
  fallback: { label: "Repli", className: "bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-300" },
  slow: { label: "Lent", className: "bg-muted text-muted-foreground border-border" },
};

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "session");

export function IssueBadge({ kind, count }: { kind: SessionIssue["kind"]; count?: number }) {
  const style = KIND_STYLES[kind];
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${style.className}`}>
      {count != null ? `${count} ` : ""}{style.label.toLowerCase()}{count != null && count > 1 ? "s" : ""}
    </span>
  );
}

export default function QuestionnaireSessionIssuesPanel({
  sessionId,
  issues,
  loading,
  unreadable,
  diagnostic,
}: {
  sessionId: string;
  issues: readonly SessionIssue[];
  loading: boolean;
  unreadable: readonly string[];
  diagnostic: string;
}) {
  const problems = issues.filter((issue) => issue.kind !== "slow");
  const slow = issues.filter((issue) => issue.kind === "slow");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(diagnostic);
      toast.success("Texte de diagnostic copié");
    } catch {
      toast.error("Copie impossible dans ce navigateur");
    }
  };
  return (
    <section aria-label="Bugs de la session" className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          Bugs de la session{" "}
          <span className="text-sm font-normal text-muted-foreground">
            {loading ? "(lecture…)" : `(${problems.length} problème${problems.length > 1 ? "s" : ""}, ${slow.length} réplique${slow.length > 1 ? "s" : ""} lente${slow.length > 1 ? "s" : ""})`}
          </span>
        </h3>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void copy()} disabled={loading}>
            <Copy className="mr-1 h-3 w-3" /> Copier pour diagnostic
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to={`${adminTabPath("pipeline")}?session=${encodeURIComponent(sessionId)}`}>
              <ExternalLink className="mr-1 h-3 w-3" /> Pipeline des répliques
            </Link>
          </Button>
        </div>
      </div>
      {unreadable.length > 0 && (
        <p className="text-xs text-destructive">Traces illisibles : {unreadable.join(", ")}. La liste peut être incomplète.</p>
      )}
      {!loading && issues.length === 0 && (
        <p className="text-sm text-muted-foreground">Aucune erreur enregistrée pour cette session.</p>
      )}
      {problems.length > 0 && (
        <ul className="space-y-2" data-testid="session-problems">
          {problems.map((issue, index) => (
            <li key={`${issue.at}-${index}`} className="rounded-md border p-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <IssueBadge kind={issue.kind} />
                <span className="text-xs tabular-nums text-muted-foreground">
                  {time(issue.at)}{issue.turnIndex != null ? ` · réplique ${issue.turnIndex}` : ""}
                </span>
              </div>
              <p className="mt-1 font-medium leading-snug">{issue.title}</p>
              {issue.detail && <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{issue.detail}</p>}
            </li>
          ))}
        </ul>
      )}
      {slow.length > 0 && (
        <details className="rounded-md border p-2" data-testid="session-slow">
          <summary className="cursor-pointer text-sm">Répliques lentes ({slow.length})</summary>
          <ul className="mt-2 space-y-1">
            {slow.map((issue, index) => (
              <li key={`${issue.at}-${index}`} className="text-sm">
                <span className="mr-2 text-xs tabular-nums text-muted-foreground">{time(issue.at)}</span>{issue.title}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
