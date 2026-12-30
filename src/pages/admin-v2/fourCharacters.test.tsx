import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevicesTab from "@/components/admin/DevicesTab";
import { DEVICE_SERVICES_KEY, serializeDeviceServices, normalizeDeviceServices } from "@/services/deviceServices";
import { characterLineField, LOCALE_SERVICES_KEY, normalizeLocaleServices } from "@/services/locale";
import { fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import * as orchestration from "@/services/experienceOrchestration";
import AvatarsPage from "./avatars/AvatarsPage";
import DevicesPage from "./devices/DevicesPage";
import LocalesPage from "./locales/LocalesPage";
import VoicePage from "./voices/VoicePage";
import ScoringPage from "./traces/ScoringPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const DEVICES = serializeDeviceServices(normalizeDeviceServices({}));
const LOCALES = normalizeLocaleServices({});
const profile = (key: string, name: string, over: object = {}) => ({
  id: `p-${key}`, environment_id: TEST_ENVIRONMENT, character_key: key, display_name: name, enabled: false, opening_line: null,
  tts_provider: null, tts_voice_id: null, ...over,
});
const devices = () => fakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT) as Record<string, { characters: object }>;
const locales = () => fakeRow(LOCALE_SERVICES_KEY, TEST_ENVIRONMENT) as Record<string, { characters: object; devices: object; avatar: object }>;
const choose = (field: HTMLElement, text: string) => {
  const option = [...(field as HTMLSelectElement).options].find(({ text: shown }) => shown.startsWith(text))!;
  fireEvent.change(field, { target: { value: option.value } });
};
/** Rows of a table that start with a character, with the state shown next to the name. */
const rowsOf = (table: HTMLElement) => within(table).getAllByRole("rowheader").map((cell) => cell.textContent!.trim());
const FOUR = ["Max", "Emma", "Ava Inactif", "Léo Inactif"];

const openDevices = async () => {
  renderAdmin(<DevicesPage outputMode="streaming_avatar" changeOutputMode={vi.fn(async () => {})} />);
  await screen.findByTestId("device-result-tablet");
  openFolds();
};
const openListening = async () => {
  renderAdmin(<LocalesPage />);
  fireEvent.click(within(await screen.findByRole("group", { name: "Partie de la page" })).getByRole("button", { name: "Écouter et parler" }));
  await screen.findByRole("textbox", { name: "Langue comprise par le jeu" });
  openFolds();
};

