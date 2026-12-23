import type { FlowColumn, FlowLink, ThemeEvolution } from "@/services/videoDecisionLog";

const TOP = 32;
const GAP = 8;
const NODE_W = 10;
const LEFT = 210;
const RIGHT_PAD = 240;

export interface SankeyNodeLayout {
  column: number;
  name: string;
  count: number;
  x: number;
  y: number;
  h: number;
}

export interface SankeyBandLayout {
  key: string;
  source: string;
  /** Always a node in the next column. A session that stops is not drawn. */
  target: string;
  count: number;
  column: number;
  x0: number;
  x1: number;
  sourceY: number;
  sourceH: number;
  targetY: number;
  targetH: number;
}

export interface SankeyLayout {
  width: number;
  height: number;
  columns: { label: string; x: number; nodes: SankeyNodeLayout[] }[];
  bands: SankeyBandLayout[];
}

export function videoFlowColumns(links: readonly FlowLink[], leftLabel: string, rightLabel: string): ThemeEvolution {
  const left = new Map<string, number>();
  const right = new Map<string, number>();
  for (const link of links) {
    left.set(link.source, (left.get(link.source) ?? 0) + link.count);
    right.set(link.target, (right.get(link.target) ?? 0) + link.count);
  }
  const nodes = (map: Map<string, number>) => [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));
  if (links.length === 0) return { columns: [], steps: [] };
  return {
    columns: [
      { label: leftLabel, nodes: nodes(left) },
      { label: rightLabel, nodes: nodes(right) },
    ],
    steps: [[...links]],
  };
}

function placeColumn(column: FlowColumn, index: number, x: number, inner: number): SankeyNodeLayout[] {
  const sum = column.nodes.reduce((total, node) => total + node.count, 0) || 1;
  const usable = inner - GAP * Math.max(0, column.nodes.length - 1);
  let y = TOP;
  return column.nodes.map((node) => {
    const h = (usable * node.count) / sum;
    const placed = { column: index, name: node.name, count: node.count, x, y, h };
    y += h + GAP;
    return placed;
  });
}

/** Every column takes the whole height. */
export function layoutSankey(flow: ThemeEvolution): SankeyLayout {
  if (flow.columns.length === 0) return { width: 0, height: 0, columns: [], bands: [] };
  const tallest = Math.max(...flow.columns.map((column) => column.nodes.length), 1);
  const inner = Math.max(560, tallest * 34);
  const columnGap = flow.columns.length <= 2 ? 460 : 280;
  const columns = flow.columns.map((column, index) => {
    const x = LEFT + index * columnGap;
    return { label: column.label, x, nodes: placeColumn(column, index, x, inner) };
  });
  const lastX = columns[columns.length - 1]?.x ?? LEFT;
  return {
    width: lastX + RIGHT_PAD,
    height: TOP + inner + 12,
    columns,
    bands: placeBands(columns, flow.steps),
  };
}

/**
 * Bands leave each source stacked in proportion to the counts that reach the next column.
 * A session that stops leaves that height empty: no filler block beside the bar.
 */
export function placeBands(columns: SankeyLayout["columns"], steps: ThemeEvolution["steps"]): SankeyBandLayout[] {
  const nodeAt = (column: number, name: string) => columns[column]?.nodes.find((node) => node.name === name);
  const bands: SankeyBandLayout[] = [];

  for (let index = 0; index < columns.length - 1; index += 1) {
    const links = steps[index] ?? [];
    const targetSlots = new Map<string, { y: number; h: number }>();
    for (const node of columns[index + 1].nodes) {
      const incoming = links
        .filter((link) => link.target === node.name)
        .sort((a, b) => (nodeAt(index, a.source)?.y ?? 0) - (nodeAt(index, b.source)?.y ?? 0) || a.source.localeCompare(b.source, "fr"));
      const sum = incoming.reduce((total, link) => total + link.count, 0) || 1;
      let y = node.y;
      for (const link of incoming) {
        const h = node.h * (link.count / sum);
        targetSlots.set(`${link.source}\0${link.target}`, { y, h });
        y += h;
      }
    }
    for (const node of columns[index].nodes) {
      const outgoing = links
        .filter((link) => link.source === node.name && nodeAt(index + 1, link.target))
        .sort((a, b) => (targetSlots.get(`${a.source}\0${a.target}`)?.y ?? 0) - (targetSlots.get(`${b.source}\0${b.target}`)?.y ?? 0));
      let y = node.y;
      for (const link of outgoing) {
        const sourceH = node.count > 0 ? node.h * (link.count / node.count) : 0;
        const slot = targetSlots.get(`${link.source}\0${link.target}`);
        const target = nodeAt(index + 1, link.target);
        bands.push({
          key: `${index}:${link.source}:${link.target}`,
          source: link.source,
          target: link.target,
          count: link.count,
          column: index,
          x0: node.x + NODE_W,
          x1: target?.x ?? columns[index + 1].x,
          sourceY: y,
          sourceH,
          targetY: slot?.y ?? y,
          targetH: slot?.h ?? sourceH,
        });
        y += sourceH;
      }
    }
  }
  return bands;
}

