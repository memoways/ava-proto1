import { useState } from "react";
import { Segments } from "@/components/adminV2/Segments";
import { AnswersView, type AnswersProps } from "./AnswersView";
import { QuestionsView } from "./QuestionsView";
import { ScoreView } from "./ScoreView";

const VIEWS = [
  { value: "reponses", label: "Réponses" },
  { value: "questions", label: "Questions" },
  { value: "note", label: "Note proposée" },
] as const;
type View = (typeof VIEWS)[number]["value"];

/** « Questionnaires » of the new admin. A view stays mounted once opened, so nothing typed is lost between them. */
export default function QuestionnairesPage(props: AnswersProps) {
  const [view, setView] = useState<View>("reponses");
  const [opened, setOpened] = useState<ReadonlySet<View>>(new Set(["reponses"]));
  const show = (next: View) => { setOpened((current) => new Set([...current, next])); setView(next); };
  return (
    <div className="adm2-stack adm2-quest" data-testid="questionnaires-page">
      <div><Segments label="Partie de la page" options={VIEWS} value={view} onChange={show} /></div>
      <div hidden={view !== "reponses"}><AnswersView {...props} /></div>
      {opened.has("questions") ? <div hidden={view !== "questions"}><QuestionsView /></div> : null}
      {opened.has("note") ? <div hidden={view !== "note"}><ScoreView /></div> : null}
    </div>
  );
}
