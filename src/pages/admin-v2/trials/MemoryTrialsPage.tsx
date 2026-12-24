import { Link } from "react-router-dom";
import { PRESETS, type RerankModel } from "@/components/admin/trials/memoryLab";
import { useMemoryLab, type MemoryLab } from "@/components/admin/trials/useMemoryLab";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { NumberInput, SelectInput } from "@/components/adminV2/SettingField";
import { SettingCard, SettingRow } from "@/components/adminV2/SettingRow";
import { useRead } from "@/components/adminV2/useRead";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { MAX_MAX_RAG_ITEMS } from "@/services/ragService";
import { loadGameplaySettingsFromDB, type GameplaySettings } from "@/services/settingsService";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { MemoryComparison } from "./MemoryComparison";
import { MemoryResult } from "./MemoryResult";

const RERANK_MODELS: ReadonlyArray<{ value: RerankModel; label: string }> = [
  { value: "rerank-3", label: "rerank-3 · récent, qualité" },
  { value: "rerank-3-lite", label: "rerank-3-lite · récent, plus rapide et moins cher" },
  { value: "rerank-2.5", label: "rerank-2.5 · qualité" },
  { value: "rerank-2.5-lite", label: "rerank-2.5-lite · plus rapide et moins cher" },
];

/** The values the game has now: the loader alone would fall back on this browser's copy. */
async function loadGameValues(): Promise<GameplaySettings> {
  await checkSettingsReadable();
  return loadGameplaySettingsFromDB();
}

/** « Essais voix & mémoire › Mémoire »: what the memory finds for one question, apart from the game. */
export default function MemoryTrialsPage() {
  const { value, error, reload } = useRead(loadGameValues);
  return (
    <div className="adm2-stack adm2-trials" data-testid="memory-trials-page">
      {value ? <MemoryTrials live={value} /> : error ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p>Les réglages du jeu ne se lisent pas : {error}</p>
          <button type="button" className="adm2-button" onClick={reload}>Réessayer</button>
        </div>
      ) : <p role="status" className="adm2-empty">Lecture des réglages du jeu…</p>}
    </div>
  );
}

function MemoryTrials({ live }: { live: GameplaySettings }) {
  const lab = useMemoryLab({ live });
  const { running, comparisonRunning, characterId, query, result, comparisonResult, failure } = lab;
  const busy = running || comparisonRunning;
  const missing = !characterId ? "Choisissez un personnage." : !query.trim() ? "Écrivez une question." : null;
  return (
    <>
      <div className="adm2-with-tip">
        <h2>Que retrouve la mémoire pour une question ?</h2>
        <HelpTip subject="Essai de la mémoire">La recherche interroge la vraie mémoire du personnage, avec les réglages de cette page. Rien n’est envoyé au jeu et aucun réglage n’est enregistré. Ancien nom : « Laboratoire RAG ».</HelpTip>
        <span className="adm2-tag adm2-tag-ok">Ne change rien au jeu</span>
      </div>
      <div className="adm2-cards">
        <Question lab={lab} />
        <FrequentQuestions lab={lab} />
      </div>
      <Settings lab={lab} />
      <div className="adm2-actions">
        <button type="button" className="adm2-button adm2-button-main" disabled={busy || missing !== null} onClick={() => void lab.runExperiment()}>{running ? "Recherche en cours…" : "Lancer la recherche"}</button>
        <button type="button" className="adm2-button" disabled={busy || missing !== null} onClick={() => void lab.runComparison()}>{comparisonRunning ? "Comparaison en cours…" : "Comparer 3 variantes"}</button>
        <span className="adm2-help">{missing ?? "Chaque recherche est un appel payant ; la comparaison en fait trois. Réécrire la question en ajoute un."}</span>
      </div>
      {failure ? <p role="alert" className="adm2-notice adm2-notice-bad">L’essai n’a pas abouti : {failure}</p> : null}
      {comparisonResult ? <MemoryComparison lab={lab} /> : null}
      {result ? <MemoryResult lab={lab} result={result} /> : running ? <p role="status" className="adm2-empty">Recherche dans la mémoire…</p> : comparisonResult ? null : (
        <p className="adm2-empty">Le résultat s’affichera ici : les étapes de la recherche, les souvenirs trouvés, puis le texte que recevrait le personnage.</p>
      )}
    </>
  );
}

