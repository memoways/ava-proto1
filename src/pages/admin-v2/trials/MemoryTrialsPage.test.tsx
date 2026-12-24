import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderAdmin, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeAnswer, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeWrites } from "@/test/fakeAdminSettings";
import { queryRAGDetailed, rewriteRAGQuery, type RAGMatch, type RAGQueryDetailed } from "@/services/ragService";
import { getDefaultGameplaySettings } from "@/services/settingsService";
import MemoryTrialsPage from "./MemoryTrialsPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/ragService", async (original) => ({ ...await original<typeof import("@/services/ragService")>(), queryRAGDetailed: vi.fn(), rewriteRAGQuery: vi.fn() }));

const corpus = {
  questions: [{ id: "q1", question: "Question fréquente ?", occurrences: 11, variants: ["Question fréquente ?", "Autre façon ?"], characterNames: ["Max", "Emma"], latestAt: null, pinned: true, sourceKeys: [], theme: "enquête" }],
  sourceQuestionCount: 214, excludedQuestionCount: 61, userTurnCount: 480, uniqueQuestionCount: 38, sessionCount: 52, sourceRevision: 9, builtRevision: 9, updatedAt: "2026-12-20T10:00:00Z", processing: false, stale: false, error: null,
};
const memory = (n: number, rerank?: number) => ({ id: `chunk-${n}`, source_table: "characters", source_id: `source-${n}`, content: `Souvenir de test ${n}`, similarity: 0.6 - n / 100, retrieval_similarity: 0.6 - n / 100, retrieval_rank: n, character_id: "max-id", ...(rerank === undefined ? {} : { rerank_score: rerank }) }) as RAGMatch;
/** What the service answers: it repeats what it was asked. */
const answer: typeof queryRAGDetailed = async (userMessage, recentContext = "", matchCount = 5, matchThreshold = 0.3, options) => ({
  matches: [memory(2, 0.8), memory(1, 0.6), memory(4, 0.4)], retrievalMatches: [1, 2, 3, 4].map((n) => memory(n)), latencyMs: 640, serverLatencyMs: 212,
  embeddingProfile: "voyage-4-realtime", rerankUsed: options!.rerank, rerankModel: options!.rerankModel, rerankQuery: userMessage, searchInput: options!.rewrittenQuery ?? userMessage,
  request: { variantKey: `${options!.rerank ? options!.rerankModel : "sans"}|${options!.retrieveK}`, userMessage, recentContext, rewrittenQuery: options!.rewrittenQuery ?? null, matchCount, matchThreshold, characterId: options!.characterId, rerankRequested: Boolean(options!.rerank), retrieveK: options!.retrieveK ?? 15, rerankModel: options!.rerankModel ?? "none", rerankTruncation: Boolean(options!.rerankTruncation) },
} as RAGQueryDetailed);

const button = (name: string) => screen.getByRole("button", { name });
const field = (name: string) => screen.getByLabelText(name);
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const choose = (name: string, label: string) => {
  const select = field(name) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((option) => option.text === label)!.value } });
};
async function open() {
  renderAdmin(<MemoryTrialsPage />);
  await screen.findByRole("option", { name: "Max" });
  await screen.findByRole("option", { name: "Question fréquente ? (11)" });
}
async function search() {
  fireEvent.click(button("Lancer la recherche"));
  return screen.findByRole("region", { name: "Étapes de la recherche" });
}

