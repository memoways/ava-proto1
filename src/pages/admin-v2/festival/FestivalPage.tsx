import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { amount, BLOCK_TEXT, COLUMNS, COST_FIELDS, dayLabel, LIMIT_FIELDS, usd, type NumberKey } from "@/components/admin/festival/festivalText";
import { useConcurrencyLimits } from "@/components/admin/festival/useConcurrencyLimits";
import { useFestivalBudget } from "@/components/admin/festival/useFestivalBudget";
import { Fold } from "@/components/adminV2/Levels";
import { SettingRow } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { alertLevel, type FestivalReport, type FestivalSettings } from "@/services/festivalBudget";
import { OccupancyCard, SeatLimitsCard, StationsCard, type Seats } from "./SeatsCards";

type Budget = ReturnType<typeof useFestivalBudget>;

/** « Festival & places » of the new admin: what happens now first, the settings under it. Same logic as the two current panels. */
export default function FestivalPage() {
  const seats = useConcurrencyLimits();
  const budget = useFestivalBudget();
  const { report, error } = budget;
  return (
    <div className="adm2-stack" data-testid="festival-page">
      {report ? <Live report={report} budget={budget} seats={seats} />
        : error ? <p role="alert" className="adm2-notice adm2-notice-bad">Vue Festival indisponible ({error}). Le SQL du lot est peut-être encore à appliquer.</p>
        : <p className="adm2-help">Chargement…</p>}
      {report && <VoiceEverywhere report={report} budget={budget} />}
      {seats.loading ? <p className="adm2-help">Chargement des places…</p> : (
        <div className="adm2-split">
          <StationsCard seats={seats} />
          <OccupancyCard seats={seats} />
        </div>
      )}
      {report && <Days report={report} />}
      {!seats.loading && <SeatLimitsCard seats={seats} />}
      {report && <BudgetSettings report={report} budget={budget} />}
    </div>
  );
}

function Live({ report, budget, seats }: { report: FestivalReport; budget: Budget; seats: Seats }) {
  const { settings, cost } = report;
  const { occupancy, occupancyError, live, liveVideo, liveVoice, stationLabel, refreshOccupancy } = seats;
  const budgetLevel = alertLevel(cost.totalUsd, settings.envelopeUsd);
  const videoLevel = alertLevel(report.videoMinutesToday, settings.videoMinutesPerDay);
  const counted = !occupancyError && occupancy?.limits.enabled ? occupancy.limits : null;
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
      {report.videoBlock && <p role="alert" className="adm2-notice adm2-notice-bad">{BLOCK_TEXT[report.videoBlock]}</p>}
      {budgetLevel > 0 && (
        <p role="alert" className={`adm2-notice${budgetLevel === 100 ? " adm2-notice-bad" : ""}`}>
          Budget : {budgetLevel} % de l’enveloppe atteints ({usd(cost.totalUsd)} sur {usd(settings.envelopeUsd ?? 0)}).
        </p>
      )}
      {videoLevel > 0 && videoLevel < 100 && <p role="alert" className="adm2-notice">Vidéo : {videoLevel} % du plafond du jour atteints.</p>}
      <div className="adm2-stats adm2-live">
        <Stat label="Places vidéo en direct" value={counted && String(liveVideo)} unit={counted ? `sur ${counted.videoMax}` : undefined}
          gauge={counted ? { value: liveVideo, max: counted.videoMax } : undefined} detail={counted ? onVideo || free(counted.videoMax, liveVideo) : notCounted} />
        <Stat label="Places voix en direct" value={counted && String(liveVoice)} unit={counted ? `sur ${counted.voiceMax}` : undefined}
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
      <SettingRow label="Passer tout le monde en voix" help="Ancien nom : « Voix partout (coupe-circuit) ». Plus aucune vidéo ne démarre tant qu’il est allumé." immediate>
        {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={report.settings.voiceEverywhere} disabled={budget.saving}
          onChange={(event) => void budget.switchVoiceEverywhere(event.target.checked)} />}
      </SettingRow>
      <p className="adm2-help">Voix partout (coupe-circuit). Appliqué tout de suite aux nouveaux appels, stations comprises. Les conversations en cours ne sont pas coupées.</p>
    </section>
  );
}

