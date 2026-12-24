import { useEffect, useRef, useState } from "react";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { CALL_MODE_LABELS, FILM_LABELS, fmt, ms } from "@/components/admin/questionnaires/questionnaireText";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { Segments } from "@/components/adminV2/Segments";
import { Stat } from "@/components/adminV2/Stat";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { conversationalData, diagnosticText, formatDuration, type QuestionnaireListRow } from "@/services/questionnaireAdminList";
import type { SessionIssue } from "@/services/questionnaireSessionIssues";
import { AnswerText } from "./AnswerText";
import { SessionBugs } from "./SessionBugs";
import { deviceName, environmentName, known, localeName, noteOf, plural } from "./words";

type Part = "reponses" | "fiche" | "bugs";
const filled = (value: unknown, unit = "") => (value === null || value === undefined || value === "" ? "non renseigné" : `${value}${unit}`);

interface Props {
  session: SessionRow;
  row: QuestionnaireListRow;
  issues: readonly SessionIssue[];
  issuesLoading: boolean;
  unreadable: readonly string[];
  confirm: Confirm;
  onBack: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
}

/** One person's answers, on the full width of the page. Mounted anew for each session (`key`). */
export function AnswerDetail({ session, row, issues, issuesLoading, unreadable, confirm, onBack, onPrevious, onNext }: Props) {
  const [part, setPart] = useState<Part>("reponses");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);
  const data = conversationalData(session);
  const context = data?.session_context;
  const legacy = data ? null : session.questionnaire_responses;
  const note = noteOf(row, session);
  const problems = issues.filter((issue) => issue.kind !== "slow").length;
  const slow = issues.length - problems;
  const duration = known(formatDuration(row.durationSeconds));
  const mode = row.callMode ? `${CALL_MODE_LABELS[row.callMode]}${row.avatarFallback ? " (repli voix)" : ""}` : "non enregistré";
  const average = ms(context?.avg_latency_ms);
  const slowest = known(ms(context?.max_latency_ms));
  const facts: Array<[string, string]> = [
    ["Note", `${note.text} (${note.kind})`],
    ["Durée", duration],
    ["Répliques", filled(row.turnCount)],
    ["Mode", mode],
    ["Réponse moyenne", known(average)],
    ["Réponse la plus lente", slowest],
    ["Personnages", context?.characters_called?.length ? context.characters_called.map((id) => displayNameForCharacter(id)).join(", ") : "non enregistré"],
    ["Fin", context?.end_reason ?? session.game_over_reason ?? "non enregistrée"],
    ...(context ? [
      ["Film", context.film ? FILM_LABELS[context.film] : "non renseigné"],
      ["Mains libres", context.hands_free ? "Oui" : "Non"],
      ["Erreurs micro", context.mic_errors == null ? "non enregistré" : String(context.mic_errors)],
    ] as Array<[string, string]> : []),
    ...(data?.choices?.age ? [["Âge", data.choices.age] as [string, string]] : []),
    ["Testeur", row.testerLabel ?? "sans invitation"],
    ["Session", session.id.slice(0, 8)],
  ];
  const old: Array<[string, string]> = legacy ? [
    ["Note expérience", filled(legacy.experience_rating, "/10")], ["Mot clé", filled(legacy.experience_word)],
    ["Immersion histoire", filled(legacy.immersion_story, "/5")], ["Immersion naturel", filled(legacy.immersion_natural, "/5")],
    ["Écoute Max", filled(legacy.mechanic_listening, "/5")], ["Latence gênante", filled(legacy.mechanic_latency)],
    ["Compris objectif", filled(legacy.narration_understood)], ["Envie continuer", filled(legacy.narration_continue, "/5")],
  ] : [];

  return (
    <section className="adm2-stack" aria-label={`Questionnaire de ${row.name}`} data-testid="answer-detail">
      <div className="adm2-line">
        <button type="button" className="adm2-button adm2-button-quiet" onClick={onBack}><span aria-hidden>‹ </span>Toutes les réponses</button>
        <div className="adm2-actions">
          <button type="button" className="adm2-button" disabled={!onPrevious} onClick={onPrevious}>Précédente</button>
          <button type="button" className="adm2-button" disabled={!onNext} onClick={onNext}>Suivante</button>
        </div>
      </div>
      <div>
        <h2 ref={title} tabIndex={-1} className="adm2-headline adm2-quest-name">{row.name}</h2>
        <p className="adm2-help">
          {known(fmt(row.startedAt), "date inconnue")} · {deviceName(row.device)} · {localeName(row.locale)} · {environmentName(row.environmentId)}
          {row.email ? ` · ${row.email}` : ""}
          {row.notion ? <> · <a className="adm2-link" href={row.notion.url} target="_blank" rel="noreferrer">ligne Notion</a></> : row.missingInNotion ? " · absent de Notion" : ""}
        </p>
      </div>
      <div className="adm2-stats">
        <Stat label="Note" value={note.text} detail={note.kind} />
        <Stat label="Durée" value={duration} detail={row.turnCount == null ? "répliques non enregistrées" : plural(row.turnCount, "réplique")} />
        <Stat label="Réponse moyenne" value={average === "—" ? null : average} detail={slowest === "non enregistré" ? undefined : `la plus lente : ${slowest}`} />
        <Stat label="Bugs" value={issuesLoading ? "…" : unreadable.length > 0 && problems === 0 ? "non lu" : String(problems)}
          detail={issuesLoading ? "lecture des traces" : unreadable.length > 0 ? "traces lues en partie" : slow > 0 ? plural(slow, "réplique lente", "répliques lentes") : "aucune réplique lente"} />
      </div>
      <div>
        <Segments<Part> label="Partie du questionnaire" value={part} onChange={setPart} options={[
          { value: "reponses", label: "Réponses" }, { value: "fiche", label: "Fiche de l’appel" },
          { value: "bugs", label: `Bugs de la session (${issuesLoading ? "…" : issues.length})` },
        ]} />
      </div>
      <div hidden={part !== "reponses"}>
        {data ? <AnswerText data={data} locale={session.locale} sessionId={session.id} confirm={confirm} /> : null}
        {legacy ? (
          <section className="adm2-card" aria-label="Ancien questionnaire">
            <Facts rows={old} />
            {legacy.open_feedback ? <div className="adm2-quest-answer"><h3>Retour libre</h3><p className="adm2-quest-said">{legacy.open_feedback}</p></div> : null}
            {legacy.suggestions ? <div className="adm2-quest-answer"><h3>Suggestions</h3><p className="adm2-quest-said">{legacy.suggestions}</p></div> : null}
          </section>
        ) : null}
      </div>
      <section className="adm2-card" aria-label="Fiche de l’appel" hidden={part !== "fiche"}><Facts rows={facts} /></section>
      <div className="adm2-card" hidden={part !== "bugs"}>
        <SessionBugs sessionId={session.id} issues={issues} loading={issuesLoading} unreadable={unreadable} diagnostic={diagnosticText(row, data, issues)} />
      </div>
    </section>
  );
}

function Facts({ rows }: { rows: ReadonlyArray<[string, string]> }) {
  return <dl className="adm2-quest-facts">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}
