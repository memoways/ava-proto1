import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { persistAdminEnvironment, setActiveEnvironment } from "@/services/environmentContext";
import { SpeechAuditionRunner } from "@/services/tts/speechAudition";
import { INTENT_PASSAGES } from "@/services/tts/speechIntentWorkshop";
import { EMPTY_SPEECH_PERFORMANCE, proposeSpeechMapping, saveSpeechPerformanceSettings, type SpeechPerformanceSettings } from "@/services/tts/speechPerformanceSettings";
import type { WorkshopDocument } from "@/services/tts/speechWorkshopStore";
import VoiceTrialsPage from "./VoiceTrialsPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/experienceOrchestration", () => ({ listCharacterRuntimeProfiles: vi.fn(async () => [
  { character_key: "emma", display_name: "Emma", rugosite: 2, tts_provider: "gradium", tts_voice_id: "voice-emma" },
  { character_key: "max", display_name: "Max", rugosite: 3, tts_provider: "gradium", tts_voice_id: "voice-max" },
]) }));
vi.mock("@/services/tts/speechWorkshop", async (original) => ({
  ...await original<typeof import("@/services/tts/speechWorkshop")>(),
  loadSpeechWorkshopReferences: vi.fn(async () => ({ copy: "copy-v1", orchestration: "v7", compiler: "v3", llm: {}, compilerSource: "sandbox", llmSource: "sandbox", ttsSource: "sandbox" })),
}));
vi.mock("@/services/characterPromptService", () => ({ loadCharacterPromptByName: vi.fn(async (name: string) => ({
  speech_states: name === "Max" ? [{ name: "Retenu", description: "Retient les mots" }, { name: "Vif", description: "Parle vite" }] : [{ name: "Action", description: "Cherche à agir" }],
})) }));

const GAME = "ava_speech_performance";
const DOCUMENTS = "speech_workshop_documents";
const game: SpeechPerformanceSettings = { ...EMPTY_SPEECH_PERFORMANCE, enabled: true, version: "v1", byCharacter: { max: { Retenu: { ...proposeSpeechMapping("Retenu", ""), speed: 0.9 } } } };
const heard = { requests: [{ transport: "rest" as const, body: { voice_id: "x" } }], transport: "rest" as const, cached: false, providerCalls: 1 };
const saved = () => fakeRow(GAME, TEST_ENVIRONMENT) as SpeechPerformanceSettings;
const documents = () => fakeRow(DOCUMENTS, TEST_ENVIRONMENT) as WorkshopDocument;
const reset = () => {
  resetFakeAdminClient([{ key: GAME, environment_id: TEST_ENVIRONMENT, value: game }]);
  setFakeTable("admin_users", [{ user_id: "admin" }]);
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const field = (name: string) => screen.getByLabelText(name);
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const choose = (name: string, label: string) => {
  const select = field(name) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((option) => option.text === label)!.value } });
};
const view = (name: string) => fireEvent.click(button(name));
async function open() {
  renderAdmin(<VoiceTrialsPage />);
  await waitFor(() => expect(button("Continuer vers l’émotion")).toBeEnabled());
  return screen.getByTestId("voice-trials-page");
}
async function toCards() {
  fireEvent.click(button("Continuer vers l’émotion"));
  fireEvent.click(button(/^Peur/));
  fireEvent.click(button("Continuer vers les services"));
  fireEvent.click(button("Écouter et noter"));
}
async function openGame(edit = true) {
  const page = await open();
  view("Rendu dans le jeu");
  await screen.findByRole("region", { name: "Rendu de Max" });
  if (edit) fireEvent.click(button("Modifier"));
  return page;
}
async function bothVersions() {
  view("Deux versions d’une réplique");
  await screen.findByLabelText("État du personnage");
  choose("État du personnage", "Retenu");
  fireEvent.click(button("Continuer vers la version actuelle"));
  fireEvent.click(button("Écouter la version actuelle"));
  await screen.findByRole("button", { name: "Écouter l’essai" });
}

