import { useState } from "react";
import { characterLabel, downloadJson, score } from "@/components/admin/trials/memoryLab";
import type { MemoryLab } from "@/components/admin/trials/useMemoryLab";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { MAX_MAX_RAG_ITEMS, type RAGQueryDetailed } from "@/services/ragService";

interface Props { lab: MemoryLab; result: RAGQueryDetailed }
const count = (value: number, one: string, many: string) => `${value.toLocaleString("fr-CH")} ${value > 1 ? many : one}`;

/** One search from the question to the text the character would get. Everything comes from the answer, not from the fields above. */
export function MemoryResult({ lab, result }: Props) {
  return (
    <>
      <Path lab={lab} result={result} />
      {result.error ? null : <><Candidates lab={lab} result={result} /><SentText lab={lab} /></>}
    </>
  );
}

function Path({ lab, result }: Props) {
  const { characters, questionCorpus: corpus, rewriteLatencyMs, rewrittenQuery, selectedIds, formattedContext, knowledgeContext, comparisonResult } = lab;
  const { request, retrievalMatches, matches, rerankUsed, rerankError, error } = result;
  const character = characters.find(({ id }) => id === request.characterId);
  const steps = [
    { name: "A. Entrée", main: rewrittenQuery ? "Question réécrite" : request.recentContext ? "Question et contexte" : "Question seule", detail: rewriteLatencyMs === null ? "aucune réécriture" : rewrittenQuery ? `réécrite en ${rewriteLatencyMs.toLocaleString("fr-CH")} ms` : "la réécriture n’a rien donné" },
    { name: "B. Recherche", main: count(retrievalMatches.length, "souvenir proche", "souvenirs proches"), detail: `ressemblance d’au moins ${request.matchThreshold.toLocaleString("fr-CH")}` },
    { name: "C. Tri", main: rerankUsed ? `${retrievalMatches.length} examinés, ${matches.length} gardés` : "Non appliqué", detail: rerankUsed ? result.rerankModel ?? "" : "ordre de ressemblance" },
    { name: "D. Envoi", main: count(selectedIds.length, "souvenir coché", "souvenirs cochés"), detail: count(formattedContext.length, "caractère", "caractères") },
  ];
  const exportAll = () => downloadJson({
    exportedAt: new Date().toISOString(),
    questionCorpus: corpus ? {
      sourceRevision: corpus.sourceRevision, builtRevision: corpus.builtRevision, updatedAt: corpus.updatedAt,
      sourceQuestionCount: corpus.sourceQuestionCount, uniqueQuestionCount: corpus.uniqueQuestionCount, sessionCount: corpus.sessionCount,
    } : null,
    query: request.userMessage, recentContext: request.recentContext, character, result, comparison: comparisonResult, selectedIds, formattedContext, knowledgeContext,
  });
  return (
    <section className="adm2-card" aria-label="Étapes de la recherche">
      <div className="adm2-card-head">
        <h2>Étapes de la recherche</h2>
        <HelpTip subject="Étapes de la recherche">Elles montrent pourquoi un souvenir arrive, ou non, jusqu’au personnage.</HelpTip>
        <button type="button" className="adm2-button" onClick={exportAll}>Exporter l’essai (JSON)</button>
      </div>
      <p className="adm2-help">{character?.name ?? request.characterId} · « {request.userMessage} »</p>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">La recherche a échoué : {error}</p> : (
        <>
          {rerankError ? <p role="alert" className="adm2-notice">Le tri a échoué : {rerankError}. Les souvenirs restent dans l’ordre de ressemblance.</p> : null}
          <ol className="adm2-steps adm2-trial-path">
            {steps.map(({ name, main, detail }) => <li key={name} className="adm2-block"><small>{name}</small><b>{main}</b><small>{detail}</small></li>)}
          </ol>
        </>
      )}
      <p className="adm2-help">Attente vue ici : {result.latencyMs.toLocaleString("fr-CH")} ms ; sur le serveur : {result.serverLatencyMs === undefined ? "inconnue" : `${result.serverLatencyMs.toLocaleString("fr-CH")} ms`}.</p>
      <details className="adm2-changes">
        <summary>Textes et noms techniques de cette recherche</summary>
        <h3>Texte réellement cherché</h3>
        <pre className="adm2-pre" tabIndex={0} aria-label="Texte réellement cherché">{result.searchInput}</pre>
        <h3>Question utilisée par le tri</h3>
        <pre className="adm2-pre" tabIndex={0} aria-label="Question utilisée par le tri">{result.rerankQuery || "Tri non appliqué"}</pre>
        <ul>
          <li><span>Index</span><span className="adm2-mono">{result.embeddingProfile || result.embeddingProvider || "inconnu"}</span></li>
          <li><span>Modèle de recherche</span><span className="adm2-mono">{result.queryEmbeddingModel || "inconnu"}</span></li>
          <li><span>Variante</span><span className="adm2-mono" data-testid="rag-variant-key">{request.variantKey}</span></li>
        </ul>
      </details>
    </section>
  );
}

