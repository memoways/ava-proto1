import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { ConversationalDimensionKey, DimensionAnswer } from "@/types";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() } } }));

import QuestionnairesTab from "./QuestionnairesTab";
import type { SessionRow } from "./SessionsTab";
import type { NotionIndexState, NotionQuestionnaireRow } from "@/services/questionnaireAdminList";
import type { SessionIssue } from "@/services/questionnaireSessionIssues";

const KEYS: ConversationalDimensionKey[] = ["start_role", "interface", "immersion", "characters", "technical"];

function conversational(scores: Array<1 | 2 | 3 | 4 | 5 | null>, device: "smartphone" | "tablet" | "desktop", answer: string) {
  const dimensions = {} as Record<ConversationalDimensionKey, DimensionAnswer>;
  KEYS.forEach((key, i) => {
    dimensions[key] = { question: `Q ${key}`, answer, follow_up: null, score: scores[i], score_source: scores[i] === null ? null : "touch", score_comment: null, ai_score: null, ai_confidence: null };
  });
  return {
    version: "conversational-v2", submitted_at: "2026-11-08T12:00:00Z", dimensions,
    summary: { text: `Synthèse ${answer}`, edited_by_user: false, validated_at: "2026-11-08T12:00:00Z" },
    consent: { transcript_storage: true, opt_in_updates: false, opt_in_feedback: false },
    session_context: { device_class: device, call_mode: "tts", avatar_fallback: false },
  };
}

const row = (id: string, questionnaire: unknown, extra: Partial<SessionRow> = {}) =>
  ({ id, name: null, tester_label: id, environment_id: "sandbox-test", started_at: "2026-11-08T11:00:00Z", trust_level: 2, questionnaire_responses: questionnaire, ...extra }) as unknown as SessionRow;

const notionRow = (sessionId: string, people: string[] = []): NotionQuestionnaireRow =>
  ({ sessionId, pageId: `page-${sessionId}`, url: `https://notion.test/${sessionId}`, title: sessionId, status: "Complété", people });

const unavailable = () => Promise.resolve<NotionIndexState>({ state: "unavailable", error: "absente" });
const notionWith = (rows: NotionQuestionnaireRow[]) => () =>
  Promise.resolve<NotionIndexState>({ state: "ok", rows: new Map(rows.map((r) => [r.sessionId, r])), readAt: "2026-12-20T10:00:00Z" });
const noIssues = () => Promise.resolve({ issues: new Map<string, SessionIssue[]>(), unreadable: [] });

function renderTab(sessions: SessionRow[], loadNotion = unavailable, loadIssues = noIssues) {
  return render(<MemoryRouter><QuestionnairesTab sessions={sessions} onRefresh={vi.fn()} loadNotion={loadNotion} loadIssues={loadIssues} /></MemoryRouter>);
}