function Question({ lab }: { lab: MemoryLab }) {
  const { characters, charactersError, characterId, query, recentContext } = lab;
  const preset = PRESETS.find((item) => item.query === query && item.context === recentContext);
  const write = (text: string) => { lab.setQuery(text); lab.setSelectedFrequentQuestionId(""); };
  return (
    <SettingCard title="La question">
      {charactersError ? <p role="alert" className="adm2-error">Les personnages ne se lisent pas : {charactersError}. Rechargez la page pour réessayer.</p> : null}
      <SettingRow label="Personnage" help="Seuls les souvenirs de ce personnage sont cherchés.">
        {(field) => <SelectInput {...field} value={characterId} options={[...(characterId ? [] : [{ value: "", label: charactersError ? "Indisponible" : "…" }]), ...characters.map(({ id, name }) => ({ value: id, label: name }))]} onChange={(value) => lab.setCharacterId(String(value))} />}
      </SettingRow>
      <SettingRow label="Exemple tout prêt" help="Remplace la question et le contexte par un cas connu : un fait précis, une question vague, un piège.">
        {(field) => (
          <SelectInput {...field} value={preset?.id ?? ""} options={[...(preset ? [] : [{ value: "", label: "Aucun" }]), ...PRESETS.map(({ id, label }) => ({ value: id, label }))]}
            onChange={(value) => { const next = PRESETS.find((item) => item.id === value); if (next) { write(next.query); lab.setRecentContext(next.context); } }} />
        )}
      </SettingRow>
      <SettingRow label="Question" help="Ce que dirait le joueur." stacked>
        {(field) => <textarea {...field} className="adm2-input" rows={3} value={query} onChange={(event) => write(event.target.value)} />}
      </SettingRow>
      <SettingRow label="Contexte récent (facultatif)" help="Les dernières phrases utiles de la conversation. Sans réécriture, elles sont ajoutées à la question pour chercher." stacked>
        {(field) => <textarea {...field} className="adm2-input" rows={3} value={recentContext} onChange={(event) => lab.setRecentContext(event.target.value)} />}
      </SettingRow>
    </SettingCard>
  );
}

function FrequentQuestions({ lab }: { lab: MemoryLab }) {
  const { questionCorpus: corpus, questionCorpusLoading: loading, questionCorpusError: error, selectedFrequentQuestion: chosen } = lab;
  const updated = corpus ? new Date(corpus.updatedAt) : null;
  return (
    <SettingCard title="Questions fréquentes des parties" help="Les questions vraiment posées, regroupées par sens. L’analyse est faite et gardée sur le serveur ; elle se met à jour quand de nouvelles parties arrivent.">
      {error ? <p role="alert" className="adm2-error">L’analyse des questions a échoué : {error}</p> : null}
      {!corpus && !error ? <p role="status" className="adm2-help">Lecture des questions…</p> : null}
      {corpus ? (
        <>
          <SettingRow label="Choisir une question" help="Elle remplace la question écrite, et vide le contexte récent.">
            {(field) => (
              <SelectInput {...field} value={lab.selectedFrequentQuestionId} options={[{ value: "", label: corpus.questions.length > 0 ? "Aucune" : "Aucune question retenue" }, ...corpus.questions.map(({ id, question, occurrences }) => ({ value: id, label: `${question} (${occurrences})` }))]}
                onChange={(value) => {
                  lab.setSelectedFrequentQuestionId(String(value));
                  const next = corpus.questions.find(({ id }) => id === value);
                  if (next) { lab.setQuery(next.question); lab.setRecentContext(""); }
                }} />
            )}
          </SettingRow>
          {chosen ? (
            <div className="adm2-trial-chosen">
              <p className="adm2-with-tip">
                {chosen.pinned ? <span className="adm2-tag adm2-tag-watch">Épinglée depuis Parties</span> : null}
                <span className="adm2-tag">Posée {chosen.occurrences.toLocaleString("fr-CH")} fois</span>
                {chosen.theme ? <span className="adm2-tag">Thème : {chosen.theme}</span> : null}
                {chosen.characterNames.map((name) => <span key={name} className="adm2-tag">{name}</span>)}
              </p>
              {chosen.variants.length > 1 ? <p className="adm2-help">Formulations regroupées : {chosen.variants.join(" · ")}</p> : null}
            </div>
          ) : null}
          <p className="adm2-help">
            {corpus.questions.length} questions retenues, tirées de {corpus.sourceQuestionCount.toLocaleString("fr-CH")} questions et {corpus.sessionCount.toLocaleString("fr-CH")} parties ; {corpus.excludedQuestionCount.toLocaleString("fr-CH")} fragments écartés.
            {updated && !Number.isNaN(updated.getTime()) ? ` Analyse du ${updated.toLocaleString("fr-CH", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.` : ""}
          </p>
          {corpus.processing ? <p role="status" className="adm2-help">Analyse en cours sur le serveur…</p> : corpus.stale ? <p className="adm2-help">De nouvelles parties attendent : la mise à jour est programmée.</p> : null}
        </>
      ) : null}
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={loading || corpus?.processing} onClick={() => void lab.loadQuestionCorpus(true, true)}>Refaire l’analyse</button>
        <span className="adm2-help">Refaire l’analyse relance un modèle payant sur le serveur.</span>
      </div>
    </SettingCard>
  );
}

