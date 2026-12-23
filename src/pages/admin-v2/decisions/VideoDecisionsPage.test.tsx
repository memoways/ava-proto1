import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DecisionTurn, VideoDecisionReport } from "@/services/videoDecisionLog";

const load = vi.hoisted(() => vi.fn());
vi.mock("@/services/videoDecisionLog", async (original) => ({
  ...await original<typeof import("@/services/videoDecisionLog")>(), loadVideoDecisions: load,
}));
vi.mock("@/components/CinematicFeedbackPanel", () => ({ default: () => <p>Panneau des retours</p> }));

import VideoDecisionsPage from "./VideoDecisionsPage";

const turn = (id: string, turnIndex: number, extra: Partial<DecisionTurn> = {}): DecisionTurn => ({
  key: id, sessionId: "a", turnIndex, turnId: id, character: "max", createdAt: `2026-11-20T10:0${turnIndex}:00.000Z`, mechanism: "overlay",
  outcome: "played", reason: null, reasonLabel: "jouée", videoId: "v1", videoTitle: "Le tunnel", quote: null, confidence: 0.95, candidates: [],
  candidateCount: 0, excluded: [], replyExcerpt: null, userExcerpt: null, linkDetail: null, themes: ["famille"], topics: [], emotions: [], stakes: [], degraded: false, ...extra,
});
const report: VideoDecisionReport = {
  sessions: [{ sessionId: "a", title: "Session A", startedAt: "2026-11-20T10:00:00.000Z", turns: [
    turn("t1", 1), turn("t2", 2, { themes: ["peur"], mechanism: "extract" }),
    turn("t3", 3, { outcome: "skipped", reason: "cinematic_cooldown", reasonLabel: "espacement trop court", videoId: null, videoTitle: null, confidence: null, themes: ["peur"] }),
  ] }],
  turns: [], playCounts: [], themeFlows: { toVideos: [], evolution: { columns: [], steps: [] } },
  criteria: { turns: 0, played: 0, skipped: 0, byReason: [], confidence: [], linkDetails: [] },
  zeroRows: false, truncated: false, error: null, catalogUnreadable: false, themesUnreadable: false,
  vocabulary: { themes: ["famille", "peur"], emotions: [], stakes: [], on_screen: [] },
  vocabularyZeroRows: false, vocabularyUnavailable: false, vocabularyError: null, labelDimensions: { emotion: true, stake: false },
};
const open = async (name: string) => {
  const tab = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
};

describe("Décisions vidéo, nouvel admin", () => {
  beforeEach(() => { load.mockResolvedValue(report); });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it("ouvre sur les sessions, avec les mêmes quatre vues", async () => {
    render(<VideoDecisionsPage />);
    expect(await screen.findByRole("button", { name: /Session A/ })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Par session", "Par thèmes", "Synthèse", "Retours cinématiques"]);
    await open("Retours cinématiques");
    expect(await screen.findByText("Panneau des retours")).toBeTruthy();
  });

  it("dessine l'évolution d'abord, une couleur par thème, et écrit les chiffres", async () => {
    render(<VideoDecisionsPage />);
    await screen.findByRole("button", { name: /Session A/ });
    await open("Par thèmes");
    expect(screen.getByRole("img", { name: /Évolution des thèmes/ })).toBeTruthy();
    const [band] = screen.getAllByTestId("flow-band");
    fireEvent.mouseEnter(band);
    expect(screen.getByTestId("flow-caption").textContent).toContain("famille → peur · 1 · 100 % de famille");
    expect(screen.getAllByRole("row").at(-1)?.textContent).toBe("Vidéo 2famillepeur1");
    // Only the lists read from the vocabulary can be followed.
    expect(within(screen.getByRole("group", { name: "Suivre" })).getAllByRole("button").map((button) => button.textContent)).toEqual(["Thèmes", "Émotion"]);
    fireEvent.click(screen.getByRole("button", { name: "Thèmes → vidéos" }));
    expect(screen.getByRole("heading", { name: "Où mènent les thèmes" })).toBeTruthy();
    expect(new Set(screen.getAllByTestId("flow-band").map((path) => path.getAttribute("fill"))).size).toBe(2);
  });

  it("filtre par mécanisme et résume le reste", async () => {
    render(<VideoDecisionsPage />);
    await screen.findByRole("button", { name: /Session A/ });
    await open("Synthèse");
    expect(screen.getByText("2 jouées · 1 écartée sur 3")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mécanisme"), { target: { value: "extract" } });
    expect(screen.getByText("1 jouée · 0 écartée sur 1")).toBeTruthy();
  });

  it("dit qu'une lecture n'a rendu aucune ligne", async () => {
    load.mockResolvedValue({ ...report, sessions: [], zeroRows: true });
    render(<VideoDecisionsPage />);
    expect(await screen.findByTestId("video-decisions-empty")).toBeTruthy();
    await open("Par thèmes");
    expect(screen.getByText(/Aucune vidéo jouée/)).toBeTruthy();
  });
});