function Candidates({ lab, result }: Props) {
  const { characters, selectedIds, finalRankById, toggleSelection } = lab;
  const full = selectedIds.length >= MAX_MAX_RAG_ITEMS;
  return (
    <section className="adm2-card" aria-label="Souvenirs trouvés">
      <div className="adm2-card-head">
        <h2>Souvenirs trouvés</h2>
        <HelpTip subject="Souvenirs trouvés">La ressemblance mesure la proximité de sens avec la question. Le rang final vient du tri. Cochez jusqu’à {MAX_MAX_RAG_ITEMS} souvenirs pour voir le texte envoyé, plus bas.</HelpTip>
        <span className="adm2-tag adm2-push">{selectedIds.length} sur {MAX_MAX_RAG_ITEMS}</span>
      </div>
      {result.retrievalMatches.length === 0 ? <p className="adm2-empty">Aucun souvenir n’atteint la ressemblance minimale. Baissez-la, ou formulez la question autrement.</p> : null}
      {full ? <p className="adm2-help">Pour en cocher un autre, décochez-en un.</p> : null}
      <ul className="adm2-items">
        {result.retrievalMatches.map((candidate, index) => {
          const rank = finalRankById.get(candidate.id);
          const chosen = selectedIds.includes(candidate.id);
          const sorted = result.matches.find(({ id }) => id === candidate.id)?.rerank_score;
          return (
            <li key={candidate.id}>
              <div className="adm2-with-tip">
                <label className="adm2-check"><input type="checkbox" checked={chosen} disabled={!chosen && full} onChange={(event) => toggleSelection(candidate.id, event.target.checked)} />Souvenir {index + 1}</label>
                <span className={rank ? "adm2-tag adm2-tag-ok" : "adm2-tag"}>{rank ? `Rang final ${rank}` : "Écarté"}</span>
                <span className="adm2-help">Rang de ressemblance {candidate.retrieval_rank ?? index + 1} · ressemblance {score(candidate.retrieval_similarity ?? candidate.similarity)}{sorted === undefined ? "" : ` · note du tri ${score(sorted)}`}</span>
              </div>
              <p className="adm2-trial-memory">{candidate.content}</p>
              <details className="adm2-changes">
                <summary>Origine</summary>
                <ul>
                  <li><span>Personnage</span><span>{characterLabel(candidate, characters)}</span></li>
                  <li><span>Table</span><span className="adm2-mono">{candidate.source_table}</span></li>
                  <li><span>Source</span><span className="adm2-mono">{candidate.source_id}</span></li>
                  <li><span>Souvenir</span><span className="adm2-mono">{candidate.id}</span></li>
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SentText({ lab: { formattedContext, knowledgeContext } }: { lab: MemoryLab }) {
  // Said for the text it was about: another choice of memories makes it stale.
  const [copy, setCopy] = useState<{ text: string; done: boolean } | null>(null);
  const said = copy?.text === formattedContext ? copy : null;
  const copyText = async () => {
    const text = formattedContext;
    try {
      await navigator.clipboard.writeText(text);
      setCopy({ text, done: true });
    } catch {
      setCopy({ text, done: false });
    }
  };
  return (
    <section className="adm2-card" aria-label="Texte envoyé au personnage">
      <div className="adm2-card-head">
        <h2>Texte envoyé au personnage</h2>
        <HelpTip subject="Texte envoyé au personnage">Avec les souvenirs cochés, et les mêmes limites que dans le jeu pour Max.</HelpTip>
        <button type="button" className="adm2-button" disabled={!formattedContext} onClick={() => void copyText()}>Copier</button>
      </div>
      {said ? <p role="status" className={said.done ? "adm2-help" : "adm2-error"}>{said.done ? "Texte copié." : "La copie a été refusée par le navigateur : sélectionnez le texte à la main."}</p> : null}
      <pre className="adm2-pre" tabIndex={0} aria-label="Texte envoyé">{formattedContext || "Aucun souvenir coché."}</pre>
      <details className="adm2-changes">
        <summary>Connaissances tirées de ces souvenirs (JSON)</summary>
        <pre className="adm2-pre" tabIndex={0} aria-label="Connaissances en JSON">{JSON.stringify(knowledgeContext, null, 2)}</pre>
      </details>
    </section>
  );
}
