import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LLMConfigTab from "@/components/LLMConfigTab";
import { getLLMSettings, saveLLMSettingsLocal } from "@/services/settingsService";
import { failFakeReads, fakeDeletions, fakeRow, fakeWrites, onNextFakeWrite, setFakeRow } from "@/test/fakeAdminSettings";
import { fakeOtherWrites, resetFakeAdminClient } from "@/test/fakeAdminClient";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { MODELS, TOO_SLOW_TO_SPEAK } from "./ModelParts";
import ModelsPage from "./ModelsPage";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), message: vi.fn() } }));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const KEY = "ava_llm_settings";
const LUNA = "openai/gpt-5.6-luna";
const OTHER = "anthropic/claude-sonnet-4";
const stored = {
  LLM_MODEL: LUNA, LLM_MODEL_GM: LUNA, LLM_TEMPERATURE: 0.8, LLM_MAX_TOKENS: 420, LLM_TOP_P: 0.9, LLM_GM_TEMPERATURE: 0.2, LLM_MAX_TOKENS_GM: 1600,
  LLM_REASONING: {}, LLM_CHARACTER_PROVIDER: null,
};
const row = () => fakeRow(KEY, TEST_ENVIRONMENT) as Record<string, unknown>;
const open = async () => {
  renderAdmin(<ModelsPage />);
  await screen.findByRole("combobox", { name: /Modèle des personnages/ });
  openFolds();
};
const fold = (title: RegExp) => screen.getAllByText(title).map((node) => node.closest("details")).find(Boolean) as HTMLElement;

const { toast } = await import("sonner");

