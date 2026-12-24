import { useState } from "react";
import { amount, BLOCK_TEXT, COLUMNS, dayLabel, usd } from "@/components/admin/festival/festivalText";
import { useConcurrencyLimits } from "@/components/admin/festival/useConcurrencyLimits";
import { useFestivalBudget } from "@/components/admin/festival/useFestivalBudget";
import { Fold } from "@/components/adminV2/Levels";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { FactRow, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { alertLevel, FESTIVAL_BUDGET_KEY, type FestivalReport, type FestivalSettings } from "@/services/festivalBudget";
import { AmountBars } from "./AmountBars";
import { limitsSaver, readLimits } from "./festivalGuards";
import { OccupancyCard, SeatDelays, SeatLimitsCard, StationsCard, type Seats } from "./SeatsCards";

type Budget = ReturnType<typeof useFestivalBudget>;

/** « Festival & places » of the new admin: what happens now first, the settings under it. Same logic as the two current panels. */
export default function FestivalPage() {
  const { confirm, dialog } = useConfirm();
  const seatNames = useFieldNames();
  const budgetNames = useFieldNames();
  const [saveSeats] = useState(() => limitsSaver(seatNames, confirm));
  const [saveBudget] = useState(() => changedFieldsSaver<FestivalSettings>(FESTIVAL_BUDGET_KEY, budgetNames));
  const seats = useConcurrencyLimits({ load: readLimits, saveChanged: saveSeats });
  const budget = useFestivalBudget({ saveChanged: saveBudget, confirm });
  const seatForm = useSettingForm({ value: seats.value, saved: seats.saved, setValue: seats.setValue, names: seatNames });
  const budgetForm = useSettingForm({ value: budget.draft, saved: budget.saved, setValue: budget.setDraft, names: budgetNames });
  const { report, error } = budget;
  const seatsReady = !seats.loading && !seats.loadError;
  return (
    <div className="adm2-stack" data-testid="festival-page">
      {dialog}
      <ChangesInBar form={seatForm} disabled={!seatsReady} />
      <ChangesInBar form={budgetForm} disabled={!report} />
      {report ? <Live report={report} budget={budget} seats={seats} />
        : error ? (
          <div role="alert" className="adm2-notice adm2-notice-bad">
            <p>Vue Festival indisponible ({error}). Le SQL du lot est peut-être encore à appliquer.</p>
            <button type="button" className="adm2-button" onClick={() => void budget.refresh()}>Réessayer</button>
          </div>
        ) : <p className="adm2-help">Lecture des chiffres…</p>}
      {report && <VoiceEverywhere report={report} budget={budget} />}
      {seats.loading ? <p className="adm2-help">Lecture des places…</p> : seats.loadError ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p>Places et stations non lues ({seats.loadError}). Elles ne sont pas montrées, pour ne pas écraser ce qui est enregistré.</p>
          <button type="button" className="adm2-button" onClick={seats.reload}>Relire les places</button>
        </div>
      ) : (
        <div className="adm2-split">
          <StationsCard seats={seats} form={seatForm} />
          <OccupancyCard seats={seats} />
        </div>
      )}
      {report && <Days report={report} />}
      {seatsReady && <SeatLimitsCard form={seatForm} />}
      <div>
        {report && <BudgetSettings form={budgetForm} problem={budget.problem} />}
        {seatsReady && <SeatDelays form={seatForm} />}
        {report && <Prices form={budgetForm} />}
      </div>
    </div>
  );
}

