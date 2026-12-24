import { downloadComparison, type AuditionBench } from "@/components/admin/trials/useAuditionBench";
import { settingFact } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { PROVIDER_LABELS } from "@/services/tts/speechIntentWorkshop";
import type { WorkshopComparison } from "@/services/tts/speechWorkshopStore";
import { DECISIONS, NOTES, plain, TRANSPORTS, when } from "./voiceTrialText";

const evidenceText = ({ variant, kind, transport }: WorkshopComparison["evidence"][number]) =>
  `${variant === "A" ? "version actuelle" : "essai"} ${kind === "provider_request" ? "écouté" : kind === "simulation" ? "simulé" : "sans preuve"}, ${TRANSPORTS[transport]}`;

/** The comparisons kept in this sandbox. */
export function SavedComparisons({ bench, dropping }: { bench: AuditionBench; dropping: (run: () => void) => Promise<void> }) {
  const { document, storeReady, storeError, ready, busy, saving, characters } = bench;
  const comparisons = document?.comparisons ?? [];
  return (
    <section className="adm2-card" aria-label="Comparaisons enregistrées">
      <div className="adm2-card-head">
        <h2>Comparaisons enregistrées</h2>
        <HelpTip subject="Comparaisons enregistrées">Le nom, les réglages et l’avis sont gardés dans ce bac à sable, pas le son : réécouter plus tard génère un son différent.</HelpTip>
        <button type="button" className="adm2-button" disabled={saving} onClick={() => void bench.reloadDocuments()}>Recharger</button>
      </div>
      {storeError ? <p role="alert" className="adm2-notice adm2-notice-bad">{plain(storeError)}</p> : null}
      {!storeReady ? <p role="status" className="adm2-help">{storeError ? "Les comparaisons enregistrées ne sont pas confirmées : rien ne peut être enregistré avant une nouvelle lecture." : "Lecture des comparaisons…"}</p> : null}
      {storeReady && comparisons.length === 0 ? <p className="adm2-empty">Aucune comparaison enregistrée dans ce bac à sable.</p> : null}
      {comparisons.map((saved) => (
        <details key={saved.id} className="adm2-changes">
          <summary>{saved.name} <span className={`adm2-tag${DECISIONS[saved.decision].tone}`}>{DECISIONS[saved.decision].label}</span></summary>
          <p className="adm2-help">{when(saved.updatedAt)} · {characters.find(({ key }) => key === saved.character)?.name ?? saved.character}, {saved.line.id}, état « {saved.line.state} » · {PROVIDER_LABELS[saved.provider]}, force {saved.level}, voix <span className="adm2-mono">{saved.voice}</span></p>
          <p>{saved.line.text}</p>
          <ul>
            <li><span>Question posée</span><span>{saved.hypothesis}</span></li>
            <li><span>Différence</span><span>{saved.diff}</span></li>
            {NOTES.map(({ field, id }) => <li key={field}><span>{settingFact(`essais-speech-workshop-comparaison-note-${id}`).label}</span><span>{saved.notes[field] || "non renseigné"}</span></li>)}
            <li><span>Écoutes</span><span>{saved.evidence.length > 0 ? saved.evidence.map(evidenceText).join(" ; ") : "brouillon jamais écouté"}</span></li>
          </ul>
          <div className="adm2-actions">
            <button type="button" className="adm2-button" disabled={!ready || busy || saving} onClick={() => void dropping(() => bench.restore(saved))}>Charger comme brouillon</button>
            <button type="button" className="adm2-button" onClick={() => downloadComparison(saved, "text")}>Exporter le texte</button>
            <button type="button" className="adm2-button" onClick={() => downloadComparison(saved, "json")}>Exporter le JSON</button>
          </div>
        </details>
      ))}
    </section>
  );
}