describe("Modèles, nouvel admin", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient([{ key: KEY, environment_id: TEST_ENVIRONMENT, value: stored }]);
  });
  afterEach(cleanup);

  it("montre chaque réglage des modèles et les réglages sans écran, sans rien écrire", async () => {
    setFakeRow(KEY, TEST_ENVIRONMENT, { LLM_MODEL: "ancien/modele-retire", LLM_MAX_TOKENS: 420 });
    await open();
    await waitFor(() => expect(within(screen.getByTestId("hidden-settings")).queryByText("…")).toBeNull());
    const memory = /^modeles-(index|tri|variante|seuil|recherche|candidats|gardes)/;
    expect(missingSettings("modeles", screen.getByTestId("models-page"), (id) => memory.test(id))).toEqual([]);
    expect(within(screen.getByTestId("models-page")).getAllByRole("alert").map((node) => node.textContent).join(" ")).toMatch(/Rien n’est réécrit/);
    expect(fakeWrites()).toEqual([]);
    expect(fakeDeletions()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
    expect(row()).toEqual({ LLM_MODEL: "ancien/modele-retire", LLM_MAX_TOKENS: 420 });
  });

  it("garde chaque fait des treize fiches de l'admin actuel", async () => {
    await open();
    const list = screen.getByRole("region", { name: "Comparer les modèles" });
    expect(MODELS).toHaveLength(13);
    for (const model of MODELS) {
      const line = within(list).getByRole("listitem", { name: model.label });
      for (const text of [model.id, model.description, model.costInput, model.costOutput, ...model.pros, ...model.cons]) expect(line).toHaveTextContent(text);
    }
    fireEvent.change(within(list).getByRole("searchbox"), { target: { value: "mistral" } });
    expect(within(list).getByRole("status")).toHaveTextContent("1 modèle");
  });

  it("enregistre le même objet que l'admin actuel", async () => {
    await open();
    fireEvent.change(screen.getByRole("combobox", { name: /Modèle des personnages/ }), { target: { value: OTHER } });
    fireEvent.click(screen.getByRole("switch", { name: /hébergeur/ }));
    expect(await saveBar()).toHaveTextContent("Réglages LLM");
    // The draft does not reach the copy the game reads in this browser.
    expect(getLLMSettings().LLM_MODEL).toBe(LUNA);
    await saveFromBar();
    const mine = row();
    expect(mine).toMatchObject({ LLM_MODEL: OTHER, LLM_MODEL_GM: LUNA, LLM_CHARACTER_PROVIDER: { sort: "latency" } });

    cleanup();
    localStorage.clear();
    resetFakeAdminClient([{ key: KEY, environment_id: TEST_ENVIRONMENT, value: stored }]);
    renderAdmin(<LLMConfigTab readOnlyLoad />);
    await screen.findByText("Configuration LLM");
    const { saveLLMSettingsToDB } = await import("@/services/settingsService");
    await saveLLMSettingsToDB(saveLLMSettingsLocal({ LLM_MODEL: OTHER, LLM_CHARACTER_PROVIDER: { sort: "latency" } }));
    expect(mine).toEqual(row());
  });

  it("garde ce qu'une autre personne a changé ailleurs, et s'arrête d'abord si c'est le même réglage", async () => {
    await open();
    setFakeRow(KEY, TEST_ENVIRONMENT, { ...stored, LLM_TEMPERATURE: 1.1 });
    fireEvent.change(screen.getByRole("combobox", { name: /Modèle des personnages/ }), { target: { value: OTHER } });
    await saveFromBar();
    expect(row()).toMatchObject({ LLM_MODEL: OTHER, LLM_TEMPERATURE: 1.1 });

    setFakeRow(KEY, TEST_ENVIRONMENT, { ...stored, LLM_MODEL: "x-ai/grok-4" });
    fireEvent.change(screen.getByRole("combobox", { name: /Modèle des personnages/ }), { target: { value: LUNA } });
    const save = async () => fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/a changé entre-temps .*maintenant : .*Grok 4/)));
    expect(row().LLM_MODEL).toBe("x-ai/grok-4");
    expect(await saveBar()).toBeInTheDocument();
    await save();
    await waitFor(() => expect(row().LLM_MODEL).toBe(LUNA));
  });

  it("garde le brouillon quand l'enregistrement est refusé", async () => {
    await open();
    fireEvent.change(screen.getByRole("combobox", { name: /Modèle du maître|analyse/i }), { target: { value: OTHER } });
    onNextFakeWrite(() => { throw new Error("écriture refusée"); });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(row().LLM_MODEL_GM).toBe(LUNA));
    expect(await saveBar()).toBeInTheDocument();
  });

  it("refuse un identifiant hors liste et n'offre pas le modèle trop lent aux personnages", async () => {
    await open();
    const zone = fold(/^Les personnages : modèle et réglages/).parentElement!;
    const [text] = within(zone).getAllByPlaceholderText("service/nom-du-modele");
    fireEvent.change(text, { target: { value: "inconnu/modele" } });
    fireEvent.submit(text);
    expect(screen.queryByTestId("unsaved-bar")).toBeNull();
    fireEvent.change(text, { target: { value: ` ${OTHER} ` } });
    fireEvent.submit(text);
    expect(screen.getByRole("combobox", { name: /Modèle des personnages/ })).toHaveValue(OTHER);
    // The rule is the one of the game: these models, and only these, are replaced when they speak.
    const replaced = MODELS.filter(({ id }) => {
      localStorage.clear();
      return saveLLMSettingsLocal({ LLM_MODEL: id }).LLM_MODEL !== id;
    }).map(({ id }) => id);
    expect(replaced).toEqual(TOO_SLOW_TO_SPEAK);
  });

  it("allume puis éteint la réflexion sans laisser de changement", async () => {
    await open();
    const [first] = screen.getAllByRole("switch", { name: /Réfléchir avant de répondre/ });
    fireEvent.click(first);
    expect(await saveBar()).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("switch", { name: /Réfléchir avant de répondre/ })[0]);
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  });

  it("demande avant de remettre les valeurs par défaut, avec avant et après relus", async () => {
    resetFakeAdminClient([{ key: KEY, environment_id: TEST_ENVIRONMENT, value: stored }, { key: KEY, environment_id: "prod", value: { ...stored, LLM_TEMPERATURE: 0.5 } }]);
    await open();
    setFakeRow(KEY, TEST_ENVIRONMENT, { ...stored, LLM_TEMPERATURE: 1.4 });
    const ask = () => fireEvent.click(screen.getByRole("button", { name: /Valeurs par défaut \(/ }));
    ask();
    const question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent(/1,4/);
    expect(question).toHaveTextContent(/0,5/);
    expect(fakeDeletions()).toEqual([]);
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(fakeDeletions()).toEqual([]);
    ask();
    const again = await screen.findByRole("alertdialog");
    fireEvent.click(within(again).getAllByRole("button").find((button) => button.textContent !== "Annuler")!);
    await waitFor(() => expect(fakeDeletions()).toHaveLength(1));
    await waitFor(() => expect(screen.getByLabelText("Réglages en cours, au format brut")).toHaveTextContent('"LLM_TEMPERATURE": 0.5'));
  });

  it("dit qu'une lecture a échoué au lieu de montrer un modèle", async () => {
    failFakeReads(() => true);
    await open();
    await waitFor(() => expect(screen.getAllByRole("alert").map((node) => node.textContent).join(" ")).toMatch(/Réglages non lus/));
    expect(within(screen.getByTestId("models-page")).getAllByText("Non lu").length).toBeGreaterThan(2);
    expect(screen.queryByText(/^Actif/)).toBeNull();
    expect(screen.queryByText("ce qui est enregistré")).toBeNull();
    expect(screen.getByText("Personnages : non lu")).toBeInTheDocument();
  });

  it("dit d'où vient chaque réglage sans écran, avec la valeur que le jeu lit", async () => {
    setFakeRow("ava_questionnaire_followup_settings", "prod", { timeoutMs: 7000 });
    setFakeRow("ava_speech_performance", TEST_ENVIRONMENT, { gradiumTagsEnabled: true });
    await open();
    const zone = screen.getByTestId("hidden-settings");
    await waitFor(() => expect(zone).toHaveTextContent(/7\D?000 ms/));
    expect(zone).toHaveTextContent("Enregistré en production");
    expect(zone).toHaveTextContent("Valeur du code, jamais enregistrée");
    // The code always turns it off, whatever is saved.
    expect(within(zone).getByText(/Balises d.émotion pour Gradium/).closest(".adm2-row")).toHaveTextContent("Non");
    expect(within(zone).queryAllByRole("textbox")).toEqual([]);
    expect(within(zone).queryAllByRole("switch")).toEqual([]);
    // The copy the game reads in this browser is put back as it was.
    expect(Object.keys(localStorage).filter((key) => /speech_performance|followup/.test(key))).toEqual([]);
  });
});