function Live({ report, budget, seats }: { report: FestivalReport; budget: Budget; seats: Seats }) {
  const { settings, cost } = report;
  const { occupancy, occupancyError, live, liveVideo, liveVoice, stationLabel, refreshOccupancy } = seats;
  const budgetLevel = alertLevel(cost.totalUsd, settings.envelopeUsd);
  const videoLevel = alertLevel(report.videoMinutesToday, settings.videoMinutesPerDay);
  const counted = !occupancyError && occupancy?.limits.enabled ? occupancy.limits : null;
  const unread = !occupancy && !occupancyError;
  const notCounted = occupancyError ? "Occupation indisponible" : occupancy ? "Limites de places éteintes : ni places ni refus comptés" : "Lecture des places…";
  const onVideo = live.filter((seat) => seat.kind === "video").map((seat) => stationLabel(seat.stationId)).join(", ");
  const free = (max: number, used: number) => (used >= max ? "Complet" : `${max - used} ${max - used > 1 ? "libres" : "libre"}`);
  return (
    <>
      <div className="adm2-line">
        <p className="adm2-help">
          Environnement : <strong>{budget.environmentLabel}</strong> · du {dayLabel(report.from)} au {dayLabel(report.to)}
          {!settings.startsOn && " (7 derniers jours, aucune période réglée)"}. Chiffres relus toutes les 30 secondes.
        </p>
        <span className="adm2-actions">
          <button type="button" className="adm2-button" onClick={() => { void budget.refresh(); refreshOccupancy(); }}>Actualiser</button>
          <button type="button" className="adm2-button" onClick={budget.download}>Exporter (CSV)</button>
        </span>
      </div>
      {budget.error && <p role="alert" className="adm2-notice adm2-notice-bad">Actualisation impossible ({budget.error}). Les chiffres affichés peuvent dater.</p>}
      {budget.problem && !budget.dirty && <p role="alert" className="adm2-notice">Réglages du budget à compléter, plus bas dans « Période, budget et plafonds » : {budget.problem}</p>}
      {report.videoBlock && <p role="alert" className="adm2-notice adm2-notice-bad">{BLOCK_TEXT[report.videoBlock]}</p>}
      {budgetLevel > 0 && (
        <p role="alert" className={`adm2-notice${budgetLevel === 100 ? " adm2-notice-bad" : ""}`}>
          Budget : {budgetLevel} % de l’enveloppe atteints ({usd(cost.totalUsd)} sur {usd(settings.envelopeUsd ?? 0)}).
        </p>
      )}
      {videoLevel > 0 && videoLevel < 100 && <p role="alert" className="adm2-notice">Vidéo : {videoLevel} % du plafond du jour atteints.</p>}
      <div className="adm2-stats adm2-live">
        <Stat label="Places vidéo en direct" value={unread ? "…" : counted && String(liveVideo)} unit={counted ? `sur ${counted.videoMax}` : undefined}
          gauge={counted ? { value: liveVideo, max: counted.videoMax } : undefined} detail={counted ? onVideo || free(counted.videoMax, liveVideo) : notCounted} />
        <Stat label="Places voix en direct" value={unread ? "…" : counted && String(liveVoice)} unit={counted ? `sur ${counted.voiceMax}` : undefined}
          gauge={counted ? { value: liveVoice, max: counted.voiceMax } : undefined} detail={counted ? free(counted.voiceMax, liveVoice) : notCounted} />
        <Stat label="Minutes vidéo aujourd’hui" value={`${amount(report.videoMinutesToday, 1)} min`}
          unit={settings.videoMinutesPerDay === null ? undefined : `sur ${amount(settings.videoMinutesPerDay)} min`}
          gauge={settings.videoMinutesPerDay === null ? undefined : { value: report.videoMinutesToday, max: settings.videoMinutesPerDay }}
          detail={settings.videoMinutesPerDay === null ? "Aucun plafond par jour" : `Passage en voix à ${amount(settings.videoMinutesPerDay)} min`} />
        <Stat label="Coût estimé" value={usd(cost.totalUsd)} unit={settings.envelopeUsd ? `sur ${amount(settings.envelopeUsd)} $` : undefined}
          gauge={settings.envelopeUsd ? { value: cost.totalUsd, max: settings.envelopeUsd } : undefined}
          detail={settings.envelopeUsd ? "Alertes à 50, 80 et 100 %" : "Aucune enveloppe saisie"} />
      </div>
    </>
  );
}

