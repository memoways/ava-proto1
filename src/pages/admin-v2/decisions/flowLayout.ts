import type { ThemeEvolution } from "@/services/videoDecisionLog";
import { placeBands, type SankeyLayout } from "@/services/videoDecisionSankey";

const TOP = 30;
const BOTTOM = 10;
/** Room for the names: before the first column, after the last one, between two columns. */
const SIZES = {
  evolution: { left: 160, right: 165, step: 150, gap: 14, tallest: 700 },
  videos: { left: 200, right: 430, step: 300, gap: 12, tallest: 740 },
};
const CHARACTER = 7;

export interface FlowLayout extends SankeyLayout {
  /** Characters that fit beside a column, by its place. */
  room: (column: number) => number;
}

/**
 * Layout of the new admin: one scale for the whole drawing, so a column with fewer videos is shorter,
 * and columns spread over the width of the page. `layoutSankey` (current admin) stretches each column instead.
 */
export function layoutFlow(flow: ThemeEvolution, evolution: boolean, available: number): FlowLayout {
  const count = flow.columns.length;
  if (count === 0) return { width: 0, height: 0, columns: [], bands: [], room: () => 0 };
  const { left, right, step: smallest, gap, tallest } = SIZES[evolution ? "evolution" : "videos"];
  const width = Math.max(available, left + right + smallest * (count - 1));
  const step = count > 1 ? (width - left - right) / (count - 1) : 0;
  const most = Math.max(...flow.columns.map((column) => column.nodes.length));
  const gaps = gap * (most - 1);
  const height = Math.max(170, Math.min(tallest, 70 + most * 52), TOP + BOTTOM + gaps + most * 6);
  const inner = height - TOP - BOTTOM;
  const sums = flow.columns.map((column) => column.nodes.reduce((sum, node) => sum + node.count, 0));
  const scale = (inner - gaps) / Math.max(...sums, 1);
  const columns = flow.columns.map((column, index) => {
    const x = left + index * step;
    let y = TOP + (inner - sums[index] * scale - gap * (column.nodes.length - 1)) / 2;
    return {
      label: column.label,
      x,
      nodes: column.nodes.map((node) => {
        const placed = { column: index, name: node.name, count: node.count, x, y, h: Math.max(2, node.count * scale) };
        y += node.count * scale + gap;
        return placed;
      }),
    };
  });
  const room = (column: number) => Math.floor((column === 0 ? left : column === count - 1 ? right : step) / CHARACTER) - 3;
  return { width, height, columns, bands: placeBands(columns, flow.steps), room };
}

const HUES = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `var(--adm2-s${n})`),
  "color-mix(in srgb, var(--adm2-s1) 50%, var(--adm2-s5))",
  "color-mix(in srgb, var(--adm2-s3) 45%, var(--adm2-t3))",
];

/** One colour per name. `names`: the most frequent first over the whole period, so a filter changes no colour. */
export function flowColor(name: string, names: readonly string[]): string {
  if (/\(hors liste\)$/.test(name)) return "var(--adm2-amber)";
  if (/^(\(sans |aucune vidéo)/.test(name)) return "var(--adm2-edge)";
  const rank = names.indexOf(name);
  if (rank < 0) return "var(--adm2-t2)";
  return HUES[rank] ?? "var(--adm2-t3)";
}
