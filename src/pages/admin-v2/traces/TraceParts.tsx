import { useMemo, type ReactNode } from "react";
import { sentSettings } from "@/components/admin/traces/traceFormat";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { materializeConversationTurnTrace } from "@/services/conversationTraceFormat";
import type { ConversationTurnTrace, ConversationTurnTraceV1 } from "@/types";
import { CopyBlock, LazyFold } from "./CopyBlock";
import { SOURCES, tagClass } from "./traceWords";

function Exact({ trace, children }: { trace: ConversationTurnTrace; children: (exact: ConversationTurnTraceV1) => ReactNode }) {
  const exact = useMemo(() => materializeConversationTurnTrace(trace), [trace]);
  return <>{children(exact)}</>;
}

const Part = ({ children }: { children: ReactNode }) => <div className="adm2-card adm2-trace-part">{children}</div>;

/** Everything the trace recorded, word for word, in the order of the turn. */
export function TraceParts({ trace }: { trace: ConversationTurnTrace }) {
  const source = SOURCES[trace.response.source] ?? { text: trace.response.source };
  return (
    <section className="adm2-trace-parts" aria-labelledby="trace-parts">
      <h2 id="trace-parts">Les 8 parties de la trace</h2>
      <LazyFold title="1. Prompt maître et prompt système final" note="6 blocs">
        {() => <Part><Exact trace={trace}>{({ prompt }) => <>
          <CopyBlock label="Provenance" value={prompt ? { baseSource: prompt.baseSource, characterPrompt: prompt.characterPrompt } : null} />
          <CopyBlock label="Budget du prompt" value={prompt?.budget || "Trace antérieure sans rapport de budget"} />
          <CopyBlock label="Prompt maître" value={prompt?.baseSystemPrompt} />
          <CopyBlock label="Sections du personnage" value={prompt?.characterPrompt.renderedSections} />
          <CopyBlock label="Règles techniques" value={prompt?.technicalRules} />
          <CopyBlock label="Prompt système final" value={prompt?.finalSystemPrompt} />
        </>}</Exact></Part>}
      </LazyFold>
      <LazyFold title="2. Mémoire de conversation réellement injectée" note="1 bloc">
        {() => <Part><CopyBlock label="Mémoire résolue" value={trace.memory} /></Part>}
      </LazyFold>
      <LazyFold title="3. Instructions et traitements du Game Master" note="3 blocs">
        {() => <Part>
          <CopyBlock label="Cause de la réponse actuelle" value={{ causalGuidance: trace.gm.causalGuidance, preTurnPlanner: trace.gm.preTurnPlanner, validator: trace.gm.validator }} />
          <CopyBlock label="Labels parallèles, sans effet sur la réponse" value={trace.gm.labelPass} />
          <CopyBlock label="Après le tour, influence le tour suivant" value={trace.gm.postTurn} />
        </Part>}
      </LazyFold>
      <LazyFold title="4. Souvenirs choisis et leurs notes" note="3 blocs">
        {() => <Part>
          <CopyBlock label="Question envoyée à la recherche" value={trace.rag.request} />
          <CopyBlock label={`Résultats (${trace.rag.matches.length})`} value={trace.rag.matches} />
          <CopyBlock label="Contexte formaté injecté" value={trace.rag.formattedContext} />
        </Part>}
      </LazyFold>
      <LazyFold title="5. Message final envoyé au modèle" note="3 blocs">
        {() => <Part><Exact trace={trace}>{({ maxCall }) => <>
          <CopyBlock label="Messages" value={maxCall.messages} />
          <CopyBlock label="Envoi OpenRouter exact" value={maxCall.diagnostic?.upstreamPayload} />
          <CopyBlock label="Envoi reçu par le proxy" value={maxCall.diagnostic?.clientPayload} />
        </>}</Exact></Part>}
      </LazyFold>
      <LazyFold title="6. Modèle, paramètres et tokens" note="4 blocs">
        {() => {
          const { diagnostic, requestedSettings } = trace.maxCall;
          return <Part>
            <CopyBlock label="Paramètres demandés par l’application" value={requestedSettings} />
            <CopyBlock label="Paramètres réellement transmis à OpenRouter" value={sentSettings(diagnostic?.upstreamPayload)} />
            <CopyBlock label="Modèle retourné et fournisseur" value={diagnostic ? { returnedModel: diagnostic.returnedModel, provider: diagnostic.provider, generationId: diagnostic.generationId } : null} />
            <CopyBlock label="Tokens exacts renvoyés par OpenRouter" value={diagnostic?.usage} />
          </Part>;
        }}
      </LazyFold>
      <LazyFold title="7. Réponse produite et réponse diffusée" note="2 blocs, source et erreur">
        {() => <Part>
          <div className="adm2-line">
            <span className="adm2-with-tip">Source de la réponse
              <HelpTip subject="Source de la réponse">Réponse du modèle : le cas normal. Réponse de secours : le modèle a échoué, une phrase prête a été dite. Garde d’identité : le personnage se présentait sous un autre nom, sa phrase a été remplacée.</HelpTip>
            </span>
            <span className={tagClass(source.tone)}>{source.text}</span>
            {trace.maxCall.error ? <span className="adm2-tag adm2-tag-bad">{trace.maxCall.error}</span> : <span className="adm2-help">aucune erreur du modèle</span>}
          </div>
          <CopyBlock label="Sortie brute du modèle" value={trace.response.rawLlmResponse} />
          <CopyBlock label="Réponse diffusée" value={trace.response.deliveredResponse} />
        </Part>}
      </LazyFold>
      <LazyFold title="8. Latences détaillées" note="1 bloc">
        {() => <Part><CopyBlock label="Latences" value={trace.timings} /></Part>}
      </LazyFold>
    </section>
  );
}
