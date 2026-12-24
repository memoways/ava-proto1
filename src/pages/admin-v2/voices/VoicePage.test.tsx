import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeDeletions, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { getTTSSettings, saveTTSSettingsToDB, TTS_PRESETS } from "@/services/settingsService";
import {
  fishDefaults, getCartesiaSettings, getFishSettings, getGradiumSettings, getInworldSettings, patchGradiumCharacterTuning,
  saveCartesiaSettingsToDB, saveFishSettingsToDB, saveGradiumSettingsToDB, saveInworldSettingsToDB,
} from "@/services/tts/providerSettings";
import VoicePage from "./VoicePage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const E = TEST_ENVIRONMENT;
const KEYS = { elevenlabs: "ava_tts_settings", inworld: "ava_tts_settings_inworld", fish: "ava_tts_settings_fish", gradium: "ava_tts_settings_gradium", cartesia: "ava_tts_settings_cartesia" };
const open = async (service = "ElevenLabs") => {
  renderAdmin(<VoicePage />);
  await screen.findByRole("button", { name: "Expressif Plus d'émotion et de variation" });
  if (service !== "ElevenLabs") fireEvent.click(screen.getByRole("button", { name: service }));
  openFolds();
};
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sorted = (value: unknown): unknown => (value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, part]) => [key, sorted(part)])) : value);
/** What the save of the current screen writes from the same starting row. */
async function sameAsCurrent(key: string, start: unknown, save: () => Promise<void>) {
  const mine = fakeRow(key, E);
  cleanup();
  localStorage.clear();
  resetFakeAdminClient(start === null ? [] : [{ key, environment_id: E, value: start }]);
  await save();
  expect(sorted(mine)).toEqual(sorted(fakeRow(key, E)));
}

