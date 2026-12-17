import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import AfterCallFeedback from "./AfterCallFeedback";
import CinematicFeedbackPanel from "./CinematicFeedbackPanel";
import type { FeedbackBoard, FeedbackRecord } from "@/services/cinematicFeedbackBoard";
import type { CinematicPlan } from "../../supabase/functions/_shared/cinematicPlans";
import { REAL_PEOPLE, REAL_ROWS, REAL_SESSIONS, REAL_VIDEOS } from "@/services/__fixtures__/cinematicFeedback20261212";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

function boardOf(rows: FeedbackRecord[]): FeedbackBoard {
  return {
    rows,
    titles: new Map(REAL_VIDEOS.map((video) => [video.id, video.title])),
    sessions: REAL_SESSIONS,
    videos: REAL_VIDEOS,
    people: REAL_PEOPLE,
    error: null,
    zeroRows: rows.length === 0,
  };
}

function cardWith(text: RegExp): HTMLElement {
  const card = screen.getAllByTestId("feedback-card").find((element) => text.test(element.textContent ?? ""));
  if (!card) throw new Error(`no card ${text}`);
  return card;
}

/** The action shown on top of a card. */
function badge(card: HTMLElement): string | null | undefined {
  return card.querySelector("span.uppercase")?.textContent;
}