describe("Essais › Voix", () => {
  let listen: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    persistAdminEnvironment(TEST_ENVIRONMENT, "admin");
    setActiveEnvironment(TEST_ENVIRONMENT);
    reset();
    listen = vi.spyOn(SpeechAuditionRunner.prototype, "listen").mockResolvedValue(heard);
  });

  it("shows every setting of the inventory over its views, and writes or generates nothing on opening", async () => {
    const page = await open();
    const seen = (missing: string[]) => new Set(missing);
    let left = seen(missingSettings("essais", page));
    const look = () => { const now = seen(missingSettings("essais", page)); left = new Set([...left].filter((id) => now.has(id))); };
    fireEvent.click(button("Continuer vers l’émotion")); look();
    fireEvent.click(button(/^Peur/)); fireEvent.click(button("Continuer vers les services")); look();
    view("Deux versions d’une réplique"); await screen.findByLabelText("État du personnage"); look();
    view("Rendu dans le jeu"); look();
    expect(listen).not.toHaveBeenCalled();
    expect(fakeWrites()).toEqual([]);
    // Fields that exist only once something was heard.
    view("Une émotion, plusieurs voix"); fireEvent.click(button("Écouter et noter"));
    fireEvent.click(button("Générer et écouter Gradium"));
    fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: "3" })); look();
    await bothVersions(); look();
    type("Valeur essayée", "1"); fireEvent.click(button("Écouter l’essai"));
    await screen.findByLabelText("Votre avis"); look();
    expect([...left]).toEqual([]);
    expect(fakeWrites()).toEqual([]);
  });

  it("is closed in production", async () => {
    persistAdminEnvironment("prod", "admin");
    renderAdmin(<VoiceTrialsPage />);
    expect(await screen.findByText(/Réservé aux bacs à sable/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Ce que vous voulez faire" })).toBeNull();
  });

  describe("rendering used by the game", () => {
    it("opens read-only: nothing can be changed before « Modifier », and it is read-only again after a save", async () => {
      const page = await openGame(false);
      expect(within(page).queryAllByRole("combobox")).toEqual([]);
      expect(within(page).queryAllByRole("spinbutton")).toEqual([]);
      expect(within(page).queryAllByRole("textbox")).toEqual([]);
      expect(screen.queryByRole("button", { name: /^Garder/ })).toBeNull();
      expect(field("Voix adaptée à l’état du personnage")).toBeDisabled();
      expect(screen.getByRole("region", { name: "Rendu de Max" })).toHaveTextContent("0,9");
      fireEvent.click(button("Modifier"));
      expect(field("Voix adaptée à l’état du personnage")).toBeEnabled();
      type("Vitesse dans cet état, « Retenu », Max", "1.05");
      await saveFromBar();
      expect(within(page).queryAllByRole("spinbutton")).toEqual([]);
      expect(button("Modifier")).toBeInTheDocument();
    });

    it("refuses to save as soon as the saved version has changed, even on another field, and keeps the draft", async () => {
      await openGame();
      type("Vitesse dans cet état, « Retenu », Max", "1.05");
      const colleague = { ...game, version: "v2", gradiumPausesEnabled: true };
      setFakeRow(GAME, TEST_ENVIRONMENT, colleague);
      fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
      expect(await screen.findByText(/Quelqu’un a changé ce rendu depuis que vous l’avez ouvert/)).toBeInTheDocument();
      expect(saved()).toEqual(colleague);
      expect(fakeWrites()).toEqual([]);
      expect(field("Vitesse dans cet état, « Retenu », Max")).toHaveValue(1.05);
      fireEvent.click(button("Relire le rendu enregistré"));
      fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Relire" }));
      await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
      fireEvent.click(button("Modifier"));
      type("Vitesse dans cet état, « Retenu », Max", "1.05");
      await saveFromBar();
      expect(saved()).toMatchObject({ gradiumPausesEnabled: true, byCharacter: { max: { Retenu: { speed: 1.05 } } } });
    });

    it("refuses when a colleague saves just before the write lands", async () => {
      await openGame();
      type("Vitesse dans cet état, « Retenu », Max", "1.05");
      let reads = 0;
      // Right after the first check of the version: only the write itself can still see it.
      failFakeReads((key) => { if (key === GAME && ++reads === 1) queueMicrotask(() => setFakeRow(GAME, TEST_ENVIRONMENT, { ...game, version: "v9" })); return false; });
      fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
      expect(await screen.findByText(/Rien n’a été enregistré/)).toBeInTheDocument();
      expect(fakeWrites()).toEqual([]);
      expect(saved().version).toBe("v9");
    });

    it("saves the same object as the current admin; a new state is saved whole", async () => {
      await openGame();
      type("Consigne de jeu dans cet état, « Vif », Max", "Parler vite.");
      choose("Pauses dans cet état, « Action », Emma", "Longues");
      fireEvent.click(await screen.findByText(/Voir les 2 changements|Voir le changement/));
      expect(await saveBar()).toHaveTextContent("Rendu « Vif », Max");
      expect(await saveBar()).toHaveTextContent("rien d’enregistré");
      await saveFromBar();
      const mine = saved();
      reset();
      await saveSpeechPerformanceSettings({ ...game, byCharacter: {
        max: { ...game.byCharacter.max, Vif: { ...proposeSpeechMapping("Vif", "Parle vite"), instruction: "Parler vite." } },
        emma: { Action: { ...proposeSpeechMapping("Action", "Cherche à agir"), pauses: "long" } },
      } }, game, TEST_ENVIRONMENT);
      expect({ ...mine, version: "" }).toEqual({ ...saved(), version: "" });
    });

    it("keeps a proposal as it is", async () => {
      await openGame();
      fireEvent.click(button("Garder la proposition « Vif », Max"));
      await saveFromBar();
      expect(saved().byCharacter.max.Vif).toEqual(proposeSpeechMapping("Vif", "Parle vite"));
      expect(saved().byCharacter.emma).toBeUndefined();
    });
  });

  it("keeps the drafts when the view changes, and stops the sound", async () => {
    const stop = vi.spyOn(SpeechAuditionRunner.prototype, "stop");
    await openGame();
    type("Vitesse dans cet état, « Retenu », Max", "1.05");
    stop.mockClear();
    view("Une émotion, plusieurs voix");
    expect(stop).toHaveBeenCalled();
    view("Rendu dans le jeu");
    expect(field("Vitesse dans cet état, « Retenu », Max")).toHaveValue(1.05);
  });

  it("frees the sounds on leaving", async () => {
    const clear = vi.spyOn(SpeechAuditionRunner.prototype, "clear");
    const { unmount } = renderAdmin(<VoiceTrialsPage />);
    await waitFor(() => expect(button("Continuer vers l’émotion")).toBeEnabled());
    clear.mockClear();
    unmount();
    expect(clear).toHaveBeenCalledTimes(2);
  });

  it("generates one voice per click, asks why under 5, and saves the marks in this sandbox only", async () => {
    await open();
    await toCards();
    expect(screen.getByText(/Chaque « Générer » est un appel payant/)).toBeInTheDocument();
    expect(listen).not.toHaveBeenCalled();
    fireEvent.click(button("Générer et écouter Gradium"));
    const marks = await screen.findByRole("group", { name: "Votre note, Gradium" });
    expect(listen).toHaveBeenCalledTimes(1);
    fireEvent.click(within(marks).getByRole("button", { name: "4" }));
    const save = button("Enregistrer l’essai et mes notes");
    expect(save).toBeDisabled();
    type("Ce qui ne va pas, Gradium", "Trop rapide");
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(await screen.findByText("Essai enregistré. Faire un autre test :")).toBeInTheDocument();
    expect(documents().intentTrials).toMatchObject([{ character: "max", locale: "fr", passage: { id: "P1", text: INTENT_PASSAGES[0].text }, cards: expect.arrayContaining([expect.objectContaining({ provider: "gradium", rating: 4, off: "Trop rapide" })]) }]);
    expect(fakeWrites().map(({ key }) => key)).toEqual([DOCUMENTS]);
    expect(saved()).toEqual(game);
    expect(screen.getByRole("region", { name: "Résultats" })).toHaveTextContent("Gradium 4/5");
  });

  it("drops marks whose text changed, on demand", async () => {
    await open();
    await toCards();
    fireEvent.click(button("Générer et écouter Gradium"));
    fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: "5" }));
    fireEvent.click(button(/^1\. Texte/));
    type("Texte à jouer", "Autre texte.");
    fireEvent.click(button("Oublier ces notes"));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  });

  it("forgets only the marks that match no card", async () => {
    await open();
    await toCards();
    const mark = async (score: string) => {
      fireEvent.click(button(/^(Générer et écouter|Réécouter) Gradium/));
      fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: score }));
    };
    await mark("5");
    fireEvent.click(button("Générer et écouter ElevenLabs"));
    fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, ElevenLabs" })).getByRole("button", { name: "5" }));
    fireEvent.click(button(/^1\. Texte/));
    type("Texte à jouer", "Autre texte.");
    fireEvent.click(button(/^4\. Écouter/));
    await mark("5");
    fireEvent.click(button("Oublier ces notes"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Oublier ces notes" })).toBeNull());
    expect(within(screen.getByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: "5" })).toHaveAttribute("aria-pressed", "true");
    expect(button("Enregistrer l’essai et mes notes")).toBeEnabled();
  });

  it("compares two versions with one difference and saves the opinion; both benches can save one after the other", async () => {
    await open();
    await toCards();
    fireEvent.click(button("Générer et écouter Gradium"));
    fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: "5" }));
    fireEvent.click(button("Enregistrer l’essai et mes notes"));
    await screen.findByText("Essai enregistré. Faire un autre test :");
    await bothVersions();
    type("Valeur essayée", "1");
    expect(screen.getByLabelText("Différence comparée")).toHaveTextContent("Rythme global");
    fireEvent.click(button("Écouter l’essai"));
    await screen.findByLabelText("Votre avis");
    type("Nom de la comparaison", "Max moins lent");
    choose("Votre avis", "Essai préféré");
    fireEvent.click(button("Enregistrer la comparaison et mon avis"));
    await waitFor(() => expect(documents().comparisons).toHaveLength(1));
    expect(documents()).toMatchObject({ comparisons: [{ name: "Max moins lent", decision: "preferred", character: "max", control: "paddingBonus" }], intentTrials: [{ character: "max" }] });
    expect(await within(screen.getByRole("region", { name: "Comparaisons enregistrées" })).findByText("Max moins lent")).toBeInTheDocument();
    expect(saved()).toEqual(game);
  });

  async function savedComparison(name: string) {
    await bothVersions();
    type("Valeur essayée", "1");
    fireEvent.click(button("Écouter l’essai"));
    await screen.findByLabelText("Votre avis");
    type("Nom de la comparaison", name);
    const before = documents()?.comparisons.length ?? 0;
    fireEvent.click(button("Enregistrer la comparaison et mon avis"));
    await waitFor(() => expect(documents().comparisons).toHaveLength(before + 1));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  }

  it("does not overwrite a comparison a colleague changed, after a save in the other bench", async () => {
    await open();
    await savedComparison("La mienne");
    type("Note sur les mots", "Mon brouillon");
    view("Une émotion, plusieurs voix");
    await toCards();
    fireEvent.click(button("Générer et écouter Gradium"));
    fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: "5" }));
    const before = documents();
    setFakeRow(DOCUMENTS, TEST_ENVIRONMENT, { ...before, version: "collègue", comparisons: [{ ...before.comparisons[0], name: "Celle du collègue" }] });
    fireEvent.click(button("Enregistrer l’essai et mes notes"));
    expect(await screen.findByText(/Atelier modifié ailleurs/)).toBeInTheDocument();
    fireEvent.click(button("Recharger les essais"));
    await waitFor(() => expect(button("Enregistrer l’essai et mes notes")).toBeEnabled());
    fireEvent.click(button("Enregistrer l’essai et mes notes"));
    await screen.findByText("Essai enregistré. Faire un autre test :");
    view("Deux versions d’une réplique");
    fireEvent.click(button("Enregistrer la comparaison et mon avis"));
    expect(await screen.findByText(/Atelier modifié ailleurs/)).toBeInTheDocument();
    expect(documents().comparisons.map(({ name }) => name)).toEqual(["Celle du collègue"]);
  });

  it("saves another line apart, and the same one in place", async () => {
    await open();
    await savedComparison("Première");
    type("Note sur les mots", "Plus net");
    expect(screen.queryByText(/ce sera une nouvelle comparaison/)).toBeNull();
    fireEvent.click(button("Enregistrer la comparaison et mon avis"));
    await waitFor(() => expect(documents().comparisons).toMatchObject([{ name: "Première", notes: { words: "Plus net" } }]));
    const first = documents().comparisons[0];
    await waitFor(() => expect(button("Revenir au choix de la réplique")).toBeEnabled());
    fireEvent.click(button("Revenir au choix de la réplique"));
    fireEvent.change(field("Réplique"), { target: { value: (field("Réplique") as HTMLSelectElement).options[1].value } });
    await savedComparison("Seconde");
    expect(documents().comparisons.map(({ name, line }) => [name, line.id])).toEqual([["Seconde", "M2"], ["Première", "M1"]]);
    expect(documents().comparisons[1]).toEqual(first);
  });

  it("shows a voice failure even after a refused save of the rendering", async () => {
    await openGame();
    type("Vitesse dans cet état, « Retenu », Max", "1.05");
    setFakeRow(GAME, TEST_ENVIRONMENT, { ...game, version: "v2" });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await screen.findByText(/Quelqu’un a changé ce rendu/);
    view("Deux versions d’une réplique");
    expect(screen.queryByRole("alert")).toBeNull();
    choose("État du personnage", "Retenu");
    fireEvent.click(button("Continuer vers la version actuelle"));
    listen.mockRejectedValueOnce(new Error("voix en panne"));
    fireEvent.click(button("Écouter la version actuelle"));
    expect(await screen.findByRole("alert")).toHaveTextContent("voix en panne");
    view("Rendu dans le jeu");
    expect(screen.getByRole("alert")).toHaveTextContent("Quelqu’un a changé ce rendu");
  });

  it("compares with the rendering just saved", async () => {
    await open();
    const chooseService = async () => {
      view("Deux versions d’une réplique");
      choose("État du personnage", "Vif");
      fireEvent.click(button("Continuer vers la version actuelle"));
      fireEvent.click(button("Écouter la version actuelle"));
      await screen.findByRole("button", { name: "Écouter l’essai" });
    };
    view("Deux versions d’une réplique");
    fireEvent.click(await screen.findByText("Autre personnage, autre service, autres répliques"));
    choose("Service de voix comparé", "ElevenLabs");
    type("Voix utilisée pour l’essai", "voix-test");
    await chooseService();
    expect(screen.getByText(/enregistrez-le d’abord/)).toBeInTheDocument();
    view("Rendu dans le jeu");
    fireEvent.click(button("Modifier"));
    fireEvent.click(button("Garder la proposition « Vif », Max"));
    await saveFromBar();
    view("Deux versions d’une réplique");
    fireEvent.click(button("Écouter la version actuelle"));
    await screen.findByRole("button", { name: "Écouter l’essai" });
    expect(screen.queryByText(/enregistrez-le d’abord/)).toBeNull();
  });

  it("does not overwrite trials changed elsewhere, and says so", async () => {
    await open();
    await toCards();
    fireEvent.click(button("Générer et écouter Gradium"));
    fireEvent.click(within(await screen.findByRole("group", { name: "Votre note, Gradium" })).getByRole("button", { name: "5" }));
    const theirs = { schemaVersion: 1, environment: TEST_ENVIRONMENT, version: "autre", comparisons: [] };
    setFakeRow(DOCUMENTS, TEST_ENVIRONMENT, theirs);
    fireEvent.click(button("Enregistrer l’essai et mes notes"));
    expect(await screen.findByText(/Atelier modifié ailleurs/)).toBeInTheDocument();
    expect(documents()).toEqual(theirs);
  });

  it("says when the saved trials cannot be read, and saves nothing", async () => {
    failFakeReads((key) => key === DOCUMENTS);
    await open();
    expect(await screen.findByText(/Les essais enregistrés ne sont pas confirmés/)).toBeInTheDocument();
    expect(screen.queryByText("Aucun essai noté dans ce bac à sable.")).toBeNull();
  });

  it("says when the rendering cannot be read, without a table of false values", async () => {
    failFakeReads((key) => key === GAME);
    await open();
    view("Rendu dans le jeu");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Rendu de Max" })).toBeNull();
  });
});
