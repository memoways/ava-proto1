import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { missingSettings, renderAdmin, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { applyFakeWrites, failFake, fakeOtherWrites, fakeTable, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
// Nothing here may reach a paid model or Notion.
const paid = vi.hoisted(() => ({ play: vi.fn(), judge: vi.fn(), sync: vi.fn(), store: vi.fn(), beforeCreate: vi.fn() }));
vi.mock("@/services/evalJudgePipeline", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/services/evalJudgePipeline")>(), runIsolatedEvalTurn: paid.play, judgeIsolatedEvalTurn: paid.judge,
}));
vi.mock("@/services/evalJudgeStore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/evalJudgeStore")>();
  return {
    ...actual, syncEvalItemsFromNotion: paid.sync, insertEvalResult: paid.store,
    createEvalRun: async (input: Parameters<typeof actual.createEvalRun>[0]) => { await paid.beforeCreate(); return actual.createEvalRun(input); },
  };
});

import { DEFAULT_SCORE_WEIGHTS } from "@/services/evalJudgeScoring";
import ScoringPage from "./ScoringPage";
import { plain } from "./scoringWords";

const ID = "0123456789abcdef0123456789abcdef";
const OTHER = "fedcba9876543210fedcba9876543210";
const WEIGHTS = "ava_eval_score_weights";
const BASE = "ava_eval_notion_database_id";
const item = (n: number, more = {}) => ({
  id: `q${n}`, notion_page_id: `n${n}`, question: `Question inventée ${n}`, gold_answer: "Réponse visée inventée", must_include: "un doute", must_not: "un nom", tone: "retenu", max_length: 2,
  category: "factuel", active: true, character_name: n > 4 ? "Emma" : "Max", judge_notes: "", sort_order: n, synced_at: "2026-12-01T10:00:00Z", created_at: "2026-12-01", updated_at: "2026-12-01", ...more,
});
const config = (label: string, factor: string) => ({
  label, factor, model: "modele-a", temperature: 0.8, topP: 0.9, maxTokens: 200, ragTopK: 5, ragRetrieveK: 15, ragRerank: false, ragThreshold: 0.3, ragRerankModel: "rerank-2.5-lite", ragRerankTruncation: true, promptVariant: "legacy",
});
const CONFIGS = [config("Avant", "baseline"), config("Après", "candidate")];
const run = (id: string, status: string, day: string, more = {}) => ({
  id, status, created_by: null, baseline: { scoreWeights: DEFAULT_SCORE_WEIGHTS, corpus: { databaseId: ID, items: 6, syncedAt: "2026-12-01T10:00:00Z" } }, ofat_config: { configs: CONFIGS, mode: "compare", characterFilter: "all" },
  judge_model: "juge-invente", repeats: 1, estimated_turns: 12, estimated_cost_usd: 0.1, total_turns: 12, current_index: 12, error_message: null, created_at: `2026-12-${day}T10:00:00Z`, updated_at: `2026-12-${day}T10:20:00Z`, ...more,
});
const judged = (value: number) => ({ gold_fidelity: value, must_include: value, must_not: value, tone: value, length_ok: true, character_voice: value, rationale: "Remarque inventée" });
const result = (runId: string, label: string, n: number, value: number | null) => ({
  id: `${runId}-${label}-${n}`, run_id: runId, item_id: `q${n}`, config_label: label, factor: label === "Avant" ? "baseline" : "candidate", model: "modele-a", repeat_index: 1,
  max_response: `Réponse ${runId} ${label} ${n}`, judge_json: value === null ? null : judged(value), overall_score: value, latencies: { total_ms: 1000 }, error_message: value === null ? "Juge muet" : null, created_at: "2026-12-10",
});
const step = (name: RegExp) => fireEvent.click(within(screen.getByRole("navigation", { name: "Étapes" })).getByRole("button", { name }));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const open = async () => {
  const view = renderAdmin(<ScoringPage />, "/admin/qualite/llm-as-judge");
  await screen.findByRole("navigation", { name: "Étapes" });
  return view;
};
const answerDialog = async (name: string) => {
  const dialog = await screen.findByRole("alertdialog");
  const text = dialog.textContent ?? "";
  fireEvent.click(within(dialog).getByRole("button", { name }));
  return text;
};

