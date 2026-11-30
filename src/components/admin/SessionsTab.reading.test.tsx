import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionRow } from "./SessionsTab";

const traceRow = {
  turn_index: 1,
  character_name: "Max",
  matches: [{
    source_id: "src-camp",
    content: "Mona a été envoyée au camp par son père, et Max l'a su trop tard.",
    similarity: 0.71,
    rerank_score: 0.91,
  }],
  settings: { model: "anthropic/claude-test", temperature: 0.4, maxTokens: 800 },
};

const defaultVoiceRows = [
  { turn_index: 1, event_name: "voice_turn_finished", character: "max", cue: { provider: "tavus", cue: "concerned", sent: true, origin: "intent", emotion: "tense", intensity: 1, source: "speech_state", speech_state: "à vif", tempered: false },
    status: "completed", input_mode: "hands_free", first_sound: 3483,
    services: [{ service: "stt", effective_provider: "Deepgram", effective_model: "nova-3", fallback: false }, { service: "llm", effective_provider: "OpenAI", effective_model: "openai/gpt-test", fallback: false }],
    output_stream: { output: "tavus", mode: "feed", llm_transport: "sse" } },
  { turn_index: 1, event_name: "voice_turn_completed", severity: "slow", blocker_step: "rag", trigger: "silence", rag_matches: 6 },
];
let voiceRows: unknown[] = defaultVoiceRows;

function query(data: unknown) {
  const result = Promise.resolve({ data, error: null });
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => result),
    then: result.then.bind(result),
  };
  return chain;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table === "conversation_turn_traces") return query([traceRow]);
      if (table === "audio_latencies") {
        return query([{ turn_index: 1, metadata_json: { performance_emotion: "tense", performance_speech_state: "à vif", model: "eleven_v3" } }]);
      }
      if (table === "voice_turn_events") return query(voiceRows);
      if (table === "embeddings") {
        return query([{ id: "emb-1", content: "Personnage: Max Lorenzo | Partie 42/124\n## Jour 1\n\n### SOUVENIR MAX J-4.04 — Emma t'appelle à la fenêtre\n\nPoint de vue : Max" }]);
      }
      if (table === "rag_lab_pinned_questions") {
        return {
          select: vi.fn(() => ({ eq: vi.fn(async () => ({ data: [], error: null })) })),
          insert: vi.fn(async () => ({ error: null })),
          delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) })) })),
        };
      }
      return query([]);
    }),
  },
}));

import SessionsTab from "./SessionsTab";

function session(traced: boolean): SessionRow {
  return {
    id: traced ? "session-traced" : "session-plain",
    started_at: "2026-11-23T10:00:00Z",
    ended_at: "2026-11-23T10:10:00Z",
    trust_level: 1,
    game_over_reason: null,
    duration_seconds: 600,
    branch: null,
    triggers_activated: [],
    conversation_log: [
      { role: "user", content: "Où est Mona ?", labels: { themes: ["famille"], topics: ["Mona"], intentions: [] } },
      { role: "max", content: "Au camp.", pipeline: { rag_ms: 120, max_ms: 800, total_ms: 1000 } },
    ],
    questionnaire_responses: null,
    name: traced ? "Session tracée" : "Session normale",
    admin_note: null,
    personnage_appele: "Max",
    diagnostic_trace_enabled: traced,
    environment_id: "sandbox-ulrich",
    context_type: "sandbox",
    campaign_id: null,
    tester_label: null,
    test_invitation_id: null,
    started_by_user_id: null,
    gm_post_turn_log: [{
      turn_index: 1,
      character_key: "max",
      injected: { text: "Réponds court.", speechState: "à vif", topicsCovered: [] },
    }],
  };
}

function open(row: SessionRow) {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <SessionsTab sessions={[row]} selectedSessionId={null} onSelectSession={vi.fn()} onRefresh={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText(row.name!));
}