describe("QuestionnairesTab", () => {
  const sessions = [
    row("phone", conversational([4, null, 3, 5, 2], "smartphone", "Sur le téléphone")),
    row("desk", conversational([2, null, null, 3, 4], "desktop", "Sur l'ordinateur")),
    row("legacy", { experience_rating: 8, experience_word: "Bluffant", nps: 9, immersion_story: 4, open_feedback: "Top" }),
  ];

  it("aggregates conversational scores apart from not-rated and filters by device", async () => {
    renderTab(sessions);
    await screen.findByTestId("notion-status");
    const panel = screen.getByRole("region", { name: "Questionnaire conversationnel" });
    expect(within(panel).getByTestId("aggregate-start_role")).toHaveTextContent("3.0/5");
    expect(within(panel).getByTestId("aggregate-interface")).toHaveTextContent("—");
    expect(within(panel).getByTestId("aggregate-interface")).toHaveTextContent("2");
    expect(within(panel).getByTestId("radar-not-rated")).toHaveTextContent("Utilisation et interface");

    fireEvent.click(within(panel).getByRole("button", { name: "Desktop" }));
    expect(within(panel).getByText("(1 réponse)")).toBeInTheDocument();
    expect(within(panel).getByTestId("aggregate-start_role")).toHaveTextContent("2.0/5");
    expect(within(panel).queryByText(/Sur le téléphone/)).not.toBeInTheDocument();
    expect(within(panel).getAllByText(/Sur l'ordinateur/).length).toBeGreaterThan(0);

    fireEvent.click(within(panel).getByRole("button", { name: "Tablette" }));
    expect(within(panel).getByText("Aucune réponse conversationnelle pour ce filtre.")).toBeInTheDocument();
  });

  it("shows only the steps that carry words, in cards named after the person", async () => {
    const quiet = conversational([4, 4, 4, 4, 4], "desktop", "");
    const talking = conversational([3, 3, 3, 3, 3], "desktop", "");
    talking.dimensions.immersion.answer = "J'étais dedans";
    renderTab([row("quiet", quiet), row("talk", talking, { tester_label: "Mael - 17.12.2026" })]);
    await screen.findByTestId("notion-status");
    const verbatims = screen.getByTestId("verbatims");
    expect(within(verbatims).queryByTestId("verbatims-start_role")).not.toBeInTheDocument();
    const immersion = within(verbatims).getByTestId("verbatims-immersion");
    expect(immersion).toHaveTextContent("(1 · moyenne 3.5/5)");
    expect(within(immersion).getByText("Mael")).toBeInTheDocument();
    expect(within(immersion).getByText("« J'étais dedans »")).toBeInTheDocument();
  });

  it("lists global opinions, the former « dernier mot » included", async () => {
    const rows = [
      row("new", { ...conversational([4, 4, 4, 4, 4], "smartphone", "A"), choices: { global_opinion: "Une belle idée" } }),
      row("old", { ...conversational([4, 4, 4, 4, 4], "desktop", "B"), choices: { last_word: "Merci à tous" } }),
    ];
    renderTab(rows);
    const opinions = await screen.findByTestId("aggregate-global-opinion");
    expect(opinions).toHaveTextContent("Avis global (2)");
    expect(opinions).toHaveTextContent("Une belle idée");
    expect(opinions).toHaveTextContent("Merci à tous");
  });

  it("names each line, drops NPS and trust, and opens the detail by a click anywhere on the line", async () => {
    renderTab(sessions, notionWith([notionRow("phone", ["Danli Zhou"]), notionRow("desk"), notionRow("legacy")]));
    const phone = await screen.findByTestId("questionnaire-row-phone");
    await waitFor(() => expect(within(phone).getByText("Danli Zhou")).toBeInTheDocument());
    expect(within(phone).getByText("Smartphone")).toBeInTheDocument();
    expect(screen.queryByText("NPS")).not.toBeInTheDocument();
    expect(screen.queryByText("Trust")).not.toBeInTheDocument();
    const legacy = screen.getByTestId("questionnaire-row-legacy");
    expect(within(legacy).getByText("8/10")).toBeInTheDocument();
    expect(within(phone).queryByText(/undefined/)).not.toBeInTheDocument();

    fireEvent.click(within(phone).getByText("Smartphone"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Danli Zhou" })).toBeInTheDocument();
    expect(within(dialog).getByTestId("questionnaire-context")).toHaveTextContent("Répliques");
    expect(within(dialog).getByRole("region", { name: "Bugs de la session" })).toHaveTextContent("Aucune erreur enregistrée");
  });

  it("hides the answers whose Notion row was deleted, and shows them again on demand", async () => {
    renderTab(sessions, notionWith([notionRow("phone"), notionRow("ghost")]));
    await screen.findByTestId("questionnaire-row-phone");
    await waitFor(() => expect(screen.queryByTestId("questionnaire-row-desk")).not.toBeInTheDocument());
    expect(screen.getByTestId("notion-status")).toHaveTextContent("2 réponses masquées");
    expect(screen.getByTestId("notion-only")).toHaveTextContent("(1)");
    fireEvent.click(screen.getByRole("button", { name: "Voir aussi les absents de Notion (2)" }));
    expect(within(screen.getByTestId("questionnaire-row-desk")).getByText(/absent de Notion/)).toBeInTheDocument();
  });

  it("keeps every answer when Notion cannot be read", async () => {
    renderTab(sessions);
    expect(await screen.findByTestId("notion-status")).toHaveTextContent("Notion non lu");
    expect(screen.getByTestId("questionnaire-row-desk")).toBeInTheDocument();
  });

  it("counts the bugs of each session and lists them in the detail", async () => {
    const issues: SessionIssue[] = [
      { sessionId: "desk", at: "2026-11-08T11:05:00Z", kind: "failure", title: "Le modèle n'a pas répondu (réponse du personnage)", detail: "Stream failed", turnIndex: 3 },
      { sessionId: "desk", at: "2026-11-08T11:06:00Z", kind: "slow", title: "Réplique 4 lente", detail: null, turnIndex: 4 },
    ];
    const loadIssues = () => Promise.resolve({ issues: new Map([["desk", issues]]), unreadable: [] });
    renderTab(sessions, unavailable, loadIssues);
    const desk = await screen.findByTestId("questionnaire-row-desk");
    await waitFor(() => expect(within(desk).getByText("1 panne")).toBeInTheDocument());
    expect(within(desk).getByText("1 lent")).toBeInTheDocument();
    fireEvent.click(desk);
    const panel = await screen.findByRole("region", { name: "Bugs de la session" });
    expect(within(panel).getByTestId("session-problems")).toHaveTextContent("Stream failed");
    expect(within(panel).getByTestId("session-slow")).toHaveTextContent("Répliques lentes (1)");
    expect(within(panel).getByRole("link", { name: /Pipeline des répliques/ })).toHaveAttribute("href", expect.stringContaining("session=desk"));
  });
});