export function bandPath(band: Pick<SankeyBandLayout, "x0" | "x1" | "sourceY" | "sourceH" | "targetY" | "targetH">): string {
  const mid = (band.x0 + band.x1) / 2;
  const y0 = band.sourceY;
  const y1 = band.sourceY + band.sourceH;
  const z0 = band.targetY;
  const z1 = band.targetY + band.targetH;
  return `M ${band.x0} ${y0} C ${mid} ${y0}, ${mid} ${z0}, ${band.x1} ${z0} L ${band.x1} ${z1} C ${mid} ${z1}, ${mid} ${y1}, ${band.x0} ${y1} Z`;
}

export function percent(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

export type SankeyHover =
  | { kind: "band"; band: SankeyBandLayout }
  | { kind: "node"; column: number; name: string };

export function formatFlowCount(count: number): string {
  const rounded = Math.round(count * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 0.05) return String(Math.round(rounded));
  return rounded.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function nodeCaption(name: string, count: number, total: number, maxLength = 42): string {
  const suffix = ` · ${formatFlowCount(count)} · ${percent(count, total)} %`;
  const room = Math.max(10, maxLength - suffix.length);
  const short = name.length > room ? `${name.slice(0, room - 1)}…` : name;
  return `${short}${suffix}`;
}

/** The band under the pointer, or every band of the name under the pointer. */
export function bandEmphasized(band: SankeyBandLayout, hover: SankeyHover | null): boolean {
  if (!hover) return true;
  if (hover.kind === "band") return hover.band.key === band.key;
  return hover.column === band.column && hover.name === band.source
    || hover.column === band.column + 1 && hover.name === band.target;
}

const columnTotal = (layout: SankeyLayout, column: number) => layout.columns[column]?.nodes.reduce((sum, node) => sum + node.count, 0) ?? 0;

/** Where each name of the first column leads. */
export function flowSources(layout: SankeyLayout) {
  return (layout.columns[0]?.nodes ?? []).map((node) => ({
    ...node,
    share: percent(node.count, columnTotal(layout, 0)),
    destinations: layout.bands
      .filter((band) => band.column === 0 && band.source === node.name)
      .sort((a, b) => b.count - a.count || a.target.localeCompare(b.target, "fr")),
  }));
}

/** How to read the drawing, or the figures of what is under the pointer. */
export function flowCaption(flow: ThemeEvolution, layout: SankeyLayout, evolution: boolean, hover: SankeyHover | null): string {
  let caption = evolution
    ? "Chaque colonne est une vidéo jouée, dans l'ordre de la session. L'épaisseur suit le chiffre. Survolez un flux pour voir le nombre."
    : "L'épaisseur des flux suit le chiffre, sur toute la hauteur de la barre. Survolez un flux pour voir le nombre.";
  if (evolution && flow.columns.length === 1) {
    caption = "Une seule vidéo jouée dans ces sessions. L'évolution apparaît dès qu'une session en joue une deuxième. Survolez un thème pour le détail.";
  }
  if (hover?.kind === "band") {
    const band = hover.band;
    const from = layout.columns[band.column]?.nodes.find((node) => node.name === band.source)?.count ?? band.count;
    const to = layout.columns[band.column + 1]?.nodes.find((node) => node.name === band.target)?.count ?? band.count;
    const example = flow.steps[band.column]?.find((link) => link.source === band.source && link.target === band.target)?.examples[0];
    caption = `${band.source} → ${band.target} · ${formatFlowCount(band.count)} · ${percent(band.count, from)} % de ${band.source} · ${percent(band.count, to)} % de ${band.target}${example ? ` · ${example}` : ""}`;
  } else if (hover?.kind === "node") {
    const node = layout.columns[hover.column]?.nodes.find((entry) => entry.name === hover.name);
    const leaving = layout.bands
      .filter((band) => band.column === hover.column && band.source === hover.name)
      .sort((a, b) => b.count - a.count);
    const arriving = layout.bands
      .filter((band) => band.column === hover.column - 1 && band.target === hover.name)
      .sort((a, b) => b.count - a.count);
    const parts = (leaving.length ? leaving : arriving).map((band) => {
      const label = leaving.length ? band.target : band.source;
      return `${label} ${formatFlowCount(band.count)} (${percent(band.count, node?.count ?? band.count)} %)`;
    });
    caption = `${hover.name} · ${formatFlowCount(node?.count ?? 0)} · ${percent(node?.count ?? 0, columnTotal(layout, hover.column))} % · ${leaving.length ? "vers" : "depuis"} ${parts.join(" · ") || "—"}`;
  }
  return caption;
}