describe("CinematicFeedbackPanel", () => {
  it("puts the essentials first and one card per moment with its action and its tester", async () => {
    render(<CinematicFeedbackPanel days={30} writer={vi.fn()} generate={vi.fn()} load={async () => boardOf(REAL_ROWS)} />);
    const essentials = await screen.findByTestId("feedback-essentials");
    expect(essentials.textContent).toMatch(/19 retours · 6 notes \(moyenne 4,0\/5\) · 1 au mauvais moment \(note 0\) · 10 moments manqués/);
    expect(essentials.textContent).toMatch(/À traiter :4 Algorithme1 Décrire1 Refaire3 Créer4 À choisir/);
    expect(screen.getAllByTestId("feedback-card")).toHaveLength(13);
    expect(badge(cardWith(/Je me suis… effondré/))).toBe("Algorithme");
    expect(cardWith(/Je me suis… effondré/).textContent).toMatch(/« Max s'effondre fin du film »/);
    expect(badge(cardWith(/le thermos/i))).toBe("Algorithme");
    expect(badge(cardWith(/Emma avait pris son téléphone|Emma avec le téléphone/))).toBe("Décrire");
    const acting = cardWith(/exagérée au niveau du jeu/);
    expect(badge(acting)).toBe("Refaire");
    expect(acting.textContent).toMatch(/Retour de Romed/);
    expect(badge(cardWith(/des vidéos cinématiques de ce qui s'est passé dans l'hôtel/))).toBe("Créer");
    expect(badge(cardWith(/bien plus tard/))).toBe("Algorithme");
  });

  it("« Traité » and « Changer d'action » append admin decision rows, never an update", async () => {
    const writer = vi.fn(async () => {});
    const snapshot = JSON.stringify(REAL_ROWS);
    render(<CinematicFeedbackPanel days={30} writer={writer} generate={vi.fn()} load={async () => boardOf(REAL_ROWS)} />);
    await screen.findByTestId("feedback-essentials");
    const acting = cardWith(/exagérée au niveau du jeu/);
    fireEvent.click(within(acting).getByRole("button", { name: "Traité" }));
    await waitFor(() => expect(writer).toHaveBeenCalledTimes(1));
    expect((writer.mock.calls as unknown as unknown[][])[0][0]).toMatchObject({
      source: "admin", kind: "comment", comment_text: null,
      structured: { kind: "board_decision", source_id: "b3890a00-0527-4f89-9c7a-11c959ff7ddd", decision: { action: "redo", handled: true } },
    });
    fireEvent.keyDown(within(cardWith(/Cele meme extrait/)).getByRole("combobox", { name: "Changer d'action" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Refaire" }));
    await waitFor(() => expect(writer).toHaveBeenCalledTimes(2));
    expect((writer.mock.calls as unknown as unknown[][])[1][0]).toMatchObject({ structured: { decision: { action: "redo", handled: false } } });
    expect(JSON.stringify(REAL_ROWS)).toBe(snapshot);
  });

  it("counts the ratings of film extracts apart from the cinematics", async () => {
    const extract = { ...REAL_ROWS[0], id: "x1", turn_index: 3, video_id: "ext-1", source: "live", kind: "rating", score: 1, comment_text: null,
      structured: { presentation: "overlay", nature: "extract" }, created_at: "2026-12-12T10:00:00Z" } as unknown as FeedbackRecord;
    const board = boardOf([...REAL_ROWS, extract]);
    board.titles.set("ext-1", "Pneu crevé");
    render(<CinematicFeedbackPanel days={30} writer={vi.fn()} generate={vi.fn()} load={async () => board} />);
    const essentials = await screen.findByTestId("feedback-essentials");
    expect(essentials.textContent).toMatch(/6 notes \(moyenne 4,0\/5\)/);
    expect(screen.getByTestId("feedback-extract-summary").textContent).toMatch(/comptés à part : 1 note \(moyenne 1,0\/5\)/);
  });

  it("filters by tester", async () => {
    render(<CinematicFeedbackPanel days={30} writer={vi.fn()} generate={vi.fn()} load={async () => boardOf(REAL_ROWS)} />);
    await screen.findByTestId("feedback-essentials");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Filtrer par testeur" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Romed" }));
    await waitFor(() => expect(screen.getAllByTestId("feedback-card")).toHaveLength(2));
    expect(screen.getByTestId("feedback-essentials").textContent).toMatch(/2 retours · 0 note/);
  });

  it("a decided card leaves « À traiter » and shows under « Traités »", async () => {
    const decision = {
      id: "d1", session_id: REAL_ROWS[17].session_id, turn_index: 22, turn_id: null, video_id: REAL_ROWS[17].video_id, source: "admin", kind: "comment",
      score: null, video_position_ms: null, reply_excerpt: null, user_excerpt: null, comment_text: null, rater: null,
      structured: { kind: "board_decision", source_id: "b3890a00-0527-4f89-9c7a-11c959ff7ddd", decision: { action: "redo", handled: true } },
      created_at: "2026-12-12T10:00:00Z",
    } satisfies FeedbackRecord;
    render(<CinematicFeedbackPanel days={30} writer={vi.fn()} generate={vi.fn()} load={async () => boardOf([...REAL_ROWS, decision])} />);
    await screen.findByTestId("feedback-essentials");
    expect(screen.getAllByTestId("feedback-card")).toHaveLength(12);
    expect(screen.getByTestId("feedback-essentials").textContent).toMatch(/19 retours/);
    expect(screen.getByTestId("feedback-essentials").textContent).toMatch(/0 Refaire/);
    fireEvent.click(screen.getByRole("button", { name: "Traités" }));
    expect(screen.getAllByTestId("feedback-card")).toHaveLength(1);
  });

  it("the model draft is still only a draft until a human validates it", async () => {
    const writer = vi.fn(async () => {});
    const generate = vi.fn(async () => [{
      originalId: "b3890a00-0527-4f89-9c7a-11c959ff7ddd",
      structure: { type: "redo" as const, works: "", fails: "jeu exagéré", changes: { prompt: "", acting: "moins appuyé", framing: "", duration: "", sound: "" }, missing: { scene: "", characters: "", place: "", film_moment: "", emotion: "", dialogue_line: "" } },
      error: null,
    }]);
    render(<CinematicFeedbackPanel days={30} writer={writer} generate={generate} load={async () => boardOf(REAL_ROWS)} />);
    await screen.findByTestId("feedback-essentials");
    fireEvent.click(within(cardWith(/exagérée au niveau du jeu/)).getByRole("checkbox", { name: "Choisir pour une fiche par le modèle" }));
    const run = screen.getByTestId("feedback-structure-selected");
    expect(run.textContent).toMatch(/\(1, coût estimé < 0,01 \$\)/);
    fireEvent.click(run);
    fireEvent.click(await screen.findByRole("button", { name: "Lancer" }));
    expect(await screen.findByTestId("feedback-draft")).toBeTruthy();
    expect(writer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Valider et enregistrer" }));
    await waitFor(() => expect(writer).toHaveBeenCalledTimes(1));
    expect((writer.mock.calls as unknown as unknown[][])[0][0]).toMatchObject({
      source: "admin", structured: { source_id: "b3890a00-0527-4f89-9c7a-11c959ff7ddd", structured_by: "llm_draft", validated: { fails: "jeu exagéré" } },
    });
  });

  it("« Analyse » reads blocking reasons and keeps the exports, without writing", async () => {
    const writer = vi.fn();
    const turns = [
      { mechanism: "overlay", outcome: "skipped" as const, reason: "cinematic_cooldown", reasonLabel: "espacement trop court", videoId: null },
      { mechanism: "overlay", outcome: "played" as const, reason: null, reasonLabel: "", videoId: "7519b936-6c67-42d3-90f1-0cec995bd18d" },
    ];
    render(<CinematicFeedbackPanel days={30} writer={writer} generate={vi.fn()} decisionTurns={turns} load={async () => boardOf(REAL_ROWS)} />);
    await screen.findByTestId("feedback-essentials");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Analyse" }), { button: 0, ctrlKey: false });
    expect((await screen.findByTestId("cinematic-block-reasons")).textContent).toMatch(/1 jouée sur 2 répliques examinées.*espacement trop court/);
    expect(screen.getByTestId("cinematic-work-list").textContent).toMatch(/Emma regard feu avec Max/);
    expect(screen.getByTestId("missing-work-list").textContent).toMatch(/2 demandes/);
    expect(writer).not.toHaveBeenCalled();
  });

  it("shows a read error", async () => {
    render(<CinematicFeedbackPanel days={30} load={async () => ({ ...boardOf([]), error: "refusé" })} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("refusé");
  });
});

describe("AfterCallFeedback", () => {
  const target = { sessionId: "s1", turnIndex: 2, turnId: "t2", videoId: "v1", replyExcerpt: null, userExcerpt: null };

  it("rates a played cinematic after the call", async () => {
    const writer = vi.fn(async () => {});
    const onSaved = vi.fn();
    render(<AfterCallFeedback target={target} played writer={writer} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(writer).toHaveBeenCalledWith(expect.objectContaining({ source: "admin", kind: "rating", score: 4, video_id: "v1" }));
  });

  it("marks a turn without video as missing one, and shows a refused write", async () => {
    const writer = vi.fn(async () => { throw new Error("refusé par les règles d'accès"); });
    render(<AfterCallFeedback target={{ ...target, videoId: null }} played={false} writer={writer} />);
    fireEvent.click(screen.getByRole("button", { name: "Il en fallait une ici" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("refusé par les règles d'accès");
    expect(writer).toHaveBeenCalledWith(expect.objectContaining({ kind: "missed", video_id: null, source: "admin" }));
  });
});

describe("« Envoyer à la production » (battery lot 7)", () => {
  const plan = (patch: Partial<CinematicPlan> = {}): CinematicPlan => ({
    id: "p1", url: "https://www.notion.so/p1", title: "Ambiance à l'hôtel", state: "À préparer",
    feedback: "", videoPageId: "", videoPageUrl: "", ...patch,
  });

  it("sends a card to a new plan and then shows the plan on it", async () => {
    const send = vi.fn(async (input: { ref: string }) => ({ status: "created" as const, plan: plan({ feedback: input.ref }) }));
    render(<CinematicFeedbackPanel days={30} load={async () => boardOf(REAL_ROWS)} loadPlans={async () => []} send={send} />);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Envoyer à la production" }).length).toBeGreaterThan(0));
    const button = screen.getAllByRole("button", { name: "Envoyer à la production" })[0];
    const card = button.closest('[data-testid="feedback-card"]') as HTMLElement;
    fireEvent.click(button);
    await waitFor(() => expect(within(card).getByRole("link", { name: "Ambiance à l'hôtel" })).toBeTruthy());
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ plan_id: null, ref: expect.stringMatching(/^\w{8} t\d+$/) }));
    expect(within(card).queryByRole("button", { name: "Envoyer à la production" })).toBeNull();
    expect(within(card).getByTestId("feedback-production").textContent).toContain("pas encore de nouvelle vidéo");
  });

  it("names the online video to test again", async () => {
    const video = { ...REAL_VIDEOS[0], notion_id: "43562322-e595-81d0-be88-ca37ed0300bb" };
    const row = REAL_ROWS.find((entry) => entry.kind === "missed")!;
    const linked = plan({ feedback: `${row.session_id.slice(0, 8)} t${row.turn_index}`, videoPageId: "43562322e59581d0be88ca37ed0300bb" });
    render(<CinematicFeedbackPanel days={30} load={async () => ({ ...boardOf(REAL_ROWS), videos: [video] })} loadPlans={async () => [linked]} />);
    await waitFor(() => expect(screen.getAllByText(`Version à retester : « ${video.title} » (en ligne)`).length).toBeGreaterThan(0));
  });
});