function Days({ report: { days, totals, cost } }: { report: FestivalReport }) {
  return (
    <Fold title="Bilan par jour et en cumul" note={`${days.length} ${days.length > 1 ? "jours" : "jour"} : tableau et détail du coût`}>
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

/** Names of the new admin (docs/inventaire_reglages_admin.json) and units. */
const BUDGET_LABELS: Record<NumberKey, { label: string; unit: string }> = {
  envelopeUsd: { label: "Budget total", unit: "$" },
  videoMinutesPerDay: { label: "Minutes de vidéo par jour", unit: "min" },
  fixedUsd: { label: "Abonnements comptés", unit: "$" },
  videoIncludedMinutes: { label: "Minutes de vidéo déjà payées", unit: "min" },
  videoUsdPerMinute: { label: "Prix d’une minute de vidéo en plus", unit: "$" },
  voiceIncludedCredits: { label: "Crédits de voix déjà payés", unit: "crédits" },
  voiceUsdPer1000Credits: { label: "Prix de 1 000 crédits de voix en plus", unit: "$" },
  transcriptionUsdPerMinute: { label: "Prix d’une minute d’écoute", unit: "$" },
};

function BudgetSettings({ report, budget }: { report: FestivalReport; budget: Budget }) {
  const { draft, setDraft, setNumber, dirty, saving, save, problem } = budget;
  const changed = (key: keyof FestivalSettings) => draft[key] !== report.settings[key];
  const count = (keys: Array<keyof FestivalSettings>) => keys.filter(changed).length;
  const number = ({ key, label: old, help }: (typeof LIMIT_FIELDS)[number]) => (
    <SettingRow key={key} label={BUDGET_LABELS[key].label} help={`${help} Ancien nom : « ${old} ».`} changed={changed(key)}>
      {(field) => (
        <>
          <input {...field} className="adm2-input" type="number" min={0} step="any" value={draft[key] ?? ""} onChange={(event) => setNumber(key, event.target.value)} />
          <span className="adm2-unit">{BUDGET_LABELS[key].unit}</span>
        </>
      )}
    </SettingRow>
  );
  const foot = <div className="adm2-actions adm2-actions-end"><SaveButton size="default" dirty={dirty} saving={saving} onClick={() => void save()} /></div>;
  return (
    <div>
      <Fold title="Période, budget et plafonds" count={5} changed={count(["startsOn", "endsOn", "envelopeUsd", "videoMinutesPerDay", "stopVideoAtBudget"])}>
        <section className="adm2-card" aria-label="Période, budget et plafonds">
          <p className="adm2-help">Propres à cet environnement. Une conversation en cours n’est jamais coupée : le plafond peut être un peu dépassé.</p>
          {([["startsOn", "Premier jour", "Les chiffres et le coût sont comptés à partir de ce jour."], ["endsOn", "Dernier jour", "Les chiffres et le coût sont comptés jusqu’à ce jour."]] as const).map(([key, label, help]) => (
            <SettingRow key={key} label={label} help={help} changed={changed(key)}>
              {(field) => <input {...field} className="adm2-input" type="date" value={draft[key] ?? ""}
                onChange={(event) => { const day = event.target.value || null; setDraft((current) => ({ ...current, [key]: day })); }} />}
            </SettingRow>
          ))}
          {LIMIT_FIELDS.map(number)}
          <SettingRow label="Couper la vidéo quand le budget est atteint" help="À 100 % de l’enveloppe, passer la vidéo en voix." changed={changed("stopVideoAtBudget")}>
            {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={draft.stopVideoAtBudget}
              onChange={(event) => { const stopVideoAtBudget = event.target.checked; setDraft((current) => ({ ...current, stopVideoAtBudget })); }} />}
          </SettingRow>
          {problem && <p role="alert" className="adm2-notice adm2-notice-bad">{problem}</p>}
          {foot}
        </section>
      </Fold>
      <Fold title="Tarifs du calcul" count={COST_FIELDS.length} changed={count(COST_FIELDS.map(({ key }) => key))}>
        <section className="adm2-card" aria-label="Tarifs du calcul">
          {COST_FIELDS.map(number)}
          {foot}
        </section>
      </Fold>
    </div>
  );
}
