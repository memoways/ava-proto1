import { PROMPT_WARNING_LABELS } from "@/services/promptSectionsDigest";
import type { ReactNode } from "react";
import { countMemoryItems, formatChars } from "@/components/admin/traces/traceFormat";
import type { usePipelineTraces } from "@/components/admin/traces/usePipelineTraces";
import { HelpTip } from "@/components/adminV2/HelpTip";
import type { ConversationTurnTrace } from "@/types";
import { many } from "../sessions/sessionWords";
import { decision, memoryDetail, omission, tagClass } from "./traceWords";

type Traces = ReturnType<typeof usePipelineTraces>;

const Facts = ({ rows }: { rows: Array<[string, ReactNode]> }) => (
  <dl className="adm2-quest-facts">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
);

function Decisions({ counts, none }: { counts: Record<string, number>; none: string }) {
  const entries = Object.entries(counts);
  if (!entries.length) return <p className="adm2-help">{none}</p>;
  return <div className="adm2-quest-tags">{entries.map(([status, count]) => { const { text, tone } = decision(status); return <span key={status} className={tagClass(tone)}>{text} : {count}</span>; })}</div>;
}

/** What the character received: sizes, what was cut, and the state of its memory. */
export function SentContent({ traces }: { traces: Traces }) {
  const { promptBudget: budget, unitStatusCounts, ragStatusCounts, memoryBefore, memoryDelta, memoryAfter } = traces;
  if (!budget) {
    return <section className="adm2-card" aria-labelledby="trace-sent"><h2 id="trace-sent">Contenu envoyé, en bref</h2><p className="adm2-help">Trace antérieure sans rapport de budget.</p></section>;
  }
  const sizeOf = (key: string) => formatChars(budget.sections.find((section) => section.key === key)?.chars);
  const empty = budget.sections.filter((section) => !section.chars && !section.originalChars);
  const filled = budget.sections.filter((section) => section.chars || section.originalChars);
  const longest = Math.max(1, ...filled.map((section) => section.originalChars));
  const saving = Math.max(0, budget.totalSystemChars - budget.limitChars);
  const after = memoryAfter && typeof memoryAfter === "object" ? memoryAfter as { lastTurn?: unknown } : null;
  const steps: Array<[string, string, string]> = [
    ["Avant", memoryBefore ? `tour ${memoryBefore.lastTurn}` : "aucune mémoire", memoryBefore ? `${many(countMemoryItems(memoryBefore), "élément")}` : ""],
    ["Ajout du Game Master", memoryDelta ? many(countMemoryItems(memoryDelta), "élément proposé", "éléments proposés") : "en attente ou absent", memoryDetail(memoryDelta)],
    ["Après", after ? `tour ${String(after.lastTurn ?? "—")}` : "en attente ou absent", after ? [many(countMemoryItems(after), "élément"), memoryDetail(after)].filter(Boolean).join(" : ") : ""],
  ];
  return (
    <section className="adm2-card adm2-stack" aria-labelledby="trace-sent">
      <div>
        <div className="adm2-card-head">
          <h2 id="trace-sent">Contenu envoyé, en bref</h2>
          <HelpTip subject="Contenu envoyé, en bref">Tailles en caractères. Le contenu exact est dans les huit parties et dans le fichier téléchargé.</HelpTip>
        </div>
        <Facts rows={[
          ["Variante", budget.variant],
          ["Système", formatChars(budget.totalSystemChars)],
          ["Historique", formatChars(budget.historyChars)],
          ["Mémoire", sizeOf("conversation_memory")],
          ["Souvenirs (RAG)", sizeOf("rag_context")],
          ["Message courant", formatChars(budget.currentUserChars)],
          ["Envoi total", formatChars(budget.totalMessageChars)],
        ]} />
        <div className="adm2-quest-tags adm2-trace-tags">
          <span className="adm2-with-tip">
            <span className={tagClass(budget.withinBudget ? "ok" : "bad")}>{budget.withinBudget ? "Contexte dans le budget" : "Budget dépassé"}</span>
            <HelpTip subject="Budget du contexte">Prompt système {formatChars(budget.totalSystemChars)} pour un plafond de {formatChars(budget.limitChars)} (partie fixe : {formatChars(budget.staticChars)} pour {formatChars(budget.staticLimitChars)}). Variante {budget.variant}.</HelpTip>
          </span>
          {!budget.withinBudget ? <span className="adm2-tag">Économie possible : {formatChars(saving)}</span> : null}
          {typeof budget.contextLimitChars === "number" ? <span className="adm2-tag">Plafond du contexte : {formatChars(budget.contextLimitChars)}</span> : null}
          {typeof budget.deduplicatedChars === "number" ? <span className="adm2-tag">Doublons retirés : {formatChars(budget.deduplicatedChars)}</span> : null}
          {typeof budget.memoryLastTurn === "number" ? <span className="adm2-tag">Mémoire au tour {budget.memoryLastTurn}</span> : null}
          {budget.oversizedCurrentUser ? <span className="adm2-tag adm2-tag-bad">Dépassement dû au message courant intact</span> : null}
        </div>
        {(budget.warnings ?? []).map((warning) => (
          <p key={warning.code} className="adm2-notice"><strong>{PROMPT_WARNING_LABELS[warning.code] ?? warning.code}</strong> {warning.message}</p>
        ))}
      </div>
      <div>
        <h3>Budget par section</h3>
        <ul className="adm2-bars adm2-trace-bars">
          {filled.map((section) => {
            const cut = section.chars !== section.originalChars;
            return (
              <li key={section.key}>
                <span>{section.title}{section.omissionReason ? <span className="adm2-help">{omission(section.omissionReason)}</span> : cut ? <span className="adm2-help">gardé en partie</span> : null}</span>
                <span className="adm2-track" aria-hidden>{section.chars ? <i style={{ width: `${(section.chars / longest) * 100}%`, background: cut ? "var(--adm2-amber)" : "var(--adm2-s1)" }} /> : null}</span>
                <span className="adm2-bars-value">{cut ? `${section.chars.toLocaleString("fr-CH")} / ${formatChars(section.originalChars)}` : formatChars(section.chars)}</span>
              </li>
            );
          })}
        </ul>
        {empty.length ? <p className="adm2-help">Vides pour ce tour : {empty.map((section) => section.title).join(", ")}.</p> : null}
      </div>
      <div className="adm2-trace-pair">
        <div>
          <div className="adm2-with-tip"><h3>Décisions de sélection</h3><HelpTip subject="Décisions de sélection">Chaque morceau de la fiche, de la mémoire et des souvenirs reçoit une décision : retenu, doublon, moins bien classé, budget ou vide.</HelpTip></div>
          <Decisions counts={unitStatusCounts} none="Trace antérieure sans décisions unitaires." />
        </div>
        <div>
          <h3>Candidats de la recherche</h3>
          <Decisions counts={ragStatusCounts} none="Aucune décision RAG détaillée." />
        </div>
      </div>
      <div>
        <h3>Cycle de mémoire du tour</h3>
        <ol className="adm2-trace-cycle">{steps.map(([name, value, detail]) => <li key={name}><span className="adm2-help">{name}</span><strong>{value}</strong>{detail ? <span className="adm2-help">{detail}</span> : null}</li>)}</ol>
      </div>
    </section>
  );
}

