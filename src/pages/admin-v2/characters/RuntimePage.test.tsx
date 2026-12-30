import { readFileSync } from "node:fs";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CharacterRuntimeSettingsTab from "@/components/CharacterRuntimeSettingsTab";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { applyFakeWrites, failFake, fakeOtherWrites, fakeTable, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { listCharacterRuntimeProfiles, updateCharacterRuntimeActivation, uploadCharacterPortrait } from "@/services/experienceOrchestration";
import RuntimePage from "./RuntimePage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/experienceOrchestration", async (original) => {
  const real = await original<typeof import("@/services/experienceOrchestration")>();
  return {
    ...real, uploadCharacterPortrait: vi.fn(),
    listCharacterRuntimeProfiles: vi.fn(real.listCharacterRuntimeProfiles), updateCharacterRuntimeActivation: vi.fn(real.updateCharacterRuntimeActivation),
  };
});
vi.mock("../gm/ActiveCharacters", () => ({ ActiveCharacters: () => null }));

const PROFILES = "character_runtime_profiles";
const VIDEO = "ava_streaming_avatar_settings";
const SPEECH = "ava_speech_performance";
const SHEET = "ava_character_sheet_compression";
const VOICES = "ava_tts_character_voices";
const live = (key: string) => ["max", "emma"].includes(key);
const profile = (key: string, name: string, over = {}) => ({
  id: `p-${key}`, environment_id: TEST_ENVIRONMENT, character_key: key, display_name: name, enabled: live(key), notion_character_id: `n-${key}`,
  opening_line: `Ici ${name}.`, portrait_url: "https://example.test/portrait.png", tts_provider: "elevenlabs", tts_voice_id: `voix-${key}`,
  prompt_validated: true, rag_validated: true, qualitative_tests_validated: true, knowledge_isolation_validated: true, rugosite: 0, state_profile: null,
  updated_at: "2026-12-20T10:00:00Z", ...over,
});
const axes = (value: number) => ({ combativite: value, initiative: value, lucidite: value, ouverture: value, agitation: value });
const state = { initial: axes(3), min: axes(0), max: axes(5), gmCanEvolve: true, maxStepPerTurn: 1 };
const settings = () => [
  ...["prod", TEST_ENVIRONMENT].map((environment_id) => ({ key: VIDEO, environment_id, value: {
    characterIds: { max: { tavus: { faceId: "visage-max" } }, emma: { nuance: { personaId: "sam" } } },
    characterLinks: { max: { provider: "tavus" }, emma: { provider: "nuance" }, ava: { provider: "none" }, leo: { provider: "none" } },
  } })),
  { key: VOICES, environment_id: "prod", value: { max: { elevenlabs: "voix-max" }, emma: { elevenlabs: "voix-emma" } } },
  { key: SPEECH, environment_id: TEST_ENVIRONMENT, value: { enabled: true, version: "v1", gradiumTagsEnabled: false,
    byCharacter: { emma: { "en colère": { emotion: "angry", delivery: "urgent", speed: 1, pauses: "short", instruction: "" } } } } },
];

function reset(over: Record<string, object> = {}) {
  localStorage.clear();
  resetFakeAdminClient(settings());
  applyFakeWrites(PROFILES);
  setFakeTable(PROFILES, [["ava", "Ava"], ["emma", "Emma"], ["leo", "Léo"], ["max", "Max"]].map(([key, name]) => profile(key, name, over[key])));
  setFakeTable("characters", ["Max", "Emma"].map((name) => ({ id: `n-${name.toLowerCase()}`, name })));
  setFakeTable("character_prompts", ["max", "emma"].map((key) => ({ character_id: `n-${key}`, environment_id: TEST_ENVIRONMENT, prompt: "Texte de test" })));
  setFakeTable("embeddings", ["max", "emma"].map((key) => ({ id: key, character_id: `n-${key}`, content: "Texte de test", metadata: {} })));
}
const page = () => screen.getByTestId("characters-page");
const column = (name: string) => within(screen.getByRole("region", { name }));
const open = async () => { renderAdmin(<RuntimePage />); await screen.findByRole("region", { name: "Max" }); };
const sheet = (name: string) => {
  fireEvent.click(within(screen.getByRole("group", { name: "Affichage" })).getByRole("button", { name: new RegExp(`^${name}`) }));
  return within(page());
};
const choose = (field: HTMLElement, text: string | RegExp) => {
  const option = [...(field as HTMLSelectElement).options].find(({ text: shown }) => (typeof text === "string" ? shown === text : text.test(shown)))!;
  fireEvent.change(field, { target: { value: option.value } });
};
const saved = (key: string) => fakeTable(PROFILES).find((row) => row.character_key === key)!;
const answer = async (name: string) => fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));

