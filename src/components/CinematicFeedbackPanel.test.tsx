import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AfterCallFeedback from "./AfterCallFeedback";
import CinematicFeedbackPanel from "./CinematicFeedbackPanel";
import type { FeedbackBoard, FeedbackRecord } from "@/services/cinematicFeedbackBoard";

const original: FeedbackRecord = {
  id: "c1",
  session_id: "s1",
  turn_index: 3,
  turn_id: "t3",
  video_id: "v1",
  source: "live",
  kind: "comment",
  score: null,
  video_position_ms: 6435,
  reply_excerpt: "Tu veux dire comment Emma a su ?",
  user_excerpt: "Comment ça a annoncé",
  comment_text: "Cette cinématique ne va pas du tout là, c'est bien plus tard.",
  structured: { kind: "this_cinematic" },
  created_at: "2026-12-11T06:55:25Z",
};

const board: FeedbackBoard = {
  rows: [
    original,
    { ...original, id: "r1", kind: "rating", score: 0, comment_text: null, structured: { presentation: "overlay" }, created_at: "2026-12-11T06:54:50Z" },
    { ...original, id: "m1", kind: "missed", video_id: null, comment_text: "le thermos dans la voiture", structured: { kind: "missed_here" }, turn_index: 4 },
  ],
  titles: new Map([["v1", "Emma au chalet"]]),
  sessions: new Map([["s1", { title: "Appel du 11.12", environment: "sandbox-ulrich", startedAt: null }]]),
  error: null,
  zeroRows: false,
};

describe("CinematicFeedbackPanel", () => {
  it("shows context, lists, and never writes a model draft before a human validates it", async () => {
    const writer = vi.fn(async () => {});
    const generate = vi.fn(async () => [{
      originalId: "c1",
      structure: { type: "off_topic" as const, works: "", fails: "trop tôt", changes: { prompt: "", acting: "", framing: "", duration: "", sound: "" }, missing: { scene: "", characters: "", place: "", film_moment: "", emotion: "", dialogue_line: "" } },
      error: null,
    }]);
    render(<CinematicFeedbackPanel days={30} writer={writer} generate={generate} load={async () => board} />);

    expect(await screen.findByTestId("cinematic-feedback-panel")).toBeTruthy();
    expect(screen.getAllByText(/Appel du 11.12 · sandbox-ulrich · tour 3/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Vidéo : Emma au chalet · à 6,4 s/).length).toBeGreaterThan(0);
    expect(screen.getByTestId("cinematic-work-list").textContent).toMatch(/à refaire/);
    expect(screen.getByTestId("missing-work-list").textContent).toMatch(/thermos/);

    fireEvent.click(screen.getAllByRole("checkbox", { name: "Choisir pour la structuration" })[1]);
    const run = screen.getByTestId("feedback-structure-selected");
    expect(run.textContent).toMatch(/\(1, coût estimé < 0,01 \$\)/);
    fireEvent.click(run);
    expect(await screen.findByText(/rien n'est enregistré tant que vous ne les validez pas/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lancer" }));

    expect(await screen.findByTestId("feedback-draft")).toBeTruthy();
    expect(generate).toHaveBeenCalledTimes(1);
    expect(writer).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Écarter" }));
    expect(screen.queryByTestId("feedback-draft")).toBeNull();
    expect(writer).not.toHaveBeenCalled();
  });

  it("validating writes one new admin row pointing at the untouched original", async () => {
    const writer = vi.fn(async () => {});
    const snapshot = JSON.stringify(original);
    render(<CinematicFeedbackPanel days={30} writer={writer} generate={vi.fn()} load={async () => board} />);
    const buttons = await screen.findAllByRole("button", { name: "Structurer à la main" });
    fireEvent.click(buttons[buttons.length - 1]);
    fireEvent.change(screen.getByRole("textbox", { name: "Ce qui ne marche pas" }), { target: { value: "trop tôt dans l'histoire" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider et enregistrer" }));
    await waitFor(() => expect(writer).toHaveBeenCalledTimes(1));
    expect((writer.mock.calls as unknown as unknown[][])[0][0]).toMatchObject({
      source: "admin", kind: "comment", video_id: "v1",
      structured: { source_id: "c1", structured_by: "manual", validated: { fails: "trop tôt dans l'histoire" } },
    });
    expect(JSON.stringify(original)).toBe(snapshot);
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