function VoiceEverywhere({ report, budget }: { report: FestivalReport; budget: Budget }) {
  return (
    <section className="adm2-card adm2-card-danger" aria-label="Coupe-circuit">
      <FactRow id="festival-voix-partout" more="Plus aucune vidéo ne démarre tant qu’il est allumé.">
        {(field) => budget.switchUnread ? <button {...field} type="button" className="adm2-button" onClick={() => void budget.refresh()}>Relire</button> : <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={report.settings.voiceEverywhere} disabled={budget.saving}
          onChange={(event) => void budget.switchVoiceEverywhere(event.target.checked)} />}
      </FactRow>
      {budget.switchUnread && <p role="alert" className="adm2-notice adm2-notice-bad">État inconnu : le changement a été envoyé, mais il n’a pas pu être relu.</p>}
      <p className="adm2-help">Appliqué tout de suite, après une confirmation, aux nouveaux appels, stations comprises. Les conversations en cours ne sont pas coupées.</p>
    </section>
  );
}

const COSTS = [
  ["fixedUsd", "Abonnements"], ["videoUsd", "Vidéo en plus"], ["voiceUsd", "Voix en plus"], ["llmUsd", "Modèle"], ["transcriptionUsd", "Transcription"],
] as const;

function Days({ report: { days, totals, cost } }: { report: FestivalReport }) {
  return (
    <Fold title="Bilan par jour et en cumul" note={`${days.length} ${days.length > 1 ? "jours" : "jour"} : tableau, graphiques et détail du coût`}>
      <section className="adm2-card" aria-label="Bilan par jour et en cumul">
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Jour</th>{COLUMNS.map(({ label }) => <th key={label} scope="col" className="adm2-number">{label}</th>)}</tr></thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.day}><td>{dayLabel(day.day)}</td>{COLUMNS.map(({ label, read }) => <td key={label} className="adm2-number">{read(day)}</td>)}</tr>
              ))}
            </tbody>
            <tfoot><tr><td>Cumul</td>{COLUMNS.map(({ label, read }) => <td key={label} className="adm2-number">{read(totals)}</td>)}</tr></tfoot>
          </table>
        </div>
        <p>
          Coût estimé : abonnements {usd(cost.fixedUsd)} + vidéo en plus {usd(cost.videoUsd)} + voix en plus {usd(cost.voiceUsd)} +
          modèle {usd(cost.llmUsd)} + transcription {usd(cost.transcriptionUsd)} = <strong>{usd(cost.totalUsd)}</strong>
        </p>
        <div className="adm2-cards">
          <AmountBars title="Minutes de vidéo, jour par jour" empty="Aucune minute de vidéo sur la période."
            items={days.map((day) => ({ key: day.day, label: dayLabel(day.day), value: day.videoMinutes, text: `${amount(day.videoMinutes, 1)} min` }))} />
          <AmountBars title="Conversations, jour par jour" color="var(--adm2-s3)" empty="Aucune conversation sur la période."
            items={days.map((day) => ({ key: day.day, label: dayLabel(day.day), value: day.videoConversations + day.voiceConversations, text: `${amount(day.videoConversations)} vidéo, ${amount(day.voiceConversations)} voix` }))} />
          <AmountBars title="Coût estimé par poste" color="var(--adm2-s7)" empty="Aucun coût sur la période." items={COSTS.map(([key, label]) => ({ key, label, value: cost[key], text: usd(cost[key]) }))} />
        </div>
        <ul className="adm2-notes">
          <li>Estimation depuis les journaux d’Ava, pas une facture. Souvenirs (Voyage) et hébergement non comptés.</li>
          <li>Transcription : flux Deepgram mesurés seulement, depuis la mise en ligne de cette vue.</li>
          {totals.videoEstimated > 0 && <li>{amount(totals.videoEstimated)} conversations vidéo comptées à leur durée, faute de mesure du flux.</li>}
          {totals.otherVoiceCharacters > 0 && <li>{amount(totals.otherVoiceCharacters)} caractères dits par un autre service qu’ElevenLabs, hors coût.</li>}
          {totals.llmUnpriced > 0 && <li>{amount(totals.llmUnpriced)} appels au modèle sans coût connu, hors coût.</li>}
        </ul>
      </section>
    </Fold>
  );
}

