import { describe, expect, it } from "vitest";
import type { FlowLink, ThemeEvolution } from "@/services/videoDecisionLog";
import { flowColor, layoutFlow } from "./flowLayout";

const link = (source: string, target: string, count: number): FlowLink => ({ source, target, count, examples: [] });
const flow: ThemeEvolution = {
  columns: [
    { label: "Vidéo 1", nodes: [{ name: "famille", count: 30 }, { name: "peur", count: 10 }] },
    { label: "Vidéo 2", nodes: [{ name: "famille", count: 10 }] },
  ],
  steps: [[link("famille", "famille", 8), link("peur", "famille", 2)]],
};

describe("dessin des flux", () => {
  it("garde une seule échelle : une colonne qui compte moins de vidéos est moins haute", () => {
    const { columns: [first, second], bands, height } = layoutFlow(flow, true, 1200);
    expect(first.nodes[0].h / first.nodes[1].h).toBeCloseTo(3, 4);
    expect(second.nodes[0].h).toBeCloseTo(first.nodes[1].h, 4);
    expect(second.nodes[0].y).toBeGreaterThan(first.nodes[0].y);
    // A band is as thick as its figure, on both sides.
    for (const band of bands) expect(band.sourceH).toBeCloseTo(band.targetH, 4);
    for (const node of [...first.nodes, ...second.nodes]) expect(node.y + node.h).toBeLessThanOrEqual(height);
  });

  it("prend la largeur de la page, et déborde plutôt que de serrer les colonnes", () => {
    expect(layoutFlow(flow, true, 1200).width).toBe(1200);
    const long = { columns: Array.from({ length: 12 }, () => flow.columns[1]), steps: [] };
    expect(layoutFlow(long, true, 800).width).toBeGreaterThan(1800);
  });

  it("tient même avec beaucoup de noms, sans qu'ils se touchent", () => {
    const many = { columns: [{ label: "Thèmes", nodes: Array.from({ length: 80 }, (_, index) => ({ name: `t${index}`, count: 1 })) }], steps: [] };
    const { columns: [{ nodes }], height } = layoutFlow(many, true, 900);
    nodes.forEach((node, index) => { if (index) expect(node.y - nodes[index - 1].y).toBeGreaterThanOrEqual(14); });
    expect(nodes[79].y + nodes[79].h).toBeLessThanOrEqual(height);
  });

  it("donne une couleur par nom, et une couleur à part à ce qui n'est pas un thème", () => {
    const names = ["famille", "peur"];
    expect(flowColor("famille", names)).not.toBe(flowColor("peur", names));
    expect(flowColor("ciel (hors liste)", names)).toBe("var(--adm2-amber)");
    expect(flowColor("(sans thème)", names)).toBe("var(--adm2-edge)");
    expect(flowColor("aucune vidéo (espacement)", names)).toBe("var(--adm2-edge)");
    expect(flowColor("Le tunnel", names)).toBe("var(--adm2-t2)");
  });
});
