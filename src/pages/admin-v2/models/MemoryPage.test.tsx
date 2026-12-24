import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getGameplaySettings, saveGameplaySettingsToDB } from "@/services/settingsService";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import * as ragIndex from "@/services/ragIndexService";
import MemoryPage from "./MemoryPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/gameAuth", async (original) => ({ ...(await original<object>()), getCachedSession: async () => null }));

const KEY = "ava_gameplay_settings";
const state = {
  id: true, active_profile: "voyage-4-realtime", previous_profile: null, provider: "voyage", document_model: "voyage-4-large", query_model: "voyage-4-lite", dimension: 1024, dtype: "float",
  chunking_strategy: "test", total_chunks: 1240, status: "active", last_rebuild_at: "2026-12-01T10:00:00Z",
};
const turns = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `t${i}`, created_at: new Date().toISOString(), t_rag_total_ms: 200 + i, rag_matches_count: i ? 3 : 0 }));
const fetched = vi.fn();
const row = () => fakeRow(KEY, TEST_ENVIRONMENT) as Record<string, unknown>;
const open = async () => {
  renderAdmin(<MemoryPage />);
  await screen.findByText("Recherche et tri des souvenirs");
  openFolds();
};
const change = (name: RegExp, value: string) => fireEvent.change(screen.getAllByRole("slider", { name })[0], { target: { value } });

