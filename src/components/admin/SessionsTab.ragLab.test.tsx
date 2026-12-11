import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const videoRows = [
  { event_name: "avatar_video_line", turn_index: 1, metadata_json: { provider: "anam", line_index: 1, width_min: 1280, height_min: 720, width_max: 1280, height_max: 720 } },
];
const insertPinnedQuestion = vi.fn(async () => ({ error: null }));
const avatarCueRows = [
  { turn_index: 1, character: "max", cue: { provider: "anam", cue: "concerned", sent: true, origin: "intent", emotion: "tense", intensity: 1, source: "speech_state", speech_state: "Tu tournes autour", tempered: false } },
  { turn_index: 2, character: "max", cue: { provider: "anam", cue: "none", sent: false, origin: "intent", emotion: "neutral", intensity: 1, source: "gm_memory", speech_state: null, tempered: false } },
  { turn_index: 3, character: "max", cue: null },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table === 'experience_events') {
        const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
          limit: vi.fn(async () => ({ data: [], error: null })) };
        return query;
      }
      if (table === 'voice_turn_events') {
        let video = false;
        const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
          in: vi.fn(() => { video = true; return query; }),
          limit: vi.fn(async () => ({ data: video ? videoRows : avatarCueRows, error: null })) };
        return query;
      }
      if (table === "rag_lab_pinned_questions") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(async () => ({ data: [], error: null })),
          })),
          insert: insertPinnedQuestion,
          delete: vi.fn(() => ({
            eq: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) })),
          })),
        };
      }
      const result = Promise.resolve({ data: [], error: null });
      const query = {
        select: vi.fn(() => query),
        eq: vi.fn(() => query),
        order: vi.fn(() => query),
        limit: vi.fn(() => result),
        then: result.then.bind(result),
      };
      return query;
    }),
  },
}));

import SessionsTab, { type SessionRow } from "./SessionsTab";

const session: SessionRow = {
  id: "session-1",
  started_at: "2026-07-21T10:00:00Z",
  ended_at: "2026-07-21T10:10:00Z",
  trust_level: 1,
  game_over_reason: null,
  duration_seconds: 600,
  branch: null,
  triggers_activated: [],
  conversation_log: [{ role: "user", content: "Où habites-tu ?" }, { role: "max", content: "À Lausanne." }],
  questionnaire_responses: null,
  name: "Session test",
  admin_note: null,
  personnage_appele: "Max",
  environment_id: "prod",
  context_type: "public",
  campaign_id: null,
  tester_label: null,
  test_invitation_id: null,
  started_by_user_id: null,
};

describe("SessionsTab — envoi vers le laboratoire RAG", () => {
  beforeEach(() => vi.clearAllMocks());

  it("permet d’épingler une question utilisateur depuis l’historique", async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SessionsTab
          sessions={[session]}
          selectedSessionId={null}
          onSelectSession={vi.fn()}
          onRefresh={vi.fn()}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText("Session test"));
    fireEvent.click(screen.getByText("Détail du tour"));

    const checkbox = await screen.findByRole("checkbox", { name: "Épingler pour le laboratoire RAG" });
    await waitFor(() => expect(checkbox).toBeEnabled());
    fireEvent.click(checkbox);

    await waitFor(() => expect(insertPinnedQuestion).toHaveBeenCalledWith({
      session_id: "session-1",
      message_index: 0,
      question: "Où habites-tu ?",
      character_name: "Max",
    }));
  });

  it("explique à quoi sert l’épinglage et mène au laboratoire", async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SessionsTab sessions={[session]} selectedSessionId={null} onSelectSession={vi.fn()} onRefresh={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText("Session test"));
    fireEvent.click(screen.getByText("Détail du tour"));

    expect(await screen.findByRole("link", { name: "Laboratoire RAG" }))
      .toHaveAttribute("href", "/admin/qualite/laboratoire-rag");
  });

  it("ne répète pas les personnages sous un titre automatique", () => {
    const view = (name: string | null) => (
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SessionsTab sessions={[{ ...session, name }]} selectedSessionId={null} onSelectSession={vi.fn()} onRefresh={vi.fn()} />
      </MemoryRouter>
    );
    const { rerender } = render(view(null));
    expect(screen.queryByText("Max", { selector: "p" })).not.toBeInTheDocument();
    rerender(view("Session test"));
    expect(screen.getByText("Max", { selector: "p" })).toBeInTheDocument();
  });

  it("montre la trajectoire de l'émotion du visage Anam, réplique par réplique", async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SessionsTab sessions={[session]} selectedSessionId={null} onSelectSession={vi.fn()} onRefresh={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText("Session test"));
    expect(await screen.findByText("Émotion du visage (Anam) : 2 répliques, 2 balises")).toBeInTheDocument();
    expect(screen.getByText(/T1 · max · \[concerned\] · tense 1 · speech_state · « Tu tournes autour »/)).toBeInTheDocument();
    expect(screen.getByText(/T2 · max · \[none\] \(style de base\) · neutral 1 · gm_memory/)).toBeInTheDocument();
  });

  it("range le flux vidéo dans un repli fermé, pour la session et pour le tour", async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SessionsTab sessions={[session]} selectedSessionId={null} onSelectSession={vi.fn()} onRefresh={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText("Session test"));
    const fold = await screen.findByTestId("session-video");
    expect(fold).not.toHaveAttribute("open");
    expect(fold).toHaveTextContent("Flux vidéo (Anam) : 1 réplique");
    expect(fold).toHaveTextContent("1280×720 stable");
    expect(screen.getByTestId("turn-video")).not.toHaveAttribute("open");
  });
});