describe("les quatre personnages dans le nouvel admin", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient();
    setFakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT, DEVICES);
    setFakeRow(LOCALE_SERVICES_KEY, TEST_ENVIRONMENT, LOCALES);
    setFakeTable("character_runtime_profiles", [
      profile("max", "Max", { enabled: true, tts_provider: "elevenlabs", tts_voice_id: "v-max", opening_line: "Accueil de Max" }),
      profile("emma", "Emma", { enabled: true, tts_provider: "elevenlabs", tts_voice_id: "v-emma", opening_line: "Accueil d’Emma" }),
      profile("ava", "Ava", { tts_provider: "gradium", tts_voice_id: "v-ava", opening_line: "Accueil d’Ava" }),
      profile("leo", "Léo"),
    ]);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("Appareils : les quatre, Ava et Léo inactifs ; leur voix s'enregistre seule, puis s'enlève", async () => {
    await openDevices();
    const engine = (name: string, device: string) => screen.getByRole("combobox", { name: new RegExp(`${name}, ${device}`) });
    const table = engine("Ava", "Tablette").closest("table")!;
    expect(rowsOf(table)).toEqual(FOUR);
    expect(fakeWrites()).toEqual([]);

    choose(engine("Ava", "Tablette"), "Gradium");
    expect(await saveBar()).toHaveTextContent("Service de voix du personnage, Ava, Tablette");
    await saveFromBar();
    expect(devices().tablet.characters).toEqual({ max: { ttsProvider: null, legacyVoiceId: "" }, emma: { ttsProvider: null, legacyVoiceId: "" }, ava: { ttsProvider: "gradium", legacyVoiceId: "" } });
    expect({ ...devices(), tablet: { ...devices().tablet, characters: (DEVICES.tablet as { characters: object }).characters } }).toEqual(DEVICES);
    expect(screen.queryByText(/ajusté/)).toBeNull();

    choose(engine("Ava", "Tablette"), "Voix du personnage");
    await saveFromBar();
    expect(devices()).toEqual(DEVICES);
    expect(screen.queryByText(/ajusté/)).toBeNull();
  });

  it("Appareils : revenir à la valeur de départ ne laisse aucun changement", async () => {
    await openDevices();
    const field = screen.getByRole("combobox", { name: /Léo.*Desktop/ });
    choose(field, "Cartesia");
    await saveBar();
    choose(field, "Voix du personnage");
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  });

  it("Appareils : ce qui est prévu pour Ava n'est jamais annoncé comme entendu", async () => {
    await openDevices();
    const played = (character: string) => screen.findByTestId(`played-smartphone-${character}`);
    await waitFor(async () => expect(await played("ava")).toHaveTextContent(/^Prévu : Gradium/));
    // Nothing chosen for Léo: the fallback voice of the game is not something prepared.
    expect(await played("leo")).toHaveTextContent(/^Aucune voix choisie\.$/);
    expect(await played("max")).not.toHaveTextContent(/Prévu/);
    expect(screen.getByTestId("device-result-tablet")).not.toHaveTextContent(/Ava|Léo/);
  });

  it("l'admin classique garde Max et Emma à l'écran, et les entrées d'Ava et Léo dans l'objet", async () => {
    const prepared = serializeDeviceServices(normalizeDeviceServices({ ...DEVICES, desktop: { characters: { ava: { ttsProvider: "gradium" }, leo: { ttsProvider: "fish" } } } }));
    setFakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT, prepared);
    renderAdmin(<DevicesTab />);
    await screen.findByTestId("effective-voice-desktop-max");
    expect(document.body).not.toHaveTextContent(/Ava(?!t)|Léo/);
    const { getDeviceServices, saveDeviceServicesToDB } = await import("@/services/deviceServices");
    await saveDeviceServicesToDB(getDeviceServices());
    expect(devices()).toEqual(prepared);
  });

  it("Langues : voix, voix du visage et moteur par appareil pour les quatre ; seul ce qui est réglé s'enregistre", async () => {
    await openListening();
    const tables = ["Moteur de voix de chaque appareil", "Voix du visage vidéo"].map((name) => screen.getByRole("region", { name }));
    for (const table of tables) expect(rowsOf(table)).toEqual(FOUR);
    fireEvent.change(screen.getByRole("textbox", { name: /Gradium d’Ava/ }), { target: { value: "ava-voix" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Anam de Léo/ }), { target: { value: "leo-visage" } });
    choose(within(tables[0]).getByRole("combobox", { name: /Ava, Smartphone/ }), "Fish Audio");
    expect(await saveBar()).toHaveTextContent("3 ");
    await saveFromBar();
    const [code] = Object.entries(locales()).find(([, value]) => "ava" in value.characters)!;
    const empty = LOCALES[code as "en"];
    expect(locales()).toEqual({ ...LOCALES, [code]: {
      ...empty,
      characters: { ...empty.characters, ava: { engine: null, voices: { gradium: "ava-voix" } } },
      devices: { ...empty.devices, smartphone: { max: null, emma: null, ava: "fish" } },
      avatar: { ...empty.avatar, voices: { max: {}, emma: {}, leo: { anam: "leo-visage" } } },
    } });
    expect(screen.queryByText(/ajusté/)).toBeNull();

    fireEvent.change(screen.getByRole("textbox", { name: /Gradium d’Ava/ }), { target: { value: "" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Anam de Léo/ }), { target: { value: "" } });
    choose(within(tables[0]).getByRole("combobox", { name: /Ava, Smartphone/ }), "Moteur de la langue");
    await saveFromBar();
    expect(locales()).toEqual(LOCALES);
    expect(screen.queryByText(/ajusté/)).toBeNull();
  });

  it("Langues : les phrases d'Ava se traduisent, Léo n'a encore rien à traduire", async () => {
    renderAdmin(<LocalesPage />);
    fireEvent.click(within(await screen.findByRole("group", { name: "Partie de la page" })).getByRole("button", { name: "Traduire" }));
    // The texts of the game stay mounted beside the lines: a search by role over the whole page takes seconds.
    fireEvent.click(await screen.findByText("Répliques"));
    const who = within(await screen.findByLabelText("Personnage des répliques"));
    expect(who.getAllByRole("button").map((button) => button.textContent)).toEqual(["Max", "Emma", "Ava", "Léo"]);
    fireEvent.click(who.getByRole("button", { name: "Ava" }));
    expect(await screen.findByText("Accueil d’Ava")).toBeInTheDocument();
    expect(screen.getByText(/^Inactif : pas encore ouvert dans le jeu/)).toBeInTheDocument();
    const card = within(screen.getByText("Accueil d’Ava").closest("section")!);
    // Ava's written lines are listed beside the opening line of the profile.
    expect(card.getByText("Allô… Oui, c’est Ava.")).toBeInTheDocument();
    fireEvent.change(card.getByRole("textbox", { name: "Traduction de « Accueil d’Ava »" }), { target: { value: "Ava’s greeting" } });
    fireEvent.click(card.getAllByRole("button", { name: /^(Valider|Enregistrer)/ })[0]);
    await waitFor(() => expect(JSON.stringify(fakeOtherWrites())).toContain(characterLineField("Accueil d’Ava")));
    expect(JSON.stringify(fakeOtherWrites())).toContain('"entity_id":"ava"');
    fireEvent.click(who.getByRole("button", { name: "Léo" }));
    expect(await screen.findByText(/Aucune réplique pour ce personnage/)).toBeInTheDocument();
    // Ava's full list is long to render under a loaded test run.
  }, 20_000);

  it("Réglages des voix et Avatars : les quatre, sans dire qu'Ava ou Léo est entendu", async () => {
    vi.spyOn(orchestration, "getCharacterRuntimeReadiness").mockImplementation(async (character) => ({ characterKey: character, ttsProvider: "elevenlabs", ttsVoiceId: `v-${character}` }) as never);
    renderAdmin(<VoicePage />);
    const heard = (await screen.findByText(/Voix entendue en ce moment/)).closest("section")!;
    await waitFor(() => expect(heard).toHaveTextContent(/Ava Inactif : Prévu : Gradium/));
    expect(within(heard).getAllByRole("listitem")).toHaveLength(4);
    fireEvent.click(within(screen.getByRole("group", { name: "Service de voix" })).getByRole("button", { name: "Gradium" }));
    expect(await screen.findByText("Pas utilisé en ce moment")).toBeInTheDocument();
    cleanup();

    renderAdmin(<AvatarsPage />);
    expect(await screen.findByText(/^Pas encore ouverts dans le jeu\. Prévu : Ava .*Léo/)).toBeInTheDocument();
    openFolds();
    const heads = (await screen.findAllByRole("columnheader")).map((head) => head.textContent!.trim());
    expect(heads.join("|")).toContain(FOUR.join("|"));
  });

  it("Notation : les quatre dans la liste, Ava et Léo sans question et sans choix possible", async () => {
    renderAdmin(<ScoringPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Choisir ce qui est testé/ }));
    const { options } = await screen.findByLabelText<HTMLSelectElement>("Personnages testés");
    expect([...options].map(({ text, disabled }) => `${text}${disabled ? " (fermé)" : ""}`)).toEqual([
      "Max et Emma", "Max seulement", "Emma seulement", "Ava (inactif) : aucune question (fermé)", "Léo (inactif) : aucune question (fermé)",
    ]);
  });
});
