import { useState, type ReactNode } from "react";
import { useConversationalMeans } from "@/components/admin/questionnaires/useConversationalMeans";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { CONVERSATIONAL_DIMENSIONS, GLOBAL_OPINION_LABEL } from "@/services/conversationalQuestionnaire";
import type { ConversationalRow, DeviceFilter } from "@/services/conversationalQuestionnaireAggregate";
import { DIMENSION_LABELS } from "@/services/conversationalQuestionnaireFlow";
import { DEFAULT_LOCALE } from "@/services/locale/locales";
import { AnswersRadar } from "./AnswersRadar";
import { deviceName, localeName, meanText, plural, scoreText } from "./words";

const DEVICES: ReadonlyArray<{ value: DeviceFilter; label: string }> = [
  { value: "all", label: "Tous" }, { value: "smartphone", label: "Smartphone" }, { value: "tablet", label: "Tablette" }, { value: "desktop", label: "Ordinateur" },
];
const LONG = 420;

function Said({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG;
  return (
    <>
      <p className={`adm2-quest-said${long && !open ? " adm2-quest-cut" : ""}`}>« {text} »</p>
      {long ? <button type="button" className="adm2-button adm2-button-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Replier" : "Lire la suite"}</button> : null}
    </>
  );
}

function Quote({ who, device, language, tag, children }: { who: string; device?: string; language?: string; tag?: string; children: ReactNode }) {
  return (
    <li>
      <p className="adm2-item-name">
        <strong>{who}</strong>
        <span className="adm2-help">{device ? deviceName(device) : "appareil inconnu"}{language ? ` · ${language}` : ""}</span>
        {tag ? <span className="adm2-tag adm2-push">{tag}</span> : null}
      </p>
      {children}
    </li>
  );
}

/** Averages and words. `others`: listed answers of the old questionnaire, which count in none of these numbers. */
export function MeansView({ rows, others, hidden, unread = null }: { rows: ConversationalRow[]; others: number; hidden: number; unread?: string | null }) {
  const { device, setDevice, language, setLanguage, languages, aggregate, means } = useConversationalMeans(rows);
  const left = [
    others > 0 ? plural(others, "ancien questionnaire", "anciens questionnaires") : null,
    hidden > 0 ? plural(hidden, "réponse absente de Notion", "réponses absentes de Notion") : null,
  ].filter(Boolean);
  return (
    <div className="adm2-stack" data-testid="means-view">
      <div className="adm2-actions">
        <div className="adm2-actions"><span className="adm2-help">Appareil</span><Segments<DeviceFilter> label="Filtrer par appareil" options={DEVICES} value={device} onChange={setDevice} /></div>
        <div className="adm2-actions">
          <span className="adm2-help">Langue</span>
          <Segments label="Filtrer par langue" value={language} onChange={setLanguage}
            options={[{ value: "all", label: "Toutes langues" }, ...languages.map((value) => ({ value, label: localeName(value) }))]} />
        </div>
      </div>
      <p>Questionnaire conversationnel ({unread ? "…" : plural(aggregate.total, "réponse")}){left.length > 0 ? <span className="adm2-help"> · non compté : {left.join(", ")}</span> : null}</p>
      {aggregate.total === 0 ? <p className="adm2-card adm2-empty">{unread ?? "Aucune réponse conversationnelle pour ce filtre."}</p> : (
        <>
          <div className="adm2-quest-top">
            <section className="adm2-card" aria-label="Moyenne par dimension">
              <h2>Moyenne par dimension</h2>
              <AnswersRadar title="Moyenne par dimension" values={means} notRated="Aucune note" detail={(key) => `(moyenne de ${plural(aggregate.dimensions[key].rated, "note")})`} />
            </section>
            <SettingCard title="Moyennes par dimension" help="Seules les notes données comptent. « Non évalué » est compté à part, jamais comme un zéro.">
              <div className="adm2-table-scroll">
                <table className="adm2-table adm2-quest-table">
                  <thead><tr><th scope="col">Dimension</th><th scope="col" className="adm2-number">Moyenne</th><th scope="col" className="adm2-number">Notes</th><th scope="col" className="adm2-number">Non évalué</th></tr></thead>
                  <tbody>
                    {CONVERSATIONAL_DIMENSIONS.map((key) => (
                      <tr key={key}>
                        <th scope="row">{DIMENSION_LABELS[key]}</th>
                        <td className="adm2-number">{meanText(aggregate.dimensions[key].mean)}</td>
                        <td className="adm2-number">{aggregate.dimensions[key].rated}</td>
                        <td className="adm2-number">{aggregate.dimensions[key].notRated}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SettingCard>
          </div>
          <SettingCard title="Verbatims" help="Ce que les personnes ont dit ou écrit, thème par thème. Une étape passée sans réponse n’apparaît pas.">
            <p className="adm2-help">seulement les réponses écrites ou dites</p>
            {CONVERSATIONAL_DIMENSIONS.filter((key) => aggregate.verbatims[key].length > 0).map((key, index) => (
              <Fold key={key} title={DIMENSION_LABELS[key]} open={index === 0}
                note={`${plural(aggregate.verbatims[key].length, "réponse")} · ${aggregate.dimensions[key].mean === null ? "aucune note" : `moyenne ${meanText(aggregate.dimensions[key].mean)} sur ${plural(aggregate.dimensions[key].rated, "note")}`}`}>
                <ul className="adm2-quest-quotes">
                  {aggregate.verbatims[key].map((said) => (
                    <Quote key={said.sessionId} who={said.label} device={said.device} language={said.locale === DEFAULT_LOCALE || said.locale === "unknown" ? undefined : localeName(said.locale)} tag={scoreText(said.score)}>
                      {said.answer ? <Said text={said.answer} /> : null}
                      {said.followUp?.answer ? <div className="adm2-quest-more"><p className="adm2-help">{said.followUp.question}</p><Said text={said.followUp.answer} /></div> : null}
                      {said.comment ? <p className="adm2-help">Sur la note : {said.comment}</p> : null}
                    </Quote>
                  ))}
                </ul>
              </Fold>
            ))}
            {aggregate.opinions.length > 0 ? (
              <Fold title={GLOBAL_OPINION_LABEL} note={plural(aggregate.opinions.length, "réponse")}>
                <ul className="adm2-quest-quotes">{aggregate.opinions.map((said) => <Quote key={said.sessionId} who={said.label} device={said.device}><Said text={said.text} /></Quote>)}</ul>
              </Fold>
            ) : null}
          </SettingCard>
        </>
      )}
    </div>
  );
}
