import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderAdmin } from "@/test/adminPage";
import { makeConversationTraceV1 } from "@/test/conversationTraceFixture";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
const outbox = vi.hoisted(() => ({
  prewarm: vi.fn(), list: vi.fn(), retry: vi.fn(), discard: vi.fn(), listeners: new Set<() => void>(),
}));
vi.mock("@/services/conversationTraceOutbox", () => ({
  prewarmConversationTraceOutbox: outbox.prewarm,
  listConversationTraceOutboxRecords: outbox.list,
  retryConversationTraceOutboxRecord: outbox.retry,
  discardConversationTraceOutboxRecord: outbox.discard,
  subscribeConversationTraceOutbox: (listener: () => void) => { outbox.listeners.add(listener); return () => outbox.listeners.delete(listener); },
}));

import TracesPage from "./TracesPage";

const PATH = "/admin/qualite/traces-max";
const session = (id: string, day: string) => ({ id, name: `Essai ${id}`, started_at: `2026-12-${day}T10:00:00Z`, ended_at: null, diagnostic_trace_enabled: true });
const makeTrace = (sessionId: string, turn: number) => {
  const trace = makeConversationTraceV1("Consigne inventée");
  trace.identity = { ...trace.identity, sessionId, turnId: `${sessionId}-${turn}`, turnIndex: turn, status: "complete", environmentId: "sandbox-romed" };
  trace.input.userMessage = `Question ${sessionId} ${turn}`;
  trace.response = { rawLlmResponse: `Brut ${turn}`, deliveredResponse: `Réponse ${sessionId} ${turn}`, source: "llm" };
  trace.gm = { ...trace.gm, labelPass: { status: "not_executed", reason: "consolidated_into_post_turn" }, postTurn: { status: "complete", latencyMs: 710 } } as typeof trace.gm;
  return trace;
};
const row = (sessionId: string, turn: number, trace = makeTrace(sessionId, turn)) => ({
  id: `${sessionId}-${turn}`, session_id: sessionId, turn_id: `${sessionId}-${turn}`, turn_index: turn, schema_version: 1, character_name: "Max", status: "complete", trace, created_at: "2026-12-01", updated_at: "2026-12-01",
});
const record = (more: Record<string, unknown> = {}) => ({
  key: "local-1", sessionId: "s1", turnIndex: 3, trace: makeTrace("s1", 3), status: "error", remoteId: null, lastError: "réseau coupé", createdAt: "2026-12-01", updatedAt: "2026-12-01", ...more,
});
const open = async (path = PATH) => {
  const view = renderAdmin(<TracesPage />, path);
  await screen.findByRole("heading", { name: /^Chronologie/ });
  return view;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
/** jsdom does not send `toggle` by itself. */
const openPart = (name: RegExp) => {
  const part = [...document.querySelectorAll("details")].find((fold) => name.test(fold.querySelector("summary")?.textContent ?? ""))!;
  part.open = true;
  fireEvent(part, new Event("toggle"));
  return part;
};

describe("TracesPage", () => {
  beforeEach(() => {
    resetFakeAdminClient();
    setFakeTable("sessions", [session("s1", "02"), session("s2", "01")]);
    setFakeTable("conversation_turn_traces", [row("s1", 1), row("s1", 2), row("s2", 1)]);
    outbox.listeners.clear();
    outbox.prewarm.mockReset().mockResolvedValue(undefined);
    outbox.list.mockReset().mockResolvedValue([]);
    outbox.retry.mockReset().mockResolvedValue(undefined);
    outbox.discard.mockReset().mockResolvedValue(undefined);
  });
  afterEach(cleanup);

  it("opens the last turn of the latest session, says what is listed and writes nothing", async () => {
    const { router } = await open();
    expect(router.state.location.search).toBe("?session=s1");
    expect(screen.getByRole("heading", { name: "Chronologie : tour 2" })).toBeInTheDocument();
    expect(screen.getByText("Question s1 2")).toBeInTheDocument();
    expect(screen.getByText("Réponse s1 2")).toBeInTheDocument();
    expect(screen.getByText(/de tous les environnements/)).toBeInTheDocument();
    expect(screen.getByText(/Sandbox Romed/)).toBeInTheDocument();
    expect(screen.getByText("regroupé avec l’analyse après le tour")).toBeInTheDocument();
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("follows the session and the turn of the address, with links to the latency of the same session", async () => {
    const { router } = await open(`${PATH}?session=s1&turn=1`);
    expect(screen.getByText("Réponse s1 1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Latence de cette session" })).toHaveAttribute("href", "/admin/qualite/latence-et-blocages?session=s1");
    fireEvent.click(button("Tour 2"));
    await screen.findByText("Réponse s1 2");
    expect(router.state.location.search).toBe("?session=s1&turn=2");
    fireEvent.change(screen.getByLabelText("Session tracée"), { target: { value: "1" } });
    await screen.findByText("Réponse s2 1");
    expect(router.state.location.search).toBe("?session=s2");
    expect(screen.queryByText("Réponse s1 2")).toBeNull();
  });

  it("says when the asked turn has no trace, and when the session is not in the list", async () => {
    setFakeTable("conversation_turn_traces", [row("ailleurs", 1)]);
    await open(`${PATH}?session=ailleurs&turn=9`);
    expect(screen.getByText("Le tour 9 n’a pas de trace : le dernier est affiché.")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Session ailleurs (hors de cette liste)" })).toBeInTheDocument();
  });

  it("builds the exact texts only once a part is opened, and copies them", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    try {
      await open();
      expect(screen.queryByText("Règles techniques")).toBeNull();
      expect(document.querySelectorAll(".adm2-trace-parts details")).toHaveLength(8);
      const part = openPart(/^›1\. Prompt maître/);
      expect(within(part).getAllByRole("button")).toHaveLength(6);
      fireEvent.click(button("Copier : Règles techniques"));
      await waitFor(() => expect(writeText).toHaveBeenCalledWith("Règles techniques"));
      expect(within(openPart(/^›7\./)).getByText("aucune erreur du modèle")).toBeInTheDocument();
    } finally { vi.unstubAllGlobals(); }
  });

  it("keeps the trace on screen after « Rafraîchir », with what changed", async () => {
    await open();
    const changed = makeTrace("s1", 2);
    changed.response.deliveredResponse = "Réponse relue";
    setFakeTable("conversation_turn_traces", [row("s1", 1), row("s1", 2, changed)]);
    fireEvent.click(button("Rafraîchir"));
    await screen.findByText("Réponse relue");
  });

  it("shows what was kept, cut or refused in the prompt", async () => {
    const trace = makeTrace("s1", 2);
    trace.rag.matches = [{ id: "m1", source_table: "characters", content: "Souvenir inventé un", similarity: 0.7, retrieval_similarity: 0.71, rerank_score: 0.9 }, { id: "m2", source_table: "characters", content: "Souvenir inventé deux", similarity: 0.6 }] as typeof trace.rag.matches;
    trace.prompt!.budget = {
      variant: "optimized_v3", limitChars: 100, staticLimitChars: 80, staticChars: 60, totalSystemChars: 130, historyChars: 5, currentUserChars: 4, totalMessageChars: 139, withinBudget: false,
      sections: [
        { key: "conversation_memory", title: "Mémoire", chars: 20, originalChars: 30, included: true, truncated: true },
        { key: "older", title: "Résumé ancien", chars: 0, originalChars: 12, included: false, truncated: false, omissionReason: "budget_contexte_epuise" },
        { key: "seen", title: "Vidéos déjà vues", chars: 0, originalChars: 0, included: false, truncated: false, omissionReason: "section_vide" },
      ],
      units: [{ status: "selected" }, { status: "selected" }, { status: "budget" }],
      ragSelection: [{ id: "m1", rank: 1, chars: 10, status: "selected" }, { id: "m2", rank: 2, chars: 10, status: "duplicate_static" }],
      warnings: [{ code: "canon_reduced", message: "Une partie a été raccourcie." }],
    } as unknown as NonNullable<typeof trace.prompt>["budget"];
    setFakeTable("conversation_turn_traces", [row("s1", 2, trace)]);
    await open();
    expect(screen.getByText("Budget dépassé")).toBeInTheDocument();
    expect(screen.getByText("Économie possible : 30 car.")).toBeInTheDocument();
    expect(screen.getByText("20 / 30 car.")).toBeInTheDocument();
    expect(screen.getByText("retiré, plus de place sous le plafond")).toBeInTheDocument();
    expect(screen.getByText("Vides pour ce tour : Vidéos déjà vues.")).toBeInTheDocument();
    expect(screen.getByText("retenu : 2")).toBeInTheDocument();
    expect(screen.getByText("2, dont 1 envoyé au personnage.")).toBeInTheDocument();
    expect(screen.getByText(/déjà dit dans la fiche du personnage · ressemblance 0[.,]60 · tri —/)).toBeInTheDocument();
  });

  it("explains a memory search that was cut, and keeps the raw message", async () => {
    const trace = makeTrace("s1", 2);
    trace.rag.error = "RAG timed out after 1200 ms";
    setFakeTable("conversation_turn_traces", [row("s1", 2, trace)]);
    await open();
    expect(screen.getByText(/^Souvenirs interrompus après 1.200 ms$/)).toBeInTheDocument();
    expect(screen.getByText(/Message brut : RAG timed out/)).toBeInTheDocument();
    expect(screen.getByText("Aucun : la recherche a échoué.")).toBeInTheDocument();
  });

  it("shows a trace kept by this browser, retries it, and asks before erasing the only copy", async () => {
    outbox.list.mockResolvedValue([record()]);
    await open();
    expect(screen.getByText("Réponse s1 3")).toBeInTheDocument();
    expect(screen.getAllByText("réseau coupé").length).toBeGreaterThan(0);
    fireEvent.click(button("Réessayer"));
    await waitFor(() => expect(outbox.retry).toHaveBeenCalledWith("local-1"));
    fireEvent.click(button("Supprimer localement"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(/perdue pour toujours/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(outbox.discard).not.toHaveBeenCalled();
    fireEvent.click(button("Supprimer localement"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(outbox.discard).toHaveBeenCalledWith("local-1"));
  });

  it("says a failed read, never « aucune trace »", async () => {
    failFake("sessions", "base coupée");
    failFake("conversation_turn_traces", "traces coupées");
    renderAdmin(<TracesPage />, `${PATH}?session=s1`);
    expect(await screen.findByText(/base coupée/)).toBeInTheDocument();
    expect(await screen.findByText(/traces coupées/)).toBeInTheDocument();
    expect(screen.queryByText(/Aucune (trace|session)/)).toBeNull();
  });

  it("says a trace that could not be read, and shows again the one already read", async () => {
    await open();
    failFake("conversation_turn_traces", "trace coupée");
    fireEvent.click(button("Tour 1"));
    expect(await screen.findByText(/trace coupée/)).toBeInTheDocument();
    expect(await screen.findByText("Non lue")).toBeInTheDocument();
    expect(screen.queryByText("Aucune trace")).toBeNull();
    fireEvent.click(button("Tour 2"));
    expect(await screen.findByText("Réponse s1 2")).toBeInTheDocument();
    expect(screen.queryByText(/trace coupée/)).toBeNull();
    expect(screen.getByText("Enregistrée")).toBeInTheDocument();
  });

  it("still shows the traces of the database when those of the browser cannot be read", async () => {
    outbox.prewarm.mockRejectedValue(new Error("stockage bloqué"));
    outbox.list.mockRejectedValue(new Error("stockage bloqué"));
    await open();
    expect(screen.getByText("Réponse s1 2")).toBeInTheDocument();
    expect(screen.getByText(/navigateur illisibles : stockage bloqué/)).toBeInTheDocument();
  });

  it("says there is nothing yet when no session was traced", async () => {
    setFakeTable("sessions", []);
    renderAdmin(<TracesPage />, PATH);
    expect(await screen.findByText(/Aucune session tracée/)).toBeInTheDocument();
  });
});