describe("Personnages › Réglages, nouvel admin", () => {
  const read = vi.mocked(listCharacterRuntimeProfiles).getMockImplementation()!;
  beforeEach(() => { reset(); vi.mocked(listCharacterRuntimeProfiles).mockImplementation(read); });
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    reset({ emma: { state_profile: state } });
    await open();
    const { settings: all } = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8")) as { settings: Array<{ id: string; sub?: string }> };
    // The list of the Game Master version is a block of its own, with its own test.
    const mine = all.filter(({ id, sub }) => sub === "character-runtime" && id !== "gm-active-characters").map(({ id }) => id);
    expect(mine.length).toBeGreaterThan(10);
    const missing = () => missingSettings("personnages", page(), (id) => !mine.includes(id));
    // Tavus and Nuance settings only show for the character that uses them.
    const views = [missing()];
    for (const name of ["Max", "Emma"]) { sheet(name); views.push(missing()); }
    expect(mine.filter((id) => views.every((view) => view.includes(id)))).toEqual([]);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("présente les quatre personnages dans l'ordre du registre", async () => {
    await open();
    const names = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
    expect(names).toEqual(["Max", "Emma", "Ava", "Léo"]);
  });

  it("laisse préparer Léo, sans pouvoir l'activer, et dit pourquoi", async () => {
    reset({ leo: { portrait_url: null } });
    await open();
    await waitFor(() => expect(column("Léo").getByText(/^Manque : .*Portrait.*Pas encore ouvert dans le jeu\.$/)).toBeInTheDocument());
    expect(column("Léo").getByRole("switch")).toBeDisabled();
    fireEvent.change(column("Léo").getByRole("textbox"), { target: { value: "Bonjour, ici Léo." } });
    await saveFromBar();
    expect(saved("leo")).toMatchObject({ opening_line: "Bonjour, ici Léo.", enabled: false });
  });

  it("laisse régler le tempérament d'Ava comme celui de Max, sans toucher aux autres", async () => {
    await open();
    const before = fakeRow(SPEECH, TEST_ENVIRONMENT) as { pacing?: Record<string, unknown> };
    await sheet("Ava").findByRole("region", { name: "Tempérament vocal en jeu" });
    expect(screen.queryByText(/^Préparé d’avance/)).toBeNull();
    const field = within(screen.getByRole("region", { name: "Tempérament vocal en jeu" })).getAllByRole("combobox")[0] as HTMLSelectElement;
    fireEvent.change(field, { target: { value: String([...field.options].findIndex((option) => !option.selected)) } });
    await saveFromBar();
    const after = fakeRow(SPEECH, TEST_ENVIRONMENT) as { pacing: Record<string, unknown> };
    expect(Object.keys(after.pacing)).toEqual([...Object.keys(before.pacing ?? {}), "ava"]);
    // The version of the row is written by the code at each save.
    expect({ ...after, pacing: null, version: null }).toEqual({ ...before, pacing: null, version: null });
  });

  it("garde fermé un personnage complet que le jeu n'accepte pas encore", async () => {
    reset();
    setFakeTable("characters", ["Max", "Emma", "Léo"].map((name) => ({ id: `n-${name === "Léo" ? "leo" : name.toLowerCase()}`, name })));
    setFakeTable("character_prompts", ["max", "leo"].map((key) => ({ character_id: `n-${key}`, prompt: "Texte" })));
    setFakeTable("embeddings", ["max", "leo"].map((key) => ({ id: key, character_id: `n-${key}`, metadata: {} })));
    setFakeRow(VOICES, "prod", { leo: { elevenlabs: "voix-leo" } });
    await open();
    await waitFor(() => expect(column("Léo").getByText("Pas encore ouvert dans le jeu.")).toBeInTheDocument());
    expect(column("Léo").getByRole("switch")).toBeDisabled();
  });

  it("demande avant de fermer un personnage au public", async () => {
    await open();
    await waitFor(() => expect(column("Emma").getByRole("switch")).toBeEnabled());
    fireEvent.click(column("Emma").getByRole("switch"));
    await answer("Annuler");
    expect(column("Emma").getByRole("switch")).toBeChecked();
    fireEvent.click(column("Emma").getByRole("switch"));
    await answer("Fermer les appels");
    expect(await saveBar()).toHaveTextContent("Personnages actifs");
    await saveFromBar();
    expect(fakeOtherWrites()).toHaveLength(1);
    expect(fakeOtherWrites()[0].value).toMatchObject({ enabled: false });
  });

  it("enregistre le même profil et la même vidéo que l'admin actuel", async () => {
    await open();
    const max = sheet("Max");
    fireEvent.change(max.getByLabelText("Phrase d’accueil, Max"), { target: { value: "Allô ?" } });
    choose(max.getByLabelText("Service vidéo, Max"), /Pas de vidéo/);
    expect(await saveBar()).toHaveTextContent("Profil de Max");
    await saveFromBar();
    const [mine, video] = [fakeOtherWrites()[0].value as Record<string, unknown>, fakeRow(VIDEO, TEST_ENVIRONMENT) as { characterLinks: object }];
    const shared = fakeRow(VIDEO, "prod") as { characterIds: object };
    expect(shared.characterIds).toMatchObject({ max: { tavus: { faceId: "visage-max" } } });
    expect(video.characterLinks).toMatchObject({ max: { provider: "none" }, emma: { provider: "nuance" } });

    cleanup();
    reset();
    renderAdmin(<CharacterRuntimeSettingsTab />);
    const card = within(await screen.findByTestId("character-card-max"));
    fireEvent.change(card.getByLabelText("Accueil de Max"), { target: { value: "Allô ?" } });
    fireEvent.click(card.getByRole("button", { name: "Enregistrer le profil" }));
    await waitFor(() => expect(fakeOtherWrites()).toHaveLength(1));
    const { updated_at: _a, ...current } = fakeOtherWrites()[0].value as Record<string, unknown>;
    const { updated_at: _b, ...next } = mine;
    expect(next).toEqual(current);
  });

  it("garde ce qu'une autre personne a changé entre-temps, dans le profil et dans la vidéo", async () => {
    await open();
    const emma = sheet("Emma");
    setFakeTable(PROFILES, fakeTable(PROFILES).map((row) => (row.character_key === "emma" ? { ...row, rugosite: 2, knowledge_isolation_validated: false } : row)));
    const before = fakeRow(VIDEO, TEST_ENVIRONMENT) as { characterLinks: object };
    setFakeRow(VIDEO, TEST_ENVIRONMENT, { ...before, characterLinks: { ...before.characterLinks, max: { provider: "none" } } });
    fireEvent.change(emma.getByLabelText("Phrase d’accueil, Emma"), { target: { value: "Oui ?" } });
    fireEvent.change(emma.getByLabelText("Expressivité du visage, Emma"), { target: { value: "0.4" } });
    await saveFromBar();
    expect(saved("emma")).toMatchObject({ opening_line: "Oui ?", rugosite: 2, knowledge_isolation_validated: false });
    expect((fakeRow(VIDEO, TEST_ENVIRONMENT) as typeof before).characterLinks).toMatchObject({ max: { provider: "none" }, emma: { provider: "nuance", expressiveness: 0.4 } });
  });

  it("enregistre le tempérament, l'état et la part de la fiche ; les brouillons survivent au changement de personnage", async () => {
    await open();
    const emma = sheet("Emma");
    choose(await emma.findByLabelText("Moments chauds (colère, urgence), Emma"), "Jamais");
    expect(emma.queryByLabelText(/Un moment chaud au plus/)).toBeNull();
    fireEvent.click(emma.getByLabelText("État du personnage, Emma"));
    fireEvent.change(emma.getByLabelText("Ouverture : départ, Emma"), { target: { value: "5" } });
    fireEvent.change(emma.getByLabelText("Combativité : nom affiché, Emma"), { target: { value: "Sang froid" } });
    choose(emma.getByLabelText("Part de la fiche envoyée, Emma"), "Actuel");
    sheet("Max");
    sheet("Emma");
    expect(screen.getByLabelText("Ouverture : départ, Emma")).toHaveValue("5");
    await saveFromBar();
    expect(saved("emma").state_profile).toMatchObject({ initial: { ouverture: 5 }, labels: { combativite: "Sang froid" } });
    expect(fakeRow(SPEECH, TEST_ENVIRONMENT)).toMatchObject({ pacing: { emma: { flares: "never", ceiling: 2, window: 6, ramp: true } }, byCharacter: { emma: {} } });
    expect(fakeRow(SHEET, TEST_ENVIRONMENT)).toMatchObject({ byCharacter: { emma: "current" } });
  });

  it("annule tout depuis la barre et retrouve la voix enregistrée", async () => {
    await open();
    const service = column("Max").getAllByRole("combobox")[0];
    choose(service, /Gradium/);
    expect(column("Max").getByText(/Aucune voix de Max pour ce service/)).toBeInTheDocument();
    const bar = within(await saveBar());
    fireEvent.click(bar.getByText("Voir le changement"));
    fireEvent.click(bar.getByRole("button", { name: "Annuler : Service de voix, Max" }));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
    expect(service).toHaveDisplayValue(/^ElevenLabs/);
    expect(column("Max").queryByText(/Aucune voix/)).toBeNull();
  });

  it("demande avant d'éteindre l'état d'un personnage", async () => {
    reset({ max: { state_profile: state } });
    await open();
    const max = sheet("Max");
    fireEvent.click(max.getByLabelText("État du personnage, Max"));
    await answer("Annuler");
    expect(max.getByLabelText("État du personnage, Max")).toBeChecked();
    fireEvent.click(max.getByLabelText("État du personnage, Max"));
    await answer("Éteindre");
    await saveFromBar();
    expect(saved("max").state_profile).toBeNull();
  });

  it("dit ce qui n'a pas pu être lu, et n'efface pas les contrôles déjà faits", async () => {
    failFake("embeddings");
    await open();
    expect(await screen.findByText(/Fiches et souvenirs non lus/)).toBeInTheDocument();
    expect(column("Max").getByText("Contrôles non lus")).toBeInTheDocument();
    fireEvent.change(column("Max").getByRole("textbox"), { target: { value: "Allô ?" } });
    await saveFromBar();
    expect(saved("max")).toMatchObject({ opening_line: "Allô ?", prompt_validated: true, rag_validated: true });
  });

  it("dit que les personnages n'ont pas été lus, sans montrer de fiche vide", async () => {
    failFake(PROFILES);
    renderAdmin(<RuntimePage />);
    expect(await screen.findByText(/Personnages non lus/)).toBeInTheDocument();
    expect(screen.queryByText("Aucun profil dans cet environnement.")).toBeNull();
  });

  it("dit que le tempérament n'a pas été lu", async () => {
    failFakeReads((key) => key === SPEECH);
    await open();
    expect(await sheet("Max").findByText(/Tempérament vocal non lu/)).toBeInTheDocument();
  });

  it("n'annonce pas « rien » quand une partie est déjà enregistrée", async () => {
    await open();
    const max = sheet("Max");
    fireEvent.change(max.getByLabelText("Phrase d’accueil, Max"), { target: { value: "Allô ?" } });
    choose(max.getByLabelText("Service vidéo, Max"), /Pas de vidéo/);
    const { toast } = await import("sonner");
    const said = vi.spyOn(toast, "error");
    failFakeReads((key) => key === VIDEO);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(said).toHaveBeenCalled());
    expect(String(said.mock.calls[0][0])).toContain("Déjà enregistré : profil");
    expect(await saveBar()).toBeInTheDocument();
    said.mockRestore();
  });

  it("montre l'exemple de voix, sauf quand elle ne s'emporte pas pour un personnage sans état chaud", async () => {
    await open();
    expect(await sheet("Emma").findByRole("list", { name: "Exemple de répliques d’Emma" })).toHaveTextContent("intensité");
    expect(sheet("Max").queryByRole("list", { name: /Exemple de répliques/ })).toBeNull();
  });

  it("n'enregistre pas pendant le téléversement d'un portrait, puis l'enregistre avec le profil", async () => {
    let done = (_url: string) => {};
    vi.mocked(uploadCharacterPortrait).mockImplementation(() => new Promise((resolve) => { done = resolve; }));
    await open();
    const max = sheet("Max");
    fireEvent.change(max.getByLabelText("Phrase d’accueil, Max"), { target: { value: "Allô ?" } });
    fireEvent.change(max.getByLabelText("Portrait, Max"), { target: { files: [new File(["x"], "max.png", { type: "image/png" })] } });
    expect(await saveBar()).toHaveTextContent("téléversement du portrait en cours");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    expect(fakeOtherWrites()).toEqual([]);
    done("https://example.test/nouveau.png");
    await waitFor(() => expect(screen.getByTestId("unsaved-bar")).not.toHaveTextContent("téléversement"));
    await saveFromBar();
    expect(saved("max")).toMatchObject({ portrait_url: "https://example.test/nouveau.png", opening_line: "Allô ?" });
  });

  it("retient la page pendant une relecture, et la rend ensuite", async () => {
    await open();
    const held = () => page().closest("[inert]") !== null || (page().parentElement as HTMLElement & { inert?: boolean }).inert === true;
    await waitFor(() => expect(held()).toBe(false));
    let release = () => {};
    const wait = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(listCharacterRuntimeProfiles).mockImplementation(async () => { await wait; return fakeTable(PROFILES) as never; });
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    expect(held()).toBe(true);
    release();
    await waitFor(() => expect(held()).toBe(false));
    expect(column("Max").getByRole("textbox")).toHaveValue("Ici Max.");
  });

  it("dit quel personnage a été ouvert ou fermé quand un seul des deux est refusé", async () => {
    const { toast } = await import("sonner");
    const said = vi.spyOn(toast, "error");
    await open();
    for (const name of ["Max", "Emma"]) {
      await waitFor(() => expect(column(name).getByRole("switch")).toBeEnabled());
      fireEvent.click(column(name).getByRole("switch"));
      await answer("Fermer les appels");
      await waitFor(() => expect(column(name).getByRole("switch")).not.toBeChecked());
    }
    const write = vi.mocked(updateCharacterRuntimeActivation).getMockImplementation()!;
    vi.mocked(updateCharacterRuntimeActivation).mockImplementation(async (id, enabled) => { if (id === "p-max") throw new Error("refusé"); return write(id, enabled); });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(said).toHaveBeenCalled());
    expect(String(said.mock.calls[0][0])).toMatch(/Emma est maintenant inactif.*Pas enregistré : Max \(refusé\)/);
    // Emma is saved, Max still waits: the page says so everywhere.
    expect(column("Emma").getByText("Inactif")).toBeInTheDocument();
    expect(column("Max").getByText("Actif")).toBeInTheDocument();
    const views = within(screen.getByRole("group", { name: "Affichage" }));
    expect(views.getByRole("button", { name: "Emma (inactif)" })).toBeInTheDocument();
    expect(views.getByRole("button", { name: "Max" })).toBeInTheDocument();
    vi.mocked(updateCharacterRuntimeActivation).mockImplementation(write);
    const before = fakeOtherWrites().length;
    await saveFromBar();
    expect(fakeOtherWrites()).toHaveLength(before + 1);
    expect(views.getByRole("button", { name: "Max (inactif)" })).toBeInTheDocument();
    said.mockRestore();
  });

  it("après un enregistrement incomplet, seul ce qui reste à enregistrer compte encore comme changé", async () => {
    await open();
    const max = sheet("Max");
    fireEvent.change(max.getByLabelText("Phrase d’accueil, Max"), { target: { value: "Allô ?" } });
    choose(max.getByLabelText("Service vidéo, Max"), /Pas de vidéo/);
    choose(max.getByLabelText("Part de la fiche envoyée, Max"), "Actuel");
    const { toast } = await import("sonner");
    const said = vi.spyOn(toast, "error");
    failFakeReads((key) => key === SHEET);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(said).toHaveBeenCalled());
    expect(String(said.mock.calls[0][0])).toContain("Déjà enregistré : profil, vidéo");
    const bar = within(await saveBar());
    fireEvent.click(bar.getByText(/Voir le/));
    expect(bar.getAllByRole("button", { name: /^Annuler : / }).map((button) => button.getAttribute("aria-label"))).toEqual(["Annuler : Part de la fiche envoyée, Max"]);
    fireEvent.click(bar.getByRole("button", { name: /^Annuler : / }));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
    expect(max.getByLabelText("Phrase d’accueil, Max")).toHaveValue("Allô ?");
    expect(max.getByLabelText("Service vidéo, Max")).toHaveDisplayValue(/Pas de vidéo/);
    said.mockRestore();
  });

  it("dit « Contrôles illisibles » au lieu d'une fausse liste de manques", async () => {
    failFake("embeddings");
    await open();
    await waitFor(() => expect(column("Ava").getByText(/^Contrôles illisibles : activation fermée/)).toBeInTheDocument());
    expect(screen.queryByText(/Manque : /)).toBeNull();
    expect(column("Ava").getByRole("switch")).toBeDisabled();
  });

  it("un personnage qu'on vient de fermer ne garde pas l'alerte d'un personnage ouvert", async () => {
    reset({ emma: { portrait_url: null } });
    await open();
    expect(await column("Emma").findByText("Manque : Portrait.")).toHaveClass("adm2-error");
    fireEvent.click(column("Emma").getByRole("switch"));
    await answer("Fermer les appels");
    await saveFromBar();
    // Only the reason of the locked switch is left.
    expect(column("Emma").getAllByText("Manque : Portrait.")).toHaveLength(1);
    expect(column("Emma").getByText("Manque : Portrait.")).not.toHaveClass("adm2-error");
  });
});