function Settings({ lab }: { lab: MemoryLab }) {
  const { live, result, threshold, retrieveK, matchCount, rewrite, rerank, rerankTruncation, rerankModel } = lab;
  const inGame = (value: string | number | boolean) => `Dans le jeu : ${typeof value === "boolean" ? (value ? "oui" : "non") : value.toLocaleString("fr-CH")}`;
  const without = rerank ? undefined : "Seulement avec « Trier par pertinence ».";
  const number = (value: number, set: (next: number) => void) => ({ value, onChange: (next: number | null) => { if (next !== null) set(next); } });
  const reset = () => {
    lab.setThreshold(live.RAG_MATCH_THRESHOLD);
    lab.setRetrieveK(live.RAG_RETRIEVE_K);
    lab.setMatchCount(live.RAG_TOP_K);
    lab.setRewrite(live.RAG_QUERY_REWRITE_ENABLED);
    lab.setRerank(live.RAG_RERANK_ENABLED);
    lab.setRerankModel(live.RAG_RERANK_MODEL);
    lab.setRerankTruncation(live.RAG_RERANK_TRUNCATION);
  };
  return (
    <section className="adm2-card" aria-label="Réglages de l’essai">
      <div className="adm2-card-head">
        <h2>Réglages de l’essai</h2>
        <HelpTip subject="Réglages de l’essai">Ils ne servent qu’ici et sont oubliés en quittant la page. À l’ouverture, la ressemblance, la coupe et la réécriture ont les valeurs habituelles des essais, pas celles du jeu.</HelpTip>
        <button type="button" className="adm2-button" onClick={reset}>Reprendre les valeurs du jeu</button>
      </div>
      <div className="adm2-cards">
        <div>
          <SettingRow label="Ressemblance minimale" help={`De 0 à 1. En dessous, un souvenir est écarté avant le tri. ${inGame(live.RAG_MATCH_THRESHOLD)}.`}>
            {(field) => <NumberInput {...field} min={0} max={1} step={0.05} {...number(threshold, lab.setThreshold)} />}
          </SettingRow>
          <SettingRow label="Souvenirs examinés" help={`Combien de souvenirs proches passent au tri, de 1 à 100. ${inGame(live.RAG_RETRIEVE_K)}. Nom technique : retrieve_k.`} blocked={without}>
            {(field) => <NumberInput {...field} min={1} max={100} {...number(retrieveK, lab.setRetrieveK)} />}
          </SettingRow>
          <SettingRow label="Souvenirs gardés" help={`Combien restent à la fin, de 1 à 20. ${inGame(live.RAG_TOP_K)}. Le personnage en reçoit ${MAX_MAX_RAG_ITEMS} au plus. Nom technique : top_k.`}>
            {(field) => <NumberInput {...field} min={1} max={20} {...number(matchCount, lab.setMatchCount)} />}
          </SettingRow>
          <SettingRow label="Réécrire la question" help={`Un modèle transforme une question vague en question complète avant de chercher. ${inGame(live.RAG_QUERY_REWRITE_ENABLED)}.`}>
            {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={rewrite} onChange={(event) => lab.setRewrite(event.target.checked)} />}
          </SettingRow>
        </div>
        <div>
          <SettingRow label="Trier par pertinence" help={`Un second modèle reclasse les souvenirs trouvés. ${inGame(live.RAG_RERANK_ENABLED)}. Nom technique : reranking.`}>
            {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={rerank} onChange={(event) => lab.setRerank(event.target.checked)} />}
          </SettingRow>
          <SettingRow label="Modèle de tri" help={`${inGame(live.RAG_RERANK_MODEL)}.`} blocked={without}>
            {(field) => <SelectInput {...field} value={rerankModel} options={RERANK_MODELS} onChange={(value) => lab.setRerankModel(value as RerankModel)} />}
          </SettingRow>
          <SettingRow label="Couper les textes trop longs" help={`Le service de tri peut raccourcir un texte trop long au lieu de le refuser. ${inGame(live.RAG_RERANK_TRUNCATION)}.`} blocked={without}>
            {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={rerankTruncation} onChange={(event) => lab.setRerankTruncation(event.target.checked)} />}
          </SettingRow>
          <SettingRow label="Index utilisé" help="Le serveur choisit l’index en service. En changer demande de reconstruire toute la mémoire." group>
            {() => <span>{result?.embeddingProfile || "connu après une recherche"} · <Link className="adm2-link" to={adminV2TabPath("rag")}>Réglages de la mémoire</Link></span>}
          </SettingRow>
        </div>
      </div>
    </section>
  );
}
