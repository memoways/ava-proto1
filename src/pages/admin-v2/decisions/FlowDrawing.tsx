import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ThemeEvolution } from "@/services/videoDecisionLog";
import { bandEmphasized, bandPath, flowCaption, flowSources, formatFlowCount, nodeCaption, percent, type SankeyHover } from "@/services/videoDecisionSankey";
import { flowColor, layoutFlow } from "./flowLayout";

interface Props {
  flow: ThemeEvolution;
  evolution: boolean;
  /** « thèmes », « émotions » or « enjeux ». */
  word: string;
  /** Names in the order of their colours. */
  names: readonly string[];
}

/** Coloured flow: from one played video to the next, or from the themes to the videos. */
export function FlowDrawing({ flow, evolution, word, names }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [hover, setHover] = useState<SankeyHover | null>(null);
  const layout = useMemo(() => layoutFlow(flow, evolution, available), [flow, evolution, available]);
  const empty = flow.columns.length === 0;

  // Another drawing: what was under the pointer is gone.
  const [drawn, setDrawn] = useState(flow);
  if (drawn !== flow) {
    setDrawn(flow);
    setHover(null);
  }

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setAvailable(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [empty]);

  if (empty) {
    return <p className="adm2-empty">{evolution ? "Aucune vidéo jouée sur cette période, donc pas d'évolution." : `Pas assez de ${word} sur cette période pour tracer un flux.`}</p>;
  }

  return (
    <div className="adm2-flow" data-testid="flow-drawing">
      <div className="adm2-flow-scroll" ref={box}>
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label={evolution ? `Évolution des ${word} d'une vidéo jouée à la suivante` : `Flux des ${word} vers les vidéos`}
        >
          {layout.bands.map((band) => (
            <path
              key={band.key}
              d={bandPath(band)}
              data-testid="flow-band"
              fill={flowColor(band.source, names)}
              fillOpacity={!hover ? 0.5 : bandEmphasized(band, hover) ? 0.9 : 0.13}
              onMouseEnter={() => setHover({ kind: "band", band })}
              onMouseLeave={() => setHover(null)}
            />
          ))}
          {layout.columns.map((column, index) => {
            const total = column.nodes.reduce((sum, node) => sum + node.count, 0);
            const last = index > 0 && index === layout.columns.length - 1;
            return (
              <g key={column.label}>
                <text className="adm2-flow-column" x={column.x + 5} y={15} textAnchor="middle">{column.label}</text>
                {column.nodes.map((node) => (
                  <g key={node.name} onMouseEnter={() => setHover({ kind: "node", column: index, name: node.name })} onMouseLeave={() => setHover(null)}>
                    <rect x={node.x} y={node.y} width={10} height={node.h} rx={2} fill={flowColor(node.name, names)} />
                    <text x={last ? node.x + 17 : node.x - 8} y={node.y + node.h / 2} textAnchor={last ? "start" : "end"} dominantBaseline="central">
                      {nodeCaption(node.name, node.count, total, layout.room(index))}
                    </text>
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
      {available > 0 && layout.width > available + 4 && <p className="adm2-help">Le dessin est plus large que l’écran : faites-le défiler vers la droite.</p>}
      <p className="adm2-help adm2-flow-caption" data-testid="flow-caption">{flowCaption(flow, layout, evolution, hover)}</p>
      <details className="adm2-figures">
        <summary>Voir les chiffres</summary>
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Vers</th><th scope="col">Depuis</th><th scope="col">Suite</th><th scope="col" className="adm2-number">Nombre</th></tr></thead>
            <tbody>
              {layout.bands.map((band) => (
                <tr key={band.key}>
                  <td>{layout.columns[band.column + 1].label}</td><td>{band.source}</td><td>{band.target}</td>
                  <td className="adm2-number">{formatFlowCount(band.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {!evolution && (
        <section className="adm2-sources">
          <h3>Où mènent les {word}</h3>
          <div>
            {flowSources(layout).map((source) => (
              <details key={source.name}>
                <summary><b>{source.name}</b> · {formatFlowCount(source.count)} · {source.share} %</summary>
                {source.destinations.map((band) => (
                  <p key={band.key}>{band.target} · {formatFlowCount(band.count)} · {percent(band.count, source.count)} % de {source.name}</p>
                ))}
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