describe("Essais › Mémoire", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(queryRAGDetailed).mockReset().mockImplementation(answer);
    vi.mocked(rewriteRAGQuery).mockReset().mockImplementation(async (question) => `${question} (réécrite)`);
    resetFakeAdminClient([{ key: "ava_gameplay_settings", environment_id: TEST_ENVIRONMENT, value: { ...getDefaultGameplaySettings(), RAG_TOP_K: 4, RAG_RETRIEVE_K: 12, RAG_MATCH_THRESHOLD: 0.45, RAG_RERANK_MODEL: "rerank-2.5", RAG_QUERY_REWRITE_ENABLED: true, RAG_RERANK_TRUNCATION: false } }]);
    setFakeTable("characters", [{ id: "ava-id", name: "Ava" }, { id: "max-id", name: "Max" }]);
    setFakeAnswer("rag-question-corpus", corpus);
  });

  it("opens with the values of the game, without a search or a write", async () => {
    await open();
    expect(field("Personnage")).toHaveDisplayValue("Max");
    expect(field("Souvenirs examinés")).toHaveValue(12);
    expect(field("Souvenirs gardés")).toHaveValue(4);
    expect(screen.getByText(/Chaque recherche est un appel payant/)).toBeInTheDocument();
    expect(queryRAGDetailed).not.toHaveBeenCalled();
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
    fireEvent.click(button("Reprendre les valeurs du jeu"));
    expect(field("Ressemblance minimale")).toHaveValue(0.45);
    expect(field("Réécrire la question")).toBeChecked();
    expect(field("Couper les textes trop longs")).not.toBeChecked();
    expect(field("Modèle de tri")).toHaveDisplayValue(/rerank-2\.5 /);
  });

  it("searches with what is on the page, and the result keeps the question it was asked", async () => {
    await open();
    type("Question", "Première question ?");
    const steps = await search();
    expect(vi.mocked(queryRAGDetailed).mock.calls[0]).toMatchObject(["Première question ?", "", 4, 0.3, { characterId: "max-id", rerank: true, retrieveK: 12, rerankModel: "rerank-2.5" }]);
    type("Question", "Seconde question ?");
    choose("Personnage", "Ava");
    expect(steps).toHaveTextContent("Max · « Première question ? »");
    expect(steps).toHaveTextContent("4 examinés, 3 gardés");
    expect(steps).toHaveTextContent("640 ms");
  });

  it("allows three memories, and shows the text they give", async () => {
    await open();
    await search();
    const found = screen.getByRole("region", { name: "Souvenirs trouvés" });
    const boxes = within(found).getAllByRole("checkbox");
    expect(boxes.map((box) => (box as HTMLInputElement).checked)).toEqual([true, true, false, true]);
    expect(boxes[2]).toBeDisabled();
    fireEvent.click(boxes[0]);
    fireEvent.click(boxes[2]);
    const text = screen.getByLabelText("Texte envoyé");
    expect(text).toHaveTextContent("Souvenir de test 3");
    expect(text).not.toHaveTextContent("Souvenir de test 1");
  });

  it("says when the copy is refused", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValueOnce(new Error("refus")).mockResolvedValue(undefined) } });
    await open();
    await search();
    fireEvent.click(button("Copier"));
    expect(await screen.findByText(/La copie a été refusée/)).toBeInTheDocument();
    fireEvent.click(button("Copier"));
    expect(await screen.findByText("Texte copié.")).toBeInTheDocument();
  });

  it("compares three variants and rewrites the question of now, not an earlier one", async () => {
    await open();
    fireEvent.click(field("Réécrire la question"));
    type("Question", "Première question ?");
    await search();
    type("Question", "Seconde question ?");
    fireEvent.click(button("Comparer 3 variantes"));
    const table = await screen.findByRole("region", { name: "Comparaison de 3 variantes" });
    expect(table).toHaveTextContent("« Seconde question ? »");
    const calls = vi.mocked(queryRAGDetailed).mock.calls.slice(1);
    expect(calls.map((call) => [call[4]?.rerank, call[4]?.rerankModel, call[4]?.rewrittenQuery])).toEqual([
      [true, "rerank-2.5", "Seconde question ? (réécrite)"], [true, "rerank-2.5-lite", "Seconde question ? (réécrite)"], [false, "rerank-2.5", "Seconde question ? (réécrite)"],
    ]);
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(table).toHaveTextContent("Une seule mesure par variante");
  });

  it("uses a frequent question, and asks the server for a new analysis only on demand", async () => {
    await open();
    choose("Choisir une question", "Question fréquente ? (11)");
    expect(field("Question")).toHaveValue("Question fréquente ?");
    expect(screen.getByText("Épinglée depuis Parties")).toBeInTheDocument();
    expect(screen.getByText(/tirées de 214 questions et 52 parties/)).toBeInTheDocument();
    setFakeAnswer("rag-question-corpus", { ...corpus, processing: true });
    fireEvent.click(button("Refaire l’analyse"));
    expect(await screen.findByText("Analyse en cours sur le serveur…")).toBeInTheDocument();
    expect(button("Refaire l’analyse")).toBeDisabled();
  });

  it("says what failed: game settings, characters, questions, sorting and search", async () => {
    failFake("characters");
    failFake("rag-question-corpus", "corpus en panne");
    failFakeReads(() => true);
    renderAdmin(<MemoryTrialsPage />);
    expect(await screen.findByText(/Les réglages du jeu ne se lisent pas/)).toBeInTheDocument();
    failFakeReads(() => false);
    fireEvent.click(button("Réessayer"));
    expect(await screen.findByText(/Les personnages ne se lisent pas/)).toBeInTheDocument();
    expect(await screen.findByText(/corpus en panne/)).toBeInTheDocument();
    expect(button("Lancer la recherche")).toBeDisabled();
  });

  it("keeps the order of resemblance when sorting fails, and shows no memories when the search fails", async () => {
    await open();
    vi.mocked(queryRAGDetailed).mockImplementationOnce(async (...asked) => ({ ...await answer(...asked), rerankUsed: false, rerankError: "service occupé" }));
    expect(await search()).toHaveTextContent("Le tri a échoué : service occupé");
    vi.mocked(queryRAGDetailed).mockImplementationOnce(async (...asked) => ({ ...await answer(...asked), matches: [], retrievalMatches: [], error: "délai dépassé" }));
    fireEvent.click(button("Lancer la recherche"));
    expect(await screen.findByText("La recherche a échoué : délai dépassé")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Souvenirs trouvés" })).toBeNull();
    vi.mocked(queryRAGDetailed).mockRejectedValueOnce(new Error("réseau coupé"));
    fireEvent.click(button("Lancer la recherche"));
    await waitFor(() => expect(screen.getByText("L’essai n’a pas abouti : réseau coupé")).toBeInTheDocument());
  });
});