describe("Voix, nouvel admin", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetFakeAdminClient([]); });
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    await open();
    const shown = new Set<string>();
    const all = missingSettings("voix", document.createElement("div"), (id) => id.startsWith("voix-stt"));
    for (const service of ["ElevenLabs", "Gradium", "Fish Audio", "Inworld", "Cartesia"]) {
      fireEvent.click(screen.getByRole("button", { name: service }));
      const key = service.split(" ")[0].toLowerCase();
      const missing = missingSettings("voix", screen.getByTestId("voice-page"), (id) => !id.startsWith(`voix-voice-${key}`));
      expect(missing).toEqual([]);
      all.filter((id) => id.startsWith(`voix-voice-${key}`)).forEach((id) => shown.add(id));
    }
    expect(shown.size).toBe(all.length);
    expect(shown.size).toBeGreaterThan(30);
    expect([fakeWrites(), fakeDeletions(), fakeOtherWrites()]).toEqual([[], [], []]);
  });

  it("enregistre ElevenLabs comme l'admin actuel, réglage tout prêt compris, rien avant « Enregistrer »", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /^Conversation temps réel/ }));
    expect(fakeWrites()).toEqual([]);
    expect(localStorage.getItem(`${KEYS.elevenlabs}`)).toBeNull();
    fireEvent.click(within(await saveBar()).getByText(/Voir les/));
    expect(await saveBar()).toHaveTextContent("Format du son (ElevenLabs)");
    await saveFromBar();
    await sameAsCurrent(KEYS.elevenlabs, null, () => saveTTSSettingsToDB({ ...getTTSSettings(), ...TTS_PRESETS.realtime_conversation.settings }));
  });

  it("garde les cinq brouillons d'un service à l'autre et enregistre chaque objet comme l'admin actuel", async () => {
    await open("Inworld");
    type("Vitesse de parole", "1.5");
    const language = screen.getByLabelText("Variante de langue");
    fireEvent.change(language, { target: { value: " fr-CH " } });
    expect(language).toHaveValue(" fr-CH ");
    fireEvent.click(screen.getByRole("button", { name: "Fish Audio" }));
    openFolds();
    type("Volume", "-3");
    fireEvent.click(screen.getByRole("button", { name: "Cartesia" }));
    openFolds();
    type("Langue de lecture", " EN ");
    fireEvent.click(screen.getByRole("button", { name: "Inworld (modifié)" }));
    expect(screen.getByLabelText("Variante de langue")).toHaveValue("fr-CH");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Tout enregistrer" }));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
    const [inworld, fish, cartesia] = [KEYS.inworld, KEYS.fish, KEYS.cartesia].map((key) => fakeRow(key, E));
    expect([fakeRow(KEYS.elevenlabs, E), fakeRow(KEYS.gradium, E)].every((row) => !row)).toBe(true);
    cleanup();
    localStorage.clear();
    resetFakeAdminClient([]);
    await saveInworldSettingsToDB({ ...getInworldSettings(), speakingRate: 1.5, language: "fr-CH" });
    await saveFishSettingsToDB({ ...getFishSettings(), volume: -3 });
    await saveCartesiaSettingsToDB({ ...getCartesiaSettings(), language: "en" });
    expect([inworld, fish, cartesia].map(sorted)).toEqual([KEYS.inworld, KEYS.fish, KEYS.cartesia].map((key) => sorted(fakeRow(key, E))));
  });

  it("annule le bon service quand deux réglages portent le même nom", async () => {
    await open("Fish Audio");
    type("Vitesse de parole", "1.5");
    fireEvent.click(screen.getByRole("button", { name: "ElevenLabs" }));
    openFolds();
    type("Vitesse de parole", "1.1");
    fireEvent.click(within(await saveBar()).getByText(/Voir les/));
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Annuler : Vitesse de parole (Fish Audio)" }));
    await saveFromBar();
    expect(fakeRow(KEYS.fish, E)).toBeFalsy();
    expect(fakeRow(KEYS.elevenlabs, E)).toMatchObject({ speed: 1.1 });
  });

  it("n'enregistre que le personnage changé pour Gradium", async () => {
    const start = { ...getGradiumSettings(), byCharacter: { emma: { temp: 0.3 } } };
    setFakeRow(KEYS.gradium, E, start);
    await open("Gradium");
    expect(screen.getByLabelText("Variabilité de la voix, Emma")).toHaveValue("0.3");
    type("Rythme de la parole, Max", "-1");
    await saveFromBar();
    expect(Object.keys((fakeRow(KEYS.gradium, E) as typeof start).byCharacter)).toEqual(["emma", "max"]);
    await sameAsCurrent(KEYS.gradium, start, async () => {
      const { loadGradiumSettingsFromDB } = await import("@/services/tts/providerSettings");
      await saveGradiumSettingsToDB(patchGradiumCharacterTuning(await loadGradiumSettingsFromDB(), "max", { paddingBonus: -1 }));
    });
  });

  it("remet un personnage Gradium aux valeurs par défaut dans le brouillon seulement", async () => {
    setFakeRow(KEYS.gradium, E, { ...getGradiumSettings(), byCharacter: { max: { temp: 1.2 } } });
    await open("Gradium");
    fireEvent.click(screen.getByRole("button", { name: "Valeurs par défaut, Max" }));
    expect(screen.getByLabelText("Variabilité de la voix, Max")).toHaveValue("0.7");
    expect([fakeWrites(), fakeDeletions()]).toEqual([[], []]);
    expect(await saveBar()).toBeInTheDocument();
  });

  it("garde ce qu'une autre personne a changé dans le même service", async () => {
    setFakeRow(KEYS.fish, E, { ...fishDefaults });
    await open("Fish Audio");
    setFakeRow(KEYS.fish, E, { ...fishDefaults, volume: 4 });
    type("Vitesse de parole", "1.5");
    await saveFromBar();
    expect(fakeRow(KEYS.fish, E)).toMatchObject({ speed: 1.5, volume: 4 });
  });

  it("demande avant d'effacer, avec les valeurs du moment, et suit ensuite la production", async () => {
    setFakeRow(KEYS.fish, "prod", { ...fishDefaults, volume: 2 });
    setFakeRow(KEYS.fish, E, { ...fishDefaults, volume: 5 });
    await open("Fish Audio");
    setFakeRow(KEYS.fish, E, { ...fishDefaults, volume: 7 });
    fireEvent.click(screen.getByRole("button", { name: "Valeurs par défaut" }));
    let dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Volume (Fish Audio) : 7 dB → 2 dB");
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(fakeDeletions()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Valeurs par défaut" }));
    dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Revenir aux valeurs par défaut" }));
    await waitFor(() => expect(screen.getByLabelText("Volume")).toHaveValue("2"));
    expect(fakeRow(KEYS.fish, E)).toBeFalsy();
    expect(fakeRow(KEYS.fish, "prod")).toMatchObject({ volume: 2 });
    expect(getFishSettings().volume).toBe(2);
  });

  it("dit qu'un service n'est pas lu et ne montre pas de valeurs à sa place", async () => {
    failFakeReads((key) => key === KEYS.fish);
    await open("Fish Audio");
    expect(screen.getByRole("alert")).toHaveTextContent(/Fish Audio : réglages non lus/);
    expect(screen.queryByLabelText("Volume")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cartesia" }));
    openFolds();
    expect(screen.getByLabelText("Langue de lecture")).toBeInTheDocument();
  });

  it("dit que les personnages ne sont pas lus au lieu de nommer un service", async () => {
    failFake("character_runtime_profiles");
    failFake("get_character_runtime_readiness_for_environment");
    failFake("get_character_runtime_readiness");
    await open("Gradium");
    expect(await screen.findByText(/Service et voix de chaque personnage non lus/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("region", { name: "Voix entendue en ce moment" })).toHaveTextContent("Max : voix non lue"));
    expect(screen.getByTestId("voice-page")).not.toHaveTextContent("Pas utilisé en ce moment");
  });

  it("relit les réglages avec « Actualiser »", async () => {
    setFakeTable("character_runtime_profiles", []);
    await open("Fish Audio");
    setFakeRow(KEYS.fish, E, { ...fishDefaults, volume: 6 });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Actualiser" })); });
    await waitFor(() => expect(screen.getByLabelText("Volume")).toHaveValue("6"));
  });
});
