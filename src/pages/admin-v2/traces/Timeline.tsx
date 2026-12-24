import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatMs } from "@/components/admin/traces/traceFormat";
import type { usePipelineTraces } from "@/components/admin/traces/usePipelineTraces";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { ConversationTurnTrace } from "@/types";
import { ENVIRONMENTS, dateTime } from "../sessions/sessionWords";
import { SOURCES, TRACE_STATES, notRunBecause, stepState, tagClass, type Tag } from "./traceWords";

const ANSWER = "var(--adm2-s1)";
const NEXT = "var(--adm2-s3)";
const TOTAL = "var(--adm2-edge)";
const ms = (value: number | null | undefined) => (typeof value === "number" ? `${Math.round(value).toLocaleString("fr-CH")} ms` : formatMs(value));

interface Row { label: string; duration?: number | null; color: string; state: Tag | null; detail?: ReactNode }
interface GmStep { status?: string; latencyMs?: number; error?: string | null }

/** What was said, what it relied on, and how long each step took. */
export function Timeline({ trace, localRecord }: { trace: ConversationTurnTrace; localRecord: ReturnType<typeof usePipelineTraces>["localRecord"] }) {
  const { identity, timings, gm, rag, maxCall, response } = trace;
  const name = displayNameForCharacter(identity.characterName);
  const source = SOURCES[response.source] ?? { text: response.source };
  const status = TRACE_STATES[identity.status] ?? { text: identity.status };
  const labels = gm.labelPass as GmStep;
  const post = gm.postTurn as GmStep;
  const sent = trace.prompt?.budget?.ragSelection?.filter((candidate) => candidate.status === "selected").length;
  const guidance = gm.causalGuidance?.guidance;
  const rows: Row[] = [
    { label: "Mémoire / résumé", duration: timings.summaryFetchMs, color: ANSWER, state: stepState("complete") },
    {
      label: "Souvenirs (RAG)", duration: timings.ragMs, color: ANSWER, state: stepState(rag.error ? "error" : "complete"),
      detail: rag.error ? null : rag.rerankError ? `Le tri des souvenirs a échoué : ${rag.rerankError}` : null,
    },
    {
      label: "Assemblage du prompt", duration: timings.promptBuildMs, color: ANSWER, state: stepState(trace.prompt ? "complete" : "error"),
      detail: trace.prompt ? null : "Aucun prompt assemblé pour ce tour.",
    },
    { label: `Réponse du personnage (LLM)`, duration: timings.maxClientMs, color: ANSWER, state: stepState(maxCall.error ? "error" : "complete"), detail: maxCall.error },
    {
      label: "Mise en file locale", duration: timings.traceWriteMs, color: TOTAL, state: stepState(localRecord?.status || "complete"),
      detail: localRecord?.lastError ?? "La trace elle-même, sans retarder la réponse.",
    },
    { label: "GM labels (parallèle)", duration: labels?.latencyMs, color: NEXT, state: stepState(labels?.status || "pending"), detail: labels?.error ?? notRunBecause(labels) },
    { label: "GM après le tour (pour la suite)", duration: post?.latencyMs, color: NEXT, state: stepState(post?.status || "pending"), detail: post?.error ?? notRunBecause(post) },
    { label: "Reste non mesuré", duration: timings.pipelineUninstrumentedMs, color: TOTAL, state: null },
    { label: "Total jusqu’à la réponse", duration: timings.coreTotalMs, color: TOTAL, state: null },
  ];
  const longest = Math.max(1, ...rows.map(({ duration }) => duration ?? 0));
  return (
    <section className="adm2-card adm2-stack" aria-labelledby="trace-turn">
      <div>
        <div className="adm2-card-head">
          <h2 id="trace-turn">Chronologie : tour {identity.turnIndex}</h2>
          <span className={tagClass(status.tone)}>{status.text}</span>
          <strong className="adm2-push">{ms(timings.coreTotalMs)}</strong>
        </div>
        <p className="adm2-help">
          {[dateTime(identity.createdAt), identity.environmentId ? ENVIRONMENTS[identity.environmentId] ?? identity.environmentId : "environnement non noté", `schéma v${trace.schemaVersion}`].join(" · ")} · <span className="adm2-mono">{identity.turnId}</span>
        </p>
      </div>
      <div className="adm2-trace-turn">
        <div className="adm2-trace-said">
          <ol className="adm2-lat-talk" aria-label="Échange">
          <li><span className="adm2-help">Le joueur dit</span><p>{trace.input.userMessage || "—"}</p></li>
          <li>
            <span className="adm2-help">Consigne reçue du Game Master</span>
            <p>{guidance || "Aucune consigne pour ce tour."}</p>
          </li>
          <li>
            <span className="adm2-help">Souvenirs retrouvés</span>
            <p>{rag.error ? "Aucun : la recherche a échoué." : `${rag.matches.length}${sent === undefined ? "" : `, dont ${sent} envoyé${sent > 1 ? "s" : ""} au personnage`}.`}</p>
          </li>
          <li className="adm2-lat-reply">
            <span className="adm2-with-tip"><strong>{name}</strong><span className={tagClass(source.tone)}>{source.text}</span></span>
            <p>{response.deliveredResponse || "Aucune réponse diffusée."}</p>
          </li>
        </ol>
        <p className="adm2-help">La voix n’est pas dans la trace. Ses temps sont dans <Link className="adm2-goto" to={`${adminV2TabPath("latency")}?session=${encodeURIComponent(identity.sessionId)}`}>Latence & blocage</Link>.</p>
        </div>
        <div>
          <div className="adm2-with-tip">
            <h3>Durée de chaque étape</h3>
            <HelpTip subject="Durée de chaque étape">Les barres comparent les durées entre elles. Elles ne montrent pas l’ordre exact : certaines étapes avancent en même temps. Planificateur avant le tour et validateur : {notRunBecause(gm.preTurnPlanner) ?? "voir la partie 3"}.</HelpTip>
          </div>
          <div className="adm2-trace-legend">
            <span><i style={{ background: ANSWER }} /> a produit la réponse</span>
            <span><i style={{ background: NEXT }} /> pour la suite</span>
            <span><i style={{ background: TOTAL }} /> reste, total et trace</span>
          </div>
          <ul className="adm2-bars adm2-trace-bars">
            {rows.map(({ label, duration, color, state, detail }) => (
              <li key={label}>
                <span>{label}{state && state.text !== "terminé" ? <> <span className={tagClass(state.tone)}>{state.text}</span></> : null}{detail ? <span className="adm2-help">{detail}</span> : null}</span>
                <span className="adm2-track" aria-hidden>{duration ? <i style={{ width: `${(duration / longest) * 100}%`, background: color }} /> : null}</span>
                <span className="adm2-bars-value">{ms(duration)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