const score = (value: number | null | undefined) => (typeof value === "number" ? value.toLocaleString("fr-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");

/** Each memory found by the search, its scores and what became of it. */
export function Memories({ trace }: { trace: ConversationTurnTrace }) {
  const { matches, error } = trace.rag;
  const choices = new Map(trace.prompt?.budget?.ragSelection?.map((candidate) => [candidate.id, candidate]));
  return (
    <section className="adm2-card" aria-labelledby="trace-memories">
      <div className="adm2-card-head"><h2 id="trace-memories">Souvenirs retrouvés</h2><HelpTip subject="Souvenirs retrouvés">Ressemblance : proximité avec la question, de 0 à 1. Note du tri : second classement, quand il a eu lieu.</HelpTip></div>
      {!matches.length ? <p className="adm2-help">{error ? "La recherche a échoué." : "Aucun souvenir retrouvé."}</p> : (
        <ul className="adm2-trace-memories">
          {matches.map((match, index) => {
            const choice = choices.get(match.id);
            const { text, tone, why } = choice ? decision(choice.status) : { text: "", tone: undefined, why: undefined };
            return (
              <li key={`${match.id}-${index}`}>
                <details>
                  <summary><span>{match.content}</span></summary>
                  <p>{match.content}</p>
                </details>
                <span className="adm2-with-tip">
                  {choice ? <span className={tagClass(tone)}>{text}</span> : null}
                  <span className="adm2-help">{why ? `${why} · ` : ""}ressemblance {score(match.retrieval_similarity ?? match.similarity)} · tri {score(match.rerank_score)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function RequestCost({ trace }: { trace: ConversationTurnTrace }) {
  const { diagnostic, requestedSettings } = trace.maxCall;
  const usage = diagnostic?.usage;
  const count = (value: number | null | undefined) => (typeof value === "number" ? value.toLocaleString("fr-CH") : "—");
  return (
    <section className="adm2-card" aria-labelledby="trace-cost">
      <div className="adm2-card-head"><h2 id="trace-cost">Coût de la demande envoyée</h2><HelpTip subject="Coût de la demande envoyée">En tokens, comptés par OpenRouter pour ce tour. Les prix sont dans « Coûts ».</HelpTip></div>
      {usage ? <Facts rows={[
        ["Tokens entrée (prompt final)", count(usage.prompt_tokens)],
        ["Tokens sortie (réponse)", count(usage.completion_tokens)],
        ["Tokens totaux", count(usage.total_tokens)],
        ["Modèle facturé", <span key="model" className="adm2-mono">{diagnostic?.returnedModel || requestedSettings?.model || "—"}</span>],
      ]} /> : <p className="adm2-help">Aucun relevé de tokens pour ce tour (réponse de secours ou trace antérieure).</p>}
    </section>
  );
}
