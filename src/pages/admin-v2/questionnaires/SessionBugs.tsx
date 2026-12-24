import { Link } from "react-router-dom";
import { copyDiagnostic } from "@/components/admin/questionnaires/copyDiagnostic";
import { time } from "@/components/admin/questionnaires/questionnaireText";
import { Fold } from "@/components/adminV2/Levels";
import { adminV2TabPath } from "@/services/adminV2Menu";
import type { IssueCounts, SessionIssue } from "@/services/questionnaireSessionIssues";
import { plural } from "./words";

const KIND = { failure: { label: "Panne", tone: "bad" }, fallback: { label: "Repli", tone: "watch" }, slow: { label: "Lent", tone: "shared" } } as const;

interface Reading {
  loading: boolean;
  /** Traces that could not be read: « none » is not known then. */
  unreadable: readonly string[];
}

/** The bugs of a line of the list, by kind. */
export function BugTags({ counts, loading, unreadable }: Reading & { counts: IssueCounts }) {
  if (loading) return <span className="adm2-help">…</span>;
  const { failures, fallbacks, slow } = counts;
  if (failures + fallbacks + slow === 0) return unreadable.length > 0 ? <span className="adm2-tag adm2-tag-bad">non lu</span> : <span className="adm2-help">aucun</span>;
  return (
    <span className="adm2-quest-tags">
      {failures > 0 ? <span className="adm2-tag adm2-tag-bad">{plural(failures, "panne")}</span> : null}
      {fallbacks > 0 ? <span className="adm2-tag adm2-tag-watch">{plural(fallbacks, "repli")}</span> : null}
      {slow > 0 ? <span className="adm2-tag adm2-tag-shared">{plural(slow, "lente")}</span> : null}
    </span>
  );
}

function Issue({ issue }: { issue: SessionIssue }) {
  const { label, tone } = KIND[issue.kind];
  return (
    <li>
      <p className="adm2-item-name">
        <span className={`adm2-tag adm2-tag-${tone}`}>{label}</span>
        <span className="adm2-help">{issue.at ? time(issue.at) : "toute la session"}{issue.turnIndex != null ? ` · réplique ${issue.turnIndex}` : ""}</span>
      </p>
      <p className="adm2-text-source">{issue.title}</p>
      {issue.detail ? <p className="adm2-help adm2-mono">{issue.detail}</p> : null}
    </li>
  );
}

/** What went wrong during the session of an answer. */
export function SessionBugs({ sessionId, issues, loading, unreadable, diagnostic }: Reading & { sessionId: string; issues: readonly SessionIssue[]; diagnostic: string }) {
  const problems = issues.filter((issue) => issue.kind !== "slow");
  const slow = issues.filter((issue) => issue.kind === "slow");
  return (
    <section className="adm2-stack" aria-label="Bugs de la session">
      <div className="adm2-line">
        <p className="adm2-help">{loading ? "Lecture des traces…" : `${plural(problems.length, "problème")}, ${plural(slow.length, "réplique lente", "répliques lentes")}`}</p>
        <div className="adm2-actions">
          <button type="button" className="adm2-button" disabled={loading} onClick={() => void copyDiagnostic(diagnostic)}>Copier pour diagnostic</button>
          <Link className="adm2-button" to={`${adminV2TabPath("pipeline")}?session=${encodeURIComponent(sessionId)}`}>Pipeline des répliques</Link>
        </div>
      </div>
      {unreadable.length > 0 ? <p role="alert" className="adm2-notice adm2-notice-bad">Traces non lues, ou lues en partie : {unreadable.join(", ")}. La liste peut être incomplète.</p> : null}
      {!loading && issues.length === 0 && unreadable.length === 0 ? <p className="adm2-empty">Aucune erreur enregistrée pour cette session.</p> : null}
      {problems.length > 0 ? <ul className="adm2-items">{problems.map((issue, index) => <Issue key={index} issue={issue} />)}</ul> : null}
      {slow.length > 0 ? <Fold title={`Répliques lentes (${slow.length})`}><ul className="adm2-items">{slow.map((issue, index) => <Issue key={index} issue={issue} />)}</ul></Fold> : null}
    </section>
  );
}
