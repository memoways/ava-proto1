import { useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Link } from "react-router-dom";
import { ARCHITECTURE_LAYERS, ARCHITECTURE_NODES, CALL_FLOWS, TURN_STEPS, type FlowId, type TurnStep } from "@/components/admin/help/callDiagram";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { tabPlace } from "./places";

/** Pages where each step is set or measured. */
const STEP_TABS: Readonly<Record<string, readonly string[]>> = {
  capture: ["stt", "locales", "gamemaster"],
  context: ["rag", "embeddings", "sync"],
  max: ["llm", "character-runtime", "gm-settings"],
  render: ["voice", "devices", "streaming-avatar", "festival"],
  persist: ["sessions", "pipeline", "latency"],
  director: ["gm-settings", "llm"],
  "guard-loop": ["video-triggers", "extracts", "video-decisions"],
};

/** The detail of what was just chosen, brought on screen when it is below it: on a phone above all. */
function useDetail() {
  const detail = useRef<HTMLDivElement>(null);
  return { detail, showDetail: () => detail.current?.scrollIntoView?.({ block: "nearest" }) };
}

function Points({ title, items, code = false }: { title: string; items: readonly string[]; code?: boolean }) {
  return <div><h3>{title}</h3><ul>{items.map((item) => <li key={item} className={code ? "adm2-mono" : undefined}>{item}</li>)}</ul></div>;
}

/** « Schéma d’un appel » of the new admin: same content as the current panel, the turn first. */
export default function CallDiagramPage() {
  return (
    <div data-testid="call-diagram-page">
      <p className="adm2-help">
        Architecture actuelle · août 2026 · PRD4 live · Livraison et backend : Lovable / Lovable Cloud{" "}
        <HelpTip subject="Comment l’expérience est construite">Une lecture interactive du système complet, puis du chemin exact parcouru par une prise de parole.</HelpTip>
      </p>
      <Tabs.Root defaultValue="turn">
        <Tabs.List className="adm2-views" aria-label="Vue">
          <Tabs.Trigger value="turn">Mécanique d’un tour</Tabs.Trigger>
          <Tabs.Trigger value="architecture">Architecture technique</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="turn"><Turn /></Tabs.Content>
        <Tabs.Content value="architecture"><Architecture /></Tabs.Content>
      </Tabs.Root>
    </div>
  );
}

function Turn() {
  const [chosen, setChosen] = useState(TURN_STEPS[0].id);
  const index = Math.max(0, TURN_STEPS.findIndex(({ id }) => id === chosen));
  const step = TURN_STEPS[index];
  const { detail, showDetail } = useDetail();
  const choose = (id: string) => { setChosen(id); showDetail(); };
  return (
    <div className="adm2-stack">
      <section className="adm2-card adm2-diagram" aria-label="Un échange, en sept étapes">
        <div className="adm2-card-head">
          <h2>Un échange, en sept étapes</h2>
          <span className="adm2-tag adm2-tag-watch">Chemin critique</span>
          <span className="adm2-tag adm2-tag-shared">Prépare le tour suivant</span>
        </div>
        <p className="adm2-help">Exemple fil rouge : « Pourquoi Ava ne vous faisait-elle plus confiance ? »</p>
        <Lane title="Réponse audible du tour N" subtitle="Ces étapes déterminent quand l’utilisateur voit puis entend la réponse." lane="critical" chosen={step.id} onChoose={choose} />
        <p className="adm2-help">↳ Après Max, le directeur part en parallèle de la restitution vocale.</p>
        <Lane title="Mémoire et préparation du tour N+1" subtitle="Ces travaux ne retardent pas la voix déjà lancée." lane="background" chosen={step.id} onChoose={choose} />
      </section>

      <div ref={detail} className="adm2-card adm2-diagram" role="region" aria-label="Étape choisie">
        <div className="adm2-line">
          <h2 aria-live="polite">{step.number}. {step.label}</h2>
          <div className="adm2-actions">
            <button type="button" className="adm2-button" disabled={index === 0} onClick={() => setChosen(TURN_STEPS[index - 1].id)}>Étape précédente</button>
            <span className="adm2-help">{index + 1} / {TURN_STEPS.length}</span>
            <button type="button" className="adm2-button" disabled={index === TURN_STEPS.length - 1} onClick={() => setChosen(TURN_STEPS[index + 1].id)}>Étape suivante</button>
          </div>
        </div>
        <p><span className={`adm2-tag adm2-tag-${step.lane === "critical" ? "watch" : "shared"}`}>{step.timing}</span></p>
        <p><strong>{step.promise}</strong></p>
        <div className="adm2-thirds">
          <Points title="Entrées" items={step.input} />
          <Points title="Traitement" items={step.process} />
          <Points title="Sorties" items={step.output} />
          <div><h3>Exemple concret</h3><p>{step.example}</p></div>
          <div><h3>En cas de problème</h3><p>{step.resilience}</p></div>
          <div>
            <h3>Réglages en cause</h3>
            <ul>{STEP_TABS[step.id].map((tab) => <li key={tab}><Link to={adminV2TabPath(tab)}>{tabPlace(tab)}</Link></li>)}</ul>
          </div>
        </div>
      </div>

      <section className="adm2-card adm2-diagram" aria-label="La règle de fluidité">
        <h2>La règle de fluidité</h2>
        <p>
          La voix attend la transcription, le RAG, Max et le premier audio. Elle n’attend ni le directeur post-tour, ni les résumés, ni les écritures de trace. Le résultat du directeur influence le tour suivant, jamais la réponse que l’utilisateur est déjà en train d’entendre.
        </p>
      </section>
    </div>
  );
}