describe("Mémoire, nouvel admin", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient([{ key: KEY, environment_id: TEST_ENVIRONMENT, value: { RAG_MATCH_THRESHOLD: 0.3, RAG_RETRIEVE_K: 12, RAG_TOP_K: 3 } }]);
    setFakeTable("rag_index_state", [state]);
    setFakeTable("voice_turn_events", turns(10));
    setFakeTable("embeddings", [{ id: "a", embedding_profile: "voyage-4-realtime" }, { id: "b", embedding_profile: "voyage-3-legacy" }, { id: "c", embedding_profile: "voyage-3-legacy" }]);
    fetched.mockReset().mockResolvedValue({ ok: true, json: async () => ({ success: true, profile_embeddings_in_db: 2 }) });
    vi.stubGlobal("fetch", fetched);
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("montre chaque réglage de la mémoire, sans rien écrire", async () => {
    await open();
    const mine = /^modeles-(index-actif|tri|variante|seuil|recherche-double|candidats|gardes)/;
    expect(missingSettings("modeles", screen.getByTestId("memory-page"), (id) => !mine.test(id))).toEqual([]);
    await screen.findByText("Compatible et actif");
    expect(screen.getByRole("region", { name: "Résultats observés en jeu" })).toHaveTextContent(/10 tours/);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
    expect(fetched).not.toHaveBeenCalled();
  });

  it("enregistre le même objet que l'admin actuel et garde le changement d'une autre personne", async () => {
    await open();
    setFakeRow(KEY, TEST_ENVIRONMENT, { ...row(), RAG_RETRIEVE_K: 20 });
    change(/Ressemblance minimum/, "0.45");
    fireEvent.click(screen.getByRole("radio", { name: /Rich v2/ }));
    await saveFromBar();
    const mine = row();
    expect(mine).toMatchObject({ RAG_MATCH_THRESHOLD: 0.45, RAG_RETRIEVE_K: 20, MAX_PROMPT_VARIANT: "rich_v2" });
    await saveGameplaySettingsToDB({ ...getGameplaySettings() });
    expect(mine).toEqual(row());
  });

  it("garde le brouillon quand on change de période, et l'annule sur demande", async () => {
    await open();
    change(/Ressemblance minimum/, "0.5");
    fireEvent.click(screen.getByRole("button", { name: "7 jours" }));
    await waitFor(() => expect(screen.getByRole("region", { name: "Résultats observés en jeu" })).toHaveTextContent(/10 tours/));
    expect(await saveBar()).toBeInTheDocument();
    expect(screen.getByText("Votre brouillon n’affecte pas encore le jeu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Annuler les modifications" }));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  });

  it("demande avant d'activer un index pour tous, avec ce qui est actif maintenant", async () => {
    await open();
    const button = await screen.findByRole("button", { name: "Activer l’index existant Voyage 3 · rollback" });
    setFakeTable("rag_index_state", [{ ...state, active_profile: "openai-legacy" }]);
    fireEvent.click(button);
    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent("production comprise");
    expect(question).toHaveTextContent("« OpenAI · legacy »");
    expect(question).toHaveTextContent("contient 2 textes");
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(fetched).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Activer l’index existant Voyage 3 · rollback" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Activer pour tous" }));
    await waitFor(() => expect(fetched).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetched.mock.calls[0][1].body)).toEqual({ rag_profile: "voyage-3-legacy", activate_existing_profile: true });
  });

  it("dit que construire est payant, et ne lance rien sans état relu", async () => {
    await open();
    const button = await screen.findByRole("button", { name: "Construire et activer OpenAI · legacy" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent("service payant");
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    failFake("rag_index_state");
    fireEvent.click(button);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
  });

  it("dit chaque lecture refusée, sans zéro ni « aucun »", async () => {
    failFake("rag_index_state", "table absente");
    failFake("voice_turn_events", "mesures refusées");
    failFakeReads(() => true);
    await open();
    await waitFor(() => {
      const alerts = screen.getAllByRole("alert").map((node) => node.textContent).join(" ");
      expect(alerts).toMatch(/table absente/);
      expect(alerts).toMatch(/mesures refusées/);
      expect(alerts).toMatch(/Réglages non lus/);
    });
    expect(screen.queryByText("Aucun tour")).toBeNull();
    expect(screen.queryByText("Compatible et actif")).toBeNull();
    expect(screen.queryByText("Actif")).toBeNull();
    expect(screen.queryByText("Réglages des prochains tours")).toBeNull();
    expect(screen.queryByText("ce qui est enregistré")).toBeNull();
    expect(screen.getAllByText("Non lu").length).toBeGreaterThan(2);
  });

  it("ne crie pas « aucun index » quand seule la lecture du tableau de bord est refusée", async () => {
    vi.spyOn(ragIndex, "loadRagIndexDashboardData").mockImplementation(async (period = "30d") => ({ state: null, profileCounts: {}, metrics: ragIndex.summarizeRagRuntimeMetrics([], period), migrationMissing: true }));
    await open();
    expect(await screen.findByText(/État de l’index non lu \(lecture refusée\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Aucun index n’est déclaré actif/)).toBeNull();
  });

  const buildWithLostAnswer = async (server: () => void) => {
    await open();
    const button = await screen.findByRole("button", { name: "Construire et activer OpenAI · legacy" });
    await waitFor(() => expect(button).toBeEnabled());
    fetched.mockImplementation(async () => { server(); throw new TypeError("connexion coupée"); });
    fireEvent.click(button);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Construire et activer" }));
    return within(screen.getByRole("region", { name: "Changer d’index" })).findByRole("alert");
  };

  it("relit l'index quand la réponse d'une construction se perd", async () => {
    expect(await buildWithLostAnswer(() => setFakeTable("rag_index_state", [{ ...state, active_profile: "openai-legacy" }]))).toHaveTextContent(/« OpenAI · legacy » est bien l’index utilisé maintenant/);
    cleanup();
    setFakeTable("rag_index_state", [state]);
    expect(await buildWithLostAnswer(() => {})).toHaveTextContent(/Index utilisé maintenant : « Voyage 4 · temps réel ».*relire l’état avant de recommencer/);
  });

  it("dit « Résultat inconnu » quand l'index ne peut pas être relu non plus", async () => {
    expect(await buildWithLostAnswer(() => failFake("rag_index_state"))).toHaveTextContent(/Résultat inconnu : connexion coupée.*avant de recommencer/);
  });

  it("dit que la recherche échoue quand aucun index n'est déclaré", async () => {
    setFakeTable("rag_index_state", []);
    await open();
    expect(await screen.findByText(/Aucun index n’est déclaré actif/)).toBeInTheDocument();
  });

  it("bloque les réglages du tri quand il est éteint", async () => {
    await open();
    const sort = screen.getByRole("switch", { name: /Trier les souvenirs/ });
    if (sort.getAttribute("aria-checked") === "true" || (sort as HTMLInputElement).checked) fireEvent.click(sort);
    expect(screen.getByRole("combobox", { name: /Modèle qui trie/ })).toBeDisabled();
  });
});