describe("ScoringPage", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient([{ key: BASE, environment_id: TEST_ENVIRONMENT, value: { id: ID } }, { key: WEIGHTS, environment_id: TEST_ENVIRONMENT, value: DEFAULT_SCORE_WEIGHTS }]);
    setFakeTable("eval_items", [1, 2, 3, 4, 5, 6].map((n) => item(n)));
    setFakeTable("eval_runs", [run("r1", "done", "10"), run("r2", "paused", "08")]);
    setFakeTable("eval_results", [...[1, 2, 3, 4, 5].flatMap((n) => [result("r1", "Avant", n, 3), result("r1", "Après", n, 4)]), result("r1", "Après", 6, null), result("r2", "Avant", 1, 2)]);
    paid.beforeCreate.mockReset().mockResolvedValue(undefined);
    paid.play.mockReset().mockResolvedValue({ maxResponse: "Réponse jouée", latencyMs: 10 });
    paid.judge.mockReset().mockResolvedValue(judged(4));
    paid.sync.mockReset().mockResolvedValue({ items_upserted: 6, pages_seen: 6, skipped_empty_title: 0 });
    paid.store.mockReset().mockImplementation(async (input: { runId: string; item: { id: string }; config: { label: string; factor: string }; repeatIndex: number; judge: unknown }) => ({
      ...result(input.runId, input.config.label, 1, 4), id: `${input.config.label}-${input.item.id}-${input.repeatIndex}`, item_id: input.item.id, repeat_index: input.repeatIndex,
    }));
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("shows the twelve settings and writes nothing on opening", async () => {
    await open();
    const page = screen.getByTestId("scoring-page");
    step(/Vérifier/);
    const missing = new Set(missingSettings("traces", page));
    step(/Régler la grille/);
    expect(missingSettings("traces", page).filter((id) => missing.has(id))).toEqual([]);
    expect(within(page).getAllByRole("slider")).toHaveLength(11);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
    expect(paid.play).not.toHaveBeenCalled();
  });

  it("opens on the last finished test and says on how many answers", async () => {
    await open();
    const results = await screen.findByTestId("scoring-results");
    await within(results).findByText(/10 réponses notées sur 12 tours prévus/);
    expect(results.textContent).toContain("1 réponse sans note, hors des moyennes");
    expect(within(results).getAllByText("sur 5 réponses")).toHaveLength(2);
    expect(results.textContent).toContain(ID);
    expect(within(results).getByRole("region", { name: "Configurations de ce test" }).textContent).toContain("modele-a");
    fireEvent.click(button("Détail : Après"));
    expect(screen.getByRole("region", { name: "Réponses de Après" }).textContent).toContain("Réponse r1 Après 1");
    expect(screen.getByRole("region", { name: "Réponses de Après" }).textContent).toContain("Juge muet");
  });

  it("saves the changed weight only, and keeps the one of a colleague", async () => {
    await open();
    step(/Régler la grille/);
    fireEvent.change(screen.getByRole("slider", { name: "Poids : ton" }), { target: { value: "4.5" } });
    step(/Lire les résultats/);
    expect((await screen.findByTestId("scoring-results")).textContent).toContain("pas encore enregistrée");
    setFakeRow(WEIGHTS, TEST_ENVIRONMENT, { ...DEFAULT_SCORE_WEIGHTS, length: 0.5 });
    await saveFromBar();
    expect(fakeRow(WEIGHTS, TEST_ENVIRONMENT)).toEqual({ ...DEFAULT_SCORE_WEIGHTS, tone: 4.5, length: 0.5 });
    step(/Régler la grille/);
    expect((screen.getByRole("slider", { name: "Poids : longueur" }) as HTMLInputElement).value).toBe("0.5");
  });

  it("refuses an identifier that is not one, and saves the same object as the current screen", async () => {
    await open();
    step(/Vérifier/);
    const field = screen.getByRole("textbox", { name: "Base Notion des questions" });
    fireEvent.change(field, { target: { value: "pas-un-id" } });
    expect(screen.getByRole("alert").textContent).toContain("32 caractères");
    expect((button("Importer depuis Notion") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field, { target: { value: "fedcba98-7654-3210-fedc-ba9876543210" } });
    fireEvent.click(button("Enregistrer l’ID"));
    await waitFor(() => expect(fakeRow(BASE, TEST_ENVIRONMENT)).toEqual({ id: OTHER }));
    expect(paid.sync).not.toHaveBeenCalled();
  });

  it("asks before replacing the questions of every environment", async () => {
    await open();
    step(/Vérifier/);
    fireEvent.click(button("Importer depuis Notion"));
    expect(await answerDialog("Annuler")).toContain("production comprise");
    expect(paid.sync).not.toHaveBeenCalled();
    fireEvent.click(button("Importer depuis Notion"));
    await answerDialog("Importer");
    await waitFor(() => expect(paid.sync).toHaveBeenCalledWith(ID));
  });

  it("names what was saved when the import then fails", async () => {
    const error = vi.spyOn(toast, "error");
    paid.sync.mockRejectedValue(new Error("Notion muet"));
    await open();
    step(/Vérifier/);
    fireEvent.change(screen.getByRole("textbox", { name: "Base Notion des questions" }), { target: { value: OTHER } });
    fireEvent.click(button("Importer depuis Notion"));
    await answerDialog("Importer");
    await waitFor(() => expect(error).toHaveBeenCalledWith("ID enregistré, mais import impossible : Notion muet"));
    expect(fakeRow(BASE, TEST_ENVIRONMENT)).toEqual({ id: OTHER });
  });

  it("says the number of paid calls before a test, and plays nothing on a refusal", async () => {
    await open();
    step(/Choisir/);
    fireEvent.click(button("Lancer le test"));
    const text = await answerDialog("Annuler");
    expect(text).toContain("Lancer 36 tours ?");
    expect(text).toContain("108 appels à des modèles payants");
    await waitFor(() => expect((button("Lancer le test") as HTMLButtonElement).disabled).toBe(false));
    expect(paid.play).not.toHaveBeenCalled();
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("counts the questions read again at that moment, and keeps the settings and the corpus with the test", async () => {
    applyFakeWrites("eval_runs", { id: "neuf", created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-20T10:00:00Z", error_message: null });
    await open();
    step(/Choisir/);
    setFakeTable("eval_items", [1, 2, 3, 4, 5].map((n) => item(n)));
    fireEvent.click(button("Lancer le test"));
    expect(await answerDialog("Lancer le test")).toContain("Lancer 30 tours ?");
    await waitFor(() => expect(paid.play).toHaveBeenCalledTimes(30));
    await waitFor(() => expect(fakeTable("eval_runs").find(({ id }) => id === "neuf")?.status).toBe("done"));
    const created = fakeOtherWrites().find(({ op }) => op === "insert")?.value as { baseline: Record<string, unknown>; ofat_config: { configs: unknown[] } };
    expect(created.baseline).toMatchObject({ scoreWeights: DEFAULT_SCORE_WEIGHTS, corpus: { databaseId: ID, items: 5 } });
    expect(created.ofat_config.configs).toHaveLength(2);
  });

  it("asks before resuming, with what is left to play", async () => {
    await open();
    fireEvent.click(button(/^Reprendre le test du/));
    const text = await answerDialog("Annuler");
    expect(text).toContain("encore 11 tours");
    expect(text).toContain("33 appels");
    expect(paid.play).not.toHaveBeenCalled();
  });

  it("does not resume a test finished elsewhere", async () => {
    const error = vi.spyOn(toast, "error");
    await open();
    setFakeTable("eval_runs", [run("r1", "done", "10"), run("r2", "done", "08")]);
    fireEvent.click(button(/^Reprendre le test du/));
    await waitFor(() => expect(error).toHaveBeenCalledWith(expect.stringContaining("Reprise impossible")));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("pauses the test when the page is left", async () => {
    applyFakeWrites("eval_runs", { id: "neuf", created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-20T10:00:00Z", error_message: null });
    paid.play.mockImplementation((_item: unknown, _config: unknown, { signal }: { signal: AbortSignal }) => new Promise((_resolve, reject) => { signal.addEventListener("abort", () => reject(new DOMException("Arrêt", "AbortError"))); }));
    const view = await open();
    step(/Choisir/);
    fireEvent.click(button("Lancer le test"));
    await answerDialog("Lancer le test");
    await screen.findByRole("region", { name: "Test en cours" });
    await waitFor(() => expect(paid.play).toHaveBeenCalled());
    const before = paid.play.mock.calls.length;
    view.unmount();
    await waitFor(() => expect(fakeTable("eval_runs").find(({ id }) => id === "neuf")?.status).toBe("paused"));
    expect(paid.play.mock.calls.length).toBe(before);
  });

  it("plays nothing when the page is left while the test is being created", async () => {
    applyFakeWrites("eval_runs", { id: "neuf", created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-20T10:00:00Z", error_message: null });
    let create = () => {};
    paid.beforeCreate.mockReturnValue(new Promise<void>((resolve) => { create = resolve; }));
    const view = await open();
    step(/Choisir/);
    fireEvent.click(button("Lancer le test"));
    await answerDialog("Lancer le test");
    await waitFor(() => expect(paid.beforeCreate).toHaveBeenCalled());
    view.unmount();
    create();
    await waitFor(() => expect(fakeTable("eval_runs").find(({ id }) => id === "neuf")?.status).toBe("paused"));
    expect(paid.play).not.toHaveBeenCalled();
  });

  it.each([["failed", true], ["paused", true], ["done", false]])("shows the stored error of a %s test: %s", async (status, shown) => {
    setFakeTable("eval_runs", [run("r1", status, "10", { error_message: "Panne inventée" })]);
    await open();
    await screen.findByText(/10 réponses notées/);
    expect(screen.queryByText("Panne inventée") !== null).toBe(shown);
  });

  it("blocks a test without enough questions", async () => {
    setFakeTable("eval_items", [item(1), item(2)]);
    await open();
    step(/Choisir/);
    expect((button("Lancer le test") as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows no figure when the reading fails, then reads again", async () => {
    failFake("eval_items", "base muette");
    renderAdmin(<ScoringPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("base muette");
    expect(screen.queryByRole("navigation", { name: "Étapes" })).toBeNull();
    cleanup();
    resetFakeAdminClient();
    failFakeReads(() => true);
    renderAdmin(<ScoringPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("Lecture impossible");
    failFakeReads(() => false);
    fireEvent.click(button("Réessayer"));
    await screen.findByRole("navigation", { name: "Étapes" });
    expect(screen.getByText("Aucun test lancé pour l’instant.")).toBeTruthy();
  });

  it("says when the results of a test cannot be read", async () => {
    failFake("eval_results", "résultats muets");
    await open();
    expect((await screen.findByRole("alert")).textContent).toContain("résultats muets");
    expect(screen.queryByText("Aucune réponse notée dans ce test.")).toBeNull();
  });

  it("rewrites the service sentences without touching names", () => {
    expect(plain("« modele-2.5 » gagne -0.20 point")).toBe("« modele-2.5 » perd 0,20 point");
  });
});
