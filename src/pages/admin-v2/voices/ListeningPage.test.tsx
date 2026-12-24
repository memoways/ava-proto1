import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeOtherWrites, resetFakeAdminClient } from "@/test/fakeAdminClient";
import { failFakeReads, fakeDeletions, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { DEFAULT_STT_DICTIONARY_TERMS, resetSTTDictionaryCache, saveDictionaryToDB, STT_DICTIONARY_KEY, textToTerms } from "@/services/stt/dictionary";
import { DEFAULT_STT_PROVIDER_SETTINGS, resetSTTProviderSettingsCache, saveSTTProviderSettings } from "@/services/stt/providerSettings";
import { resetSTTSettingsCache, saveSTTSettingsToDB, STT_STORAGE_KEY } from "@/services/stt/settings";
import ListeningPage from "./ListeningPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
const server = vi.hoisted(() => ({ configured: { deepgram: true, openai_whisper: true, assemblyai: false, gradium: true } as Record<string, boolean> | null }));
vi.mock("@/services/gameAuth", async (original) => ({
  ...(await original<typeof import("@/services/gameAuth")>()),
  authenticatedFunctionFetch: vi.fn(async () => {
    if (!server.configured) throw new Error("panne");
    return { ok: true, json: async () => ({ configured: server.configured }) };
  }),
}));

const E = TEST_ENVIRONMENT;
const PROVIDERS = "ava_stt_provider_settings";
const clearCopies = () => {
  localStorage.clear();
  sessionStorage.clear();
  resetSTTDictionaryCache();
  resetSTTProviderSettingsCache();
  resetSTTSettingsCache();
};
const open = async () => {
  renderAdmin(<ListeningPage />);
  await screen.findByLabelText("Noms à bien reconnaître");
  await screen.findByRole("group", { name: "Réglages du service" });
  openFolds();
};
const card = (name: string) => screen.getByRole("region", { name });

describe("Écoute, nouvel admin", () => {
  beforeEach(() => { clearCopies(); resetFakeAdminClient([]); server.configured = { deepgram: true, openai_whisper: true, assemblyai: false, gradium: true }; });
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    await open();
    for (const [name, id] of [["Deepgram", "deepgram"], ["OpenAI Whisper", "whisper"], ["AssemblyAI", "assemblyai"]]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(missingSettings("voix", screen.getByTestId("listening-page"), (setting) => !setting.startsWith("voix-stt") || (/deepgram|whisper|assemblyai/.test(setting) && !setting.includes(id)))).toEqual([]);
    }
    fireEvent.click(screen.getByRole("button", { name: "Voir les réglages de Gradium" }));
    expect(card("Réglages de Gradium")).toHaveTextContent("Aucun réglage pour ce service");
    expect([fakeWrites(), fakeDeletions(), fakeOtherWrites()]).toEqual([[], [], []]);
  });

  it("choisit un service comme l'admin actuel, avec un avis s'il n'est pas configuré", async () => {
    await open();
    await waitFor(() => expect(card("AssemblyAI")).toHaveTextContent("Non configurée"));
    expect(card("Deepgram")).toHaveTextContent("Actif");
    fireEvent.click(screen.getByRole("button", { name: "Activer AssemblyAI" }));
    expect(card("AssemblyAI")).toHaveTextContent("les joueurs risquent de ne pas être entendus");
    fireEvent.click(screen.getByRole("button", { name: "Activer Gradium" }));
    expect(card("Gradium")).toHaveTextContent("Choisi, à enregistrer");
    expect(fakeWrites()).toEqual([]);
    fireEvent.click(within(await saveBar()).getByText("Voir le changement"));
    expect(await saveBar()).toHaveTextContent("Deepgram → devient Gradium");
    await saveFromBar();
    expect(card("Gradium")).toHaveTextContent("Actif");
    const mine = fakeRow(STT_STORAGE_KEY, E);
    resetFakeAdminClient([]);
    await saveSTTSettingsToDB({ activeProvider: "gradium" });
    expect(mine).toEqual(fakeRow(STT_STORAGE_KEY, E));
  });

  it("enregistre le dictionnaire comme l'admin actuel et dit ce qui ne sera pas gardé", async () => {
    await open();
    const typed = "Max\n max \n\nEmma\nLe Phare";
    fireEvent.change(screen.getByLabelText("Noms à bien reconnaître"), { target: { value: typed } });
    expect(card("Dictionnaire")).toHaveTextContent("3 sur 100. 1 nom ne sera pas gardé");
    await saveFromBar();
    const mine = fakeRow(STT_DICTIONARY_KEY, E);
    resetFakeAdminClient([]);
    await saveDictionaryToDB({ terms: textToTerms(typed) });
    expect(mine).toEqual(fakeRow(STT_DICTIONARY_KEY, E));
    expect(mine).toEqual({ terms: ["Max", "Emma", "Le Phare"] });
    fireEvent.click(screen.getByRole("button", { name: "Réinitialiser aux valeurs par défaut" }));
    expect(screen.getByLabelText("Noms à bien reconnaître")).toHaveValue(DEFAULT_STT_DICTIONARY_TERMS.join("\n"));
    expect(fakeWrites()).toHaveLength(1);
  });

  it("enregistre les réglages d'un service comme l'admin actuel, garde ceux d'une autre personne", async () => {
    setFakeRow(PROVIDERS, E, structuredClone(DEFAULT_STT_PROVIDER_SETTINGS));
    await open();
    setFakeRow(PROVIDERS, E, { ...DEFAULT_STT_PROVIDER_SETTINGS, openai_whisper: { model: "gpt-4o-transcribe", temperature: 0.2 } });
    fireEvent.click(screen.getByLabelText("Garder les « euh »"));
    fireEvent.click(screen.getByRole("button", { name: "AssemblyAI" }));
    openFolds();
    const silence = screen.getByLabelText("Silence minimal en fin de phrase");
    // « 9 » on the way to « 900 » stays as typed, and never goes under the limit in the draft.
    fireEvent.change(silence, { target: { value: "9" } });
    expect(silence).toHaveValue(9);
    fireEvent.change(silence, { target: { value: "900" } });
    fireEvent.click(screen.getByRole("button", { name: "Deepgram (modifié)" }));
    expect(screen.getByLabelText("Garder les « euh »")).toBeChecked();
    await saveFromBar();
    const mine = fakeRow(PROVIDERS, E);
    clearCopies();
    resetFakeAdminClient([{ key: PROVIDERS, environment_id: E, value: { ...DEFAULT_STT_PROVIDER_SETTINGS, openai_whisper: { model: "gpt-4o-transcribe", temperature: 0.2 } } }]);
    const { loadSTTProviderSettingsFromDB } = await import("@/services/stt/providerSettings");
    await loadSTTProviderSettingsFromDB();
    await saveSTTProviderSettings("deepgram", { ...DEFAULT_STT_PROVIDER_SETTINGS.deepgram, fillerWords: true });
    await saveSTTProviderSettings("assemblyai", { ...DEFAULT_STT_PROVIDER_SETTINGS.assemblyai, minEndOfTurnSilenceWhenConfident: 900 });
    expect(mine).toEqual(fakeRow(PROVIDERS, E));
  });

  it("garde un nombre dans ses limites", async () => {
    await open();
    const silence = screen.getByLabelText("Silence qui termine un segment");
    fireEvent.change(silence, { target: { value: "9000" } });
    fireEvent.blur(silence);
    expect(silence).toHaveValue(2000);
    fireEvent.change(silence, { target: { value: "" } });
    fireEvent.blur(silence);
    expect(silence).toHaveValue(2000);
  });

  it("dit ce que devient le service avant d'effacer le choix : celui de la production", async () => {
    setFakeRow(STT_STORAGE_KEY, "prod", { activeProvider: "openai_whisper" });
    setFakeRow(STT_STORAGE_KEY, E, { activeProvider: "gradium" });
    await open();
    expect(card("Gradium")).toHaveTextContent("Actif");
    fireEvent.click(screen.getByRole("button", { name: /Valeurs par défaut \(service/ }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Service qui écoute le joueur : Gradium → OpenAI Whisper");
    expect(fakeDeletions()).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Revenir aux valeurs par défaut" }));
    await waitFor(() => expect(card("OpenAI Whisper")).toHaveTextContent("Actif"));
    expect(fakeRow(STT_STORAGE_KEY, E)).toBeFalsy();
  });

  it("dit ce qui n'est pas lu, sans valeur à la place", async () => {
    failFakeReads(() => true);
    renderAdmin(<ListeningPage />);
    await waitFor(() => expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3));
    expect(screen.queryByText("Actif")).toBeNull();
    expect(screen.queryByLabelText("Noms à bien reconnaître")).toBeNull();
    expect(screen.getByRole("button", { name: "Activer Gradium" })).toBeDisabled();
  });

  it("dit que les connexions ne sont pas vérifiées, puis les revérifie", async () => {
    server.configured = null;
    await open();
    expect(await screen.findByText("Impossible de vérifier les connexions des services d’écoute.")).toBeInTheDocument();
    expect(card("Deepgram")).toHaveTextContent("Non vérifiée");
    server.configured = { deepgram: true, openai_whisper: true, assemblyai: true, gradium: true };
    fireEvent.click(screen.getByRole("button", { name: "Vérifier les connexions" }));
    await waitFor(() => expect(card("Deepgram")).toHaveTextContent("Configurée"));
    expect(screen.queryByText("Impossible de vérifier les connexions des services d’écoute.")).toBeNull();
  });
});