function Lane({ title, subtitle, lane, chosen, onChoose }: { title: string; subtitle: string; lane: TurnStep["lane"]; chosen: string; onChoose: (id: string) => void }) {
  return (
    <div role="group" aria-label={title}>
      <h3>{title}</h3>
      <p className="adm2-help">{subtitle}</p>
      <div className="adm2-steps">
        {TURN_STEPS.filter((step) => step.lane === lane).map((step) => (
          <button key={step.id} type="button" className="adm2-block" aria-pressed={step.id === chosen} onClick={() => onChoose(step.id)}>
            <small>Étape {step.number}</small>
            <b>{step.shortLabel}</b>
            <small>{step.label}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function Architecture() {
  const [flowId, setFlowId] = useState<FlowId>("conversation");
  const [chosen, setChosen] = useState("prd4-ui");
  const flow = CALL_FLOWS.find(({ id }) => id === flowId) ?? CALL_FLOWS[0];
  const node = ARCHITECTURE_NODES.find(({ id }) => id === chosen) ?? ARCHITECTURE_NODES[0];
  const { detail, showDetail } = useDetail();
  return (
    <div className="adm2-stack">
      <section className="adm2-card adm2-diagram" aria-label="Suivre un flux">
        <div className="adm2-card-head">
          <h2>Suivre un flux</h2>
          <HelpTip subject="Suivre un flux">Les composants actifs s’illuminent ; chaque bloc reste sélectionnable. Les flèches indiquent le sens principal des échanges.</HelpTip>
        </div>
        <div className="adm2-with-tip">
          <Segments label="Flux d’architecture" value={flow.id} options={CALL_FLOWS.map(({ id, label }) => ({ value: id, label }))}
            onChange={(next) => { setFlowId(next); setChosen(CALL_FLOWS.find(({ id }) => id === next)!.defaultNode); }} />
          <span className="adm2-help">{flow.description}</span>
        </div>
        <div className="adm2-map">
          {ARCHITECTURE_LAYERS.map((layer, position) => (
            <div key={layer.id} role="group" aria-label={layer.title}>
              <h3>{layer.index} {layer.title}{position < ARCHITECTURE_LAYERS.length - 1 ? <span aria-hidden> →</span> : null}</h3>
              <p className="adm2-help">{layer.subtitle}</p>
              {ARCHITECTURE_NODES.filter((item) => item.layer === layer.id).map((item) => {
                const inFlow = item.flows.includes(flow.id);
                return (
                  <button key={item.id} type="button" className={inFlow ? "adm2-block adm2-block-on" : "adm2-block"} aria-pressed={item.id === node.id}
                    onClick={() => { setChosen(item.id); showDetail(); }}>
                    <b>{item.label}</b>
                    <small>{item.summary}</small>
                    {inFlow ? <span className="adm2-only-read">Inclus dans le flux actif</span> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="adm2-help">Bordure bleue : inclus dans le flux actif.</p>
      </section>

      <div ref={detail} className="adm2-card adm2-diagram" role="region" aria-label="Bloc choisi">
        <div className="adm2-card-head">
          <h2 aria-live="polite">{node.label}</h2>
          {node.flows.map((id) => <span key={id} className="adm2-tag">{CALL_FLOWS.find((item) => item.id === id)?.label}</span>)}
        </div>
        <p className="adm2-help">{node.eyebrow}</p>
        <p>{node.description}</p>
        <div className="adm2-thirds">
          <Points title="Responsabilités" items={node.responsibilities} />
          <Points title="Échanges" items={node.exchanges} />
          <Points title="Repères dans le code" items={node.implementation} code />
        </div>
      </div>
    </div>
  );
}
