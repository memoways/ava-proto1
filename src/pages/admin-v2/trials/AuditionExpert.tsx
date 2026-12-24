import { Link } from "react-router-dom";
import type { AuditionBench } from "@/components/admin/trials/useAuditionBench";
import { Fold } from "@/components/adminV2/Levels";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { buildGradiumJsonConfig } from "@/services/tts/providers/gradium";
import { auditionIntent } from "@/services/tts/speechAudition";
import { PROVIDER_LABELS } from "@/services/tts/speechIntentWorkshop";
import { currentGradiumSnapshot } from "@/services/tts/speechWorkshop";
import { workshopEvidence } from "@/services/tts/speechWorkshopStore";
import { plain } from "./voiceTrialText";

const LINKS = [["character-editor", "Fiches"], ["gamemaster", "Appel"], ["llm", "Modèles"], ["voice", "Voix"]] as const;
const json = (value: unknown) => JSON.stringify(value, null, 2);

/** Where the two versions come from, and what was really sent. */
export function AuditionExpert({ bench }: { bench: AuditionBench }) {
  const { refs, level, provider, voice, a, b, saved, character, loadedReferences, runner, requestedTransport, bufferPreset, valid, line, aResult, bResult } = bench;
  const rows: Array<[string, string]> = [
    ["Fiche synchronisée", refs.copy],
    ["Version de la fiche dans Notion", refs.editorialVersion],
    ["Force des émotions", String(level)],
    ["Consignes du Game Master publiées", `${refs.orchestration} ; elles n’écrivent pas ces répliques`],
    ["Préparation des consignes", `${refs.compiler} · ${refs.compilerSource}`],
    ["Modèles", `${refs.llm} · ${refs.llmSource}`],
    ["Voix", `${PROVIDER_LABELS[provider]} · ${voice ?? "inconnue"} · ${refs.ttsSource}`],
    ["Version du rendu par état", a?.settings.version || "aucune"],
  ];
  return (
    <>
      <Fold title="Références et différences" note="fiche, consignes, modèles, voix">
        <section className="adm2-card" aria-label="Références">
          <div className="adm2-table-scroll"><table className="adm2-table"><tbody>{rows.map(([name, value]) => <tr key={name}><th scope="row">{name}</th><td>{plain(value)}</td></tr>)}</tbody></table></div>
          {loadedReferences ? <pre className="adm2-pre" tabIndex={0} aria-label="Références enregistrées et actuelles">{json({
            "références enregistrées": loadedReferences, "rendu actuel": { settings: saved, gradium: currentGradiumSnapshot(character) }, "version du brouillon chargé": a,
          })}</pre> : null}
          <p className="adm2-actions">{LINKS.map(([tab, label]) => <Link key={tab} className="adm2-link" to={adminV2TabPath(tab)}>{label}</Link>)}</p>
        </section>
      </Fold>
      <Fold title="Preuves et JSON" note="appels, réglages préparés">
        <section className="adm2-card" aria-label="Preuves">
          <p>{runner.current.providerCalls} {runner.current.providerCalls > 1 ? "appels" : "appel"} au service dans « Deux versions d’une réplique » depuis l’ouverture de la page, au coût inconnu ici.</p>
          <p className="adm2-help">Sons gardés en mémoire : 16 au plus, et 16 Mio. Des réglages préparés ne prouvent pas une écoute.</p>
          <pre className="adm2-pre" tabIndex={0} aria-label="Réglages préparés et écoutes">{json({
            versionActuelle: a, essai: b, transport: requestedTransport, bufferPreset,
            gradiumPrepared: valid && a && line ? buildGradiumJsonConfig(a.gradium, auditionIntent(a, line.text, line.state, level)) : null,
            evidence: [aResult, bResult].flatMap((result) => (result ? [workshopEvidence(result.evidence, result.variant)] : [])),
          })}</pre>
          <div className="adm2-actions"><button type="button" className="adm2-button" onClick={() => { bench.resetPair(); runner.current.clear(); bench.setResults([]); }}>Vider les sons de la séance</button></div>
        </section>
      </Fold>
    </>
  );
}
