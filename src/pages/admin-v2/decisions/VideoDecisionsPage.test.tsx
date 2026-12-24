import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DecisionTurn, VideoDecisionReport } from "@/services/videoDecisionLog";

const load = vi.hoisted(() => vi.fn());
vi.mock("@/services/videoDecisionLog", async (original) => ({
  ...await original<typeof import("@/services/videoDecisionLog")>(), loadVideoDecisions: load,
}));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/services/cinematicPlansService", () => ({ loadCinematicPlans: async () => [], sendToProduction: send }));

import { renderAdmin, saveBar, saveFromBar } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { buildBoardDecision } from "@/services/cinematicFeedbackActions";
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
  beforeEach(() => { resetFakeAdminClient(); load.mockResolvedValue(report); });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it("ouvre sur les sessions, avec les mêmes quatre vues", async () => {
    renderAdmin(<VideoDecisionsPage />);
    expect(await screen.findByRole("button", { name: /Session A/ })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Par session", "Par thèmes", "Synthèse", "Retours cinématiques"]);
    await open("Retours cinématiques");
    expect(await screen.findByRole("heading", { name: "Retours cinématiques" })).toBeTruthy();
  });

  it("dessine l'évolution d'abord, une couleur par thème, et écrit les chiffres", async () => {
    renderAdmin(<VideoDecisionsPage />);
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
    renderAdmin(<VideoDecisionsPage />);
    await screen.findByRole("button", { name: /Session A/ });
    await open("Synthèse");
    expect(screen.getByText("2 jouées · 1 écartée sur 3")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mécanisme"), { target: { value: "extract" } });
    expect(screen.getByText("1 jouée · 0 écartée sur 1")).toBeTruthy();
  });

  it("dit qu'une lecture n'a rendu aucune ligne", async () => {
    load.mockResolvedValue({ ...report, sessions: [], zeroRows: true });
    renderAdmin(<VideoDecisionsPage />);
    expect(await screen.findByTestId("video-decisions-empty")).toBeTruthy();
    await open("Par thèmes");
    expect(screen.getByText(/Aucune vidéo jouée/)).toBeTruthy();
  });

  const typeOnTurn = async (text: string) => {
    fireEvent.click(await screen.findByRole("button", { name: /Session A/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Tour 1/ }));
    fireEvent.change(await screen.findByLabelText("Commentaire après coup"), { target: { value: text } });
  };

  it("ouvre la session de l'adresse, seule, puis toutes sur demande", async () => {
    const other = { ...report.sessions[0], sessionId: "b", title: "Session B", turns: [turn("t9", 9, { sessionId: "b" })] };
    load.mockResolvedValue({ ...report, sessions: [other, ...report.sessions] });
    const { router } = renderAdmin(<VideoDecisionsPage />, "/admin/video/decisions-video?session=a");
    expect(await screen.findByRole("button", { name: /Tour 1/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Session B/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voir toutes les sessions" }));
    expect(await screen.findByRole("button", { name: /Session B/ })).toBeTruthy();
    expect(router.state.location.search).toBe("");
  });

  it("lit à part une session de l'adresse plus ancienne, et dit quand elle n'a rien au journal", async () => {
    const old = { ...report.sessions[0], sessionId: "vieille", title: "Session ancienne" };
    load.mockImplementation(async ({ sessionId }: { sessionId?: string }) => (sessionId === "vieille" ? { ...report, sessions: [old] } : sessionId ? { ...report, sessions: [], zeroRows: true } : report));
    renderAdmin(<VideoDecisionsPage />, "/admin/x?session=vieille");
    expect(await screen.findByRole("button", { name: /Session ancienne/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tour 1/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Session A/ })).toBeTruthy();
    cleanup();
    renderAdmin(<VideoDecisionsPage />, "/admin/x?session=inconnue");
    expect((await screen.findByText(/n’a aucune décision vidéo au journal/)).textContent).toContain("Voir ses traces");
  });

  it("ne résume rien tant que le journal n'est pas lu, et propose de relire", async () => {
    load.mockResolvedValue({ ...report, sessions: [], error: "accès refusé" });
    renderAdmin(<VideoDecisionsPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("accès refusé");
    await open("Synthèse");
    expect(screen.queryByText(/Aucune décision à résumer/)).toBeNull();
    load.mockResolvedValue(report);
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("2 jouées · 1 écartée sur 3")).toBeTruthy();
    // Another period that cannot be read: the figures of the previous one are not shown under its name.
    load.mockRejectedValue(new Error("coupure"));
    fireEvent.click(screen.getByRole("button", { name: "7 jours" }));
    expect((await screen.findByRole("alert")).textContent).toContain("coupure");
    expect(screen.queryByText("2 jouées · 1 écartée sur 3")).toBeNull();
  });

  it("garde un commentaire tapé quand le tour, la vue ou la période change, et l'enregistre depuis la barre", async () => {
    renderAdmin(<VideoDecisionsPage />);
    await typeOnTurn("Un peu tard");
    await open("Synthèse");
    fireEvent.click(screen.getByRole("button", { name: "7 jours" }));
    await screen.findByText("2 jouées · 1 écartée sur 3");
    await open("Par session");
    fireEvent.click(await screen.findByRole("button", { name: /Session A/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Tour 1/ }));
    expect((await screen.findByLabelText("Commentaire après coup") as HTMLTextAreaElement).value).toBe("Un peu tard");
    await saveFromBar();
    expect(fakeOtherWrites()).toMatchObject([{ table: "cinematic_feedback", op: "insert", value: { kind: "comment", source: "admin", comment_text: "Un peu tard", session_id: "a", video_id: "v1" } }]);
    expect((screen.getByLabelText("Commentaire après coup") as HTMLTextAreaElement).value).toBe("");
  });

  it("garde le commentaire quand l'enregistrement échoue", async () => {
    renderAdmin(<VideoDecisionsPage />);
    await typeOnTurn("À garder");
    failFake("cinematic_feedback", "refusé");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(within(screen.getByTestId("unsaved-bar")).getByRole("button", { name: "Enregistrer" })).toHaveProperty("disabled", false));
    expect((screen.getByLabelText("Commentaire après coup") as HTMLTextAreaElement).value).toBe("À garder");
  });

  it("garde une fiche en cours d'une vue à l'autre et demande avant de l'écarter", async () => {
    setFakeTable("cinematic_feedback", [{ id: "f1", session_id: "a", turn_index: 1, turn_id: "t1", video_id: "v1", source: "live", kind: "comment", score: null, comment_text: "Commentaire de test", structured: null, created_at: new Date().toISOString() }]);
    renderAdmin(<VideoDecisionsPage />);
    await open("Retours cinématiques");
    fireEvent.click(await screen.findByRole("button", { name: "Remplir la fiche à la main" }));
    // Opened and untouched: nothing to lose.
    expect(screen.queryByTestId("unsaved-bar")).toBeNull();
    fireEvent.change(screen.getByLabelText("Ce qui marche"), { target: { value: "la lumière" } });
    expect((await saveBar()).textContent).toContain("Fiche de retour");
    await open("Par session");
    await open("Retours cinématiques");
    expect((screen.getByLabelText("Ce qui marche") as HTMLInputElement).value).toBe("la lumière");
    fireEvent.click(screen.getByRole("button", { name: "Écarter" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler" }));
    expect((screen.getByLabelText("Ce qui marche") as HTMLInputElement).value).toBe("la lumière");
    fireEvent.click(screen.getByRole("button", { name: "Écarter" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Écarter" }));
    await waitFor(() => expect(screen.queryByLabelText("Ce qui marche")).toBeNull());
  });

  it("demande avant d'envoyer à la production", async () => {
    send.mockResolvedValue({ status: "created", plan: { id: "p", title: "Plan de test", feedback: "", url: "", state: "" } });
    setFakeTable("cinematic_feedback", [
      { id: "f1", session_id: "a", turn_index: 1, turn_id: "t1", video_id: null, source: "live", kind: "missed", score: null, comment_text: "Scène de test", structured: null, created_at: "2026-12-01T10:00:00Z" },
      { id: "f2", session_id: "a", turn_index: 1, turn_id: "t1", video_id: null, source: "admin", kind: "comment", score: null, comment_text: null, created_at: "2026-12-01T10:01:00Z", structured: buildBoardDecision({ anchorId: "f1", sessionId: "a", turnIndex: 1, turnId: "t1", videoId: null, missed: true }, { action: "create", handled: false }).structured },
    ]);
    renderAdmin(<VideoDecisionsPage />);
    await open("Retours cinématiques");
    await screen.findByTestId("feedback-card");
    fireEvent.click(await screen.findByRole("button", { name: "Envoyer à la production" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler" }));
    expect((await screen.findByText(/Non envoyé/)).textContent).toContain("envoi annulé");
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Envoyer à la production" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Envoyer" }));
    expect((await screen.findByText(/Plan créé/)).textContent).toContain("Plan de test");
  });

  const older = { ...report.sessions[0], sessionId: "vieille", title: "Session ancienne" };

  it("ne garde qu'une copie de la session ancienne quand la période change", async () => {
    const complaints = vi.spyOn(console, "error").mockImplementation(() => {});
    load.mockImplementation(async ({ sessionId }: { sessionId?: string }) => (sessionId ? { ...report, sessions: [older] } : report));
    renderAdmin(<VideoDecisionsPage />, "/admin/x?session=vieille");
    await screen.findByRole("button", { name: /Session ancienne/ });
    for (const period of ["7 jours", "30 jours", "7 jours"]) {
      fireEvent.click(screen.getByRole("button", { name: period }));
      await screen.findByRole("button", { name: /Session A/ });
      await waitFor(() => expect(screen.getAllByRole("button", { name: /Session ancienne/ })).toHaveLength(1));
    }
    expect(screen.getAllByRole("button", { name: /Session A/ })).toHaveLength(1);
    expect(complaints.mock.calls.filter(([message]) => String(message).includes("same key"))).toEqual([]);
    complaints.mockRestore();
  });

  it("ne filtre plus sur une session que la nouvelle période ne contient pas", async () => {
    load.mockImplementation(async ({ sinceDays, sessionId }: { sinceDays: number; sessionId?: string }) => (sessionId ? { ...report, sessions: [older] } : sinceDays === 30 ? { ...report, sessions: [...report.sessions, older] } : report));
    renderAdmin(<VideoDecisionsPage />, "/admin/x?session=vieille");
    await waitFor(() => expect((screen.getByLabelText("Session") as HTMLSelectElement).value).toBe("vieille"));
    fireEvent.click(screen.getByRole("button", { name: "7 jours" }));
    await waitFor(() => expect((screen.getByLabelText("Session") as HTMLSelectElement).value).toBe("all"));
    await open("Synthèse");
    expect(await screen.findByText("2 jouées · 1 écartée sur 3")).toBeTruthy();
  });

  it("ne dit pas « aucune décision » dans l'Analyse quand le journal n'est pas lu", async () => {
    load.mockRejectedValue(new Error("coupure"));
    renderAdmin(<VideoDecisionsPage />);
    await open("Retours cinématiques");
    await open("Analyse");
    expect(await screen.findByText("Le journal des décisions n’a pas pu être lu.")).toBeTruthy();
    expect(screen.queryByText(/Aucune décision du journal/)).toBeNull();
  });

  it("dit que les notes ne sont pas lues et ne trie plus « Non notées »", async () => {
    renderAdmin(<VideoDecisionsPage />);
    const box = await screen.findByLabelText("Non notées") as HTMLInputElement;
    fireEvent.click(box);
    load.mockResolvedValue({ ...report, feedbackError: "accès refusé" });
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    expect((await screen.findByText(/Notes et commentaires non lus/)).textContent).toContain("accès refusé");
    expect([box.checked, box.disabled]).toEqual([false, true]);
  });
});