const showDay = (value: unknown) => (typeof value === "string" && value ? dayLabel(value) : "aucun");
const orNone = (word: string, unit: string) => (value: unknown) => (typeof value === "number" ? `${amount(value, 2)} ${unit}` : word);

function Day({ form, id, path }: { form: SettingForm; id: "festival-premier-jour" | "festival-dernier-jour"; path: readonly string[] }) {
  return (
    <SettingField form={form} id={id} path={path} show={showDay}>
      {({ value, onChange, ...field }) => (
        <input {...field} className="adm2-input" type="date" value={typeof value === "string" ? value : ""} onChange={(event) => onChange(event.target.value || null)} />
      )}
    </SettingField>
  );
}

const LIMITS = [["startsOn"], ["endsOn"], ["envelopeUsd"], ["videoMinutesPerDay"], ["stopVideoAtBudget"]];

function BudgetSettings({ form, problem }: { form: SettingForm; problem: string | null }) {
  return (
    <Fold title="Période, budget et plafonds" count={LIMITS.length} changed={form.count(...LIMITS)} open={Boolean(problem)}>
      <section className="adm2-card" aria-label="Période, budget et plafonds">
        <p className="adm2-help">Propres à cet environnement. Une conversation en cours n’est jamais coupée : le plafond peut être un peu dépassé.</p>
        {problem && <p role="alert" className="adm2-notice adm2-notice-bad">{problem} Rien ne s’enregistre dans le budget avant.</p>}
        <Day form={form} id="festival-premier-jour" path={["startsOn"]} />
        <Day form={form} id="festival-dernier-jour" path={["endsOn"]} />
        <SettingField form={form} id="festival-enveloppe" path={["envelopeUsd"]} nullable show={orNone("aucun budget", "$")} />
        <SettingField form={form} id="festival-minutes-video-jour" path={["videoMinutesPerDay"]} nullable show={orNone("aucun plafond", "min")} />
        <SettingField form={form} id="festival-arret-video-budget" path={["stopVideoAtBudget"]} />
      </section>
    </Fold>
  );
}

const PRICES = [["fixedUsd"], ["videoIncludedMinutes"], ["videoUsdPerMinute"], ["voiceIncludedCredits"], ["voiceUsdPer1000Credits"], ["transcriptionUsdPerMinute"]];

function Prices({ form }: { form: SettingForm }) {
  return (
    <Fold title="Tarifs du calcul" count={PRICES.length} changed={form.count(...PRICES)}>
      <section className="adm2-card" aria-label="Tarifs du calcul">
        <SettingField form={form} id="festival-abonnements" path={["fixedUsd"]} more="Forfaits vidéo et voix du mois du festival." />
        <SettingField form={form} id="festival-minutes-incluses" path={["videoIncludedMinutes"]} more="Tavus Builder 175, Anam Growth 2 000." />
        <SettingField form={form} id="festival-prix-minute-video" path={["videoUsdPerMinute"]} more="Tavus Builder 0,35, Anam Growth 0,12." />
        <SettingField form={form} id="festival-credits-inclus" path={["voiceIncludedCredits"]} more="ElevenLabs Creator 121 000, Pro 600 000." />
        <SettingField form={form} id="festival-prix-credits" path={["voiceUsdPer1000Credits"]} more="Estimation 0,18 : prix non publié." />
        <SettingField form={form} id="festival-prix-transcription" path={["transcriptionUsdPerMinute"]} more="Deepgram multilingue avec noms propres : 0,0105 (promotion : 0,0071)." />
      </section>
    </Fold>
  );
}