describe("SessionsTab — lecture d'une session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    voiceRows = defaultVoiceRows;
  });

  it("met la liste, la conversation et les détails dans trois régions, avec le numéro de tour", async () => {
    open(session(false));
    expect(screen.getByTestId("sessions-layout").className).toContain("22rem");
    expect(screen.getByTestId("session-list")).toBeInTheDocument();
    const conversation = screen.getByTestId("session-conversation");
    const details = screen.getByTestId("session-details");
    expect(conversation).toBeInTheDocument();
    expect(details).toBeInTheDocument();
    expect(within(conversation).getByText("Tour 1")).toBeInTheDocument();
    expect(within(conversation).getByText(/Au camp\./)).toBeInTheDocument();
    expect(within(conversation).getByTestId("turn-labels")).toHaveTextContent("Thèmes : famille · Mots-clés : Mona");
    expect(await within(conversation).findByText("Chunks et paramètres du modèle non enregistrés pour cette session")).toBeInTheDocument();
    expect(within(conversation).queryByTestId("turn-chunk")).not.toBeInTheDocument();
    expect(within(conversation).queryByText(/src-camp/)).not.toBeInTheDocument();
    expect(await within(conversation).findByRole("checkbox", { name: "Épingler pour le laboratoire RAG" })).toBeInTheDocument();
    expect(within(details).getByText("Non enregistrée")).toBeInTheDocument();
  });

  it("montre les chunks et le modèle seulement quand la session est tracée", async () => {
    open(session(true));
    const conversation = screen.getByTestId("session-conversation");
    expect(within(conversation).getByText("Tour 1")).toBeInTheDocument();
    const chunk = await within(conversation).findByTestId("turn-chunk");
    expect(chunk).toHaveTextContent("src-camp");
    expect(chunk).toHaveTextContent("rerang 0.91");
    expect(chunk).toHaveTextContent("Mona a été envoyée au camp");
    expect(within(conversation).getByTestId("turn-model")).toHaveTextContent("Modèle demandé : anthropic/claude-test · température 0.4");
    expect(within(conversation).queryByText("Chunks et paramètres du modèle non enregistrés pour cette session")).not.toBeInTheDocument();
    expect(within(conversation).getByRole("link", { name: "Analyser ce tour" })).toBeInTheDocument();
    expect(await within(conversation).findByRole("checkbox", { name: "Épingler pour le laboratoire RAG" })).toBeInTheDocument();
    expect(within(conversation).getByTestId("gm-to-character-reply")).toHaveTextContent("Réponds court. [état de parole proposé : à vif]");
    expect(within(conversation).getByTestId("turn-emotion")).toHaveTextContent("tense");
    expect(await within(conversation).findByTestId("turn-face")).toHaveTextContent("concerned · tense");
    expect(within(conversation).getByTestId("turn-pipeline")).toHaveTextContent("RAG 120 ms · modèle 800 ms · total 1000 ms");
  });

  it("signale un tour joueur dont la réponse n'est pas dans le journal", async () => {
    const row = session(false);
    open({ ...row, conversation_log: [{ role: "user", content: "Tu es là ?" }] });
    const conversation = screen.getByTestId("session-conversation");
    expect(await within(conversation).findByTestId("missing-character-reply")).toHaveTextContent("Réponse du personnage non enregistrée pour ce tour.");
    expect(within(conversation).getByText(/Aucun thème ni mot-clé enregistré/)).toBeInTheDocument();
  });

  it("range le détail par étape et montre ce qui a été entendu, répondu et mesuré", async () => {
    open(session(false));
    const detail = screen.getByTestId("turn-detail") as HTMLDetailsElement;
    detail.open = true;
    const listen = await within(detail).findByRole("region", { name: "Écoute" });
    expect(await within(listen).findByText("mains libres · fin de parole (silence)")).toBeInTheDocument();
    expect(within(listen).getByText("Deepgram · nova-3")).toBeInTheDocument();
    expect(within(listen).getByText("terminé")).toBeInTheDocument();
    const answer = within(detail).getByRole("region", { name: "Réponse" });
    expect(within(answer).getByText("OpenAI · openai/gpt-test")).toBeInTheDocument();
    expect(within(answer).getByText("parle pendant que le modèle écrit")).toBeInTheDocument();
    const time = within(detail).getByRole("region", { name: "Temps" });
    expect(within(time).getByText("3,5 s")).toBeInTheDocument();
    expect(within(time).getByText("souvenirs (RAG)")).toBeInTheDocument();
    const received = within(detail).getByRole("region", { name: "Ce que le personnage a reçu" });
    expect(within(received).getByText("6 trouvés")).toBeInTheDocument();
    expect(screen.queryByTestId("turn-alerts")).not.toBeInTheDocument();
  });

  it("remonte les problèmes du tour en couleur à côté de son numéro", async () => {
    voiceRows = [
      { turn_index: 1, event_name: "voice_turn_finished", status: "failed", input_mode: "hands_free" },
      { turn_index: 1, event_name: "voice_turn_completed", severity: "failed", error_type: "streaming_avatar" },
      { turn_index: 2, event_name: "voice_turn_finished", status: "interrupted", input_mode: "hands_free" },
    ];
    const row = session(false);
    open({
      ...row,
      conversation_log: [
        { role: "user", content: "Où est Mona ?" },
        { role: "max", content: "Au camp.", gmFallback: { kind: "timeout", elapsed_ms: 4000 },
          pipeline: { prompt: { variant: "optimized_v3", systemChars: 9000, limitChars: 9000,
            sections: [{ key: "rag_context", chars: 0, included: false, reason: "budget_contexte_epuise" }], warnings: ["souvenirs_evinces"] } } },
        { role: "user", content: "Et puis" },
      ],
    });
    const turns = screen.getAllByTestId("conversation-turn");
    const first = await within(turns[0]).findAllByTestId("turn-alerts");
    expect(first[0]).toHaveTextContent("Échec · avatar vidéo");
    expect(first[0]).toHaveTextContent("GM de secours · timeout");
    expect(first[0]).toHaveTextContent("souvenirs retirés faute de place");
    expect(within(first[0]).getByText("Échec · avatar vidéo")).toHaveAttribute("data-tone", "error");
    expect(within(first[0]).getByText("souvenirs retirés faute de place")).toHaveAttribute("data-tone", "warning");
    expect(within(turns[0]).getByTestId("turn-prompt-summary")).toHaveTextContent("9000 / 9000 car. · 0 souvenir entier · 1 section retirée");
    expect(within(turns[0]).getByTestId("turn-prompt-sections")).toHaveTextContent("Retiré : souvenirs (manque de place)");
    expect(await within(turns[1]).findByTestId("missing-character-reply")).toHaveTextContent("Pas de réponse : tour interrompu avant la réponse du personnage.");
    expect(within(turns[1]).getAllByTestId("turn-alerts")[0]).toHaveTextContent("Interrompu avant la réponse");
  });

  it("lit séparément Max et Emma quand les deux répondent au même tour, et nomme les souvenirs envoyés", async () => {
    voiceRows = [
      { turn_index: 1, event_name: "voice_turn_finished", character: "max", status: "completed", first_sound: 4456,
        services: [{ service: "llm", effective_provider: "Amazon Bedrock", effective_model: "openai/gpt-test", fallback: false }] },
      { turn_index: 1, event_name: "voice_turn_completed", character: "max", stt_ms: 21 },
      { turn_index: 1, event_name: "voice_turn_finished", character: "emma", status: "interrupted" },
    ];
    const row = session(false);
    open({
      ...row,
      conversation_log: [
        { role: "user", content: "Je peux parler à Emma ?" },
        { role: "max", content: "Je te la passe.", pipeline: { max_ms: 800, tts_ms: 550,
          prompt: { variant: "optimized_v3", systemChars: 8000, limitChars: 9000, sections: [], souvenirs: ["emb-1", "emb-gone"] } } },
        { role: "emma", content: "Max vient de me passer la ligne." },
      ],
    });
    const turn = screen.getByTestId("conversation-turn");
    const details = within(turn).getAllByTestId("turn-detail") as HTMLDetailsElement[];
    expect(details).toHaveLength(2);
    expect(details[0]).toHaveTextContent("Détail du tour · Max");
    expect(details[1]).toHaveTextContent("Détail du tour · Emma");
    details.forEach((detail) => { detail.open = true; });
    expect(await within(details[0]).findByText("terminé")).toBeInTheDocument();
    expect(within(details[1]).getByText("interrompu")).toBeInTheDocument();
    expect(within(details[0]).getByTestId("turn-pipeline")).toHaveTextContent("transcription 21 ms · modèle 800 ms · voix (1er son) 550 ms");
    expect(within(details[1]).queryByText("Amazon Bedrock · openai/gpt-test")).not.toBeInTheDocument();
    expect(within(turn).queryByTestId("turn-alerts")).not.toBeInTheDocument();
    const souvenirs = await within(details[0]).findAllByTestId("turn-souvenir");
    expect(souvenirs[0]).toHaveTextContent("SOUVENIR MAX J-4.04 — Emma t'appelle à la fenêtre");
    expect(souvenirs[1]).toHaveTextContent("Introuvable dans l'index actuel");
    expect(within(details[1]).queryByTestId("turn-souvenirs")).not.toBeInTheDocument();
  });
});
