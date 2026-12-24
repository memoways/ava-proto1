import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import {
  getDefaultGameplaySettings, saveGameplaySettingsToDB, saveVideoTriggerSettingsToDB, videoTriggerDefaults, type GameplaySettings, type VideoTriggerSettings,
} from "@/services/settingsService";
import { normalizeSpeechPace } from "@/services/speechPace";
import TestModesPage from "./TestModesPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const GAMEPLAY = "ava_gameplay_settings";
const VIDEO = "ava_video_trigger_settings";
const defaults = getDefaultGameplaySettings();
const gameplay: GameplaySettings = { ...defaults, SPEECH_PACE: normalizeSpeechPace(defaults.SPEECH_PACE), VOICE_HANDS_FREE: { ...defaults.VOICE_HANDS_FREE, enabled: true } };
const reset = (ownGameplay: GameplaySettings = gameplay, video: VideoTriggerSettings = videoTriggerDefaults) => {
  localStorage.clear();
  resetFakeAdminClient([{ key: GAMEPLAY, environment_id: TEST_ENVIRONMENT, value: ownGameplay }, { key: VIDEO, environment_id: TEST_ENVIRONMENT, value: video }]);
};
const open = async () => {
  renderAdmin(<TestModesPage />);
  await screen.findByRole("region", { name: "Modes actifs" });
};
const field = (name: string) => screen.getByLabelText(name);
const choose = (name: string, label: string) => {
  const select = field(name) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((option) => option.text === label)!.value } });
};
const rows = () => ({ gameplay: fakeRow(GAMEPLAY, TEST_ENVIRONMENT) as GameplaySettings, video: fakeRow(VIDEO, TEST_ENVIRONMENT) as VideoTriggerSettings });
const change = () => {
  fireEvent.click(field("Parler dès la première phrase"));
  choose("Silence compté depuis", "La fin réelle de la voix");
  fireEvent.change(field("Finir la phrase avant de s’arrêter"), { target: { value: "9000" } });
  fireEvent.click(field("Noter les vidéos pendant l’appel"));
  choose("Format des vidéos sur téléphone", "Vertical 9:16 plein écran (panoramique au doigt)");
  fireEvent.change(field("Départ du cadrage vertical"), { target: { value: "25" } });
};

describe("Modes de test, nouvel admin", () => {
  beforeEach(() => reset());
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    await open();
    expect(missingSettings("modes-test", screen.getByTestId("test-modes-page"))).toEqual([]);
    expect(screen.getByTestId("test-modes-page")).toHaveTextContent("cet environnement : Ulrich. La production n’est pas touchée.");
    expect(screen.getByRole("region", { name: "Modes actifs" })).toHaveTextContent("Aucun mode actif");
    expect(screen.queryByRole("button", { name: "Tout remettre" })).toBeNull();
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre les deux réglages d'un seul geste, avec les mêmes objets que l'admin actuel", async () => {
    await open();
    change();
    await saveFromBar();
    const mine = rows();
    expect(fakeWrites().map(({ key }) => key).sort()).toEqual([GAMEPLAY, VIDEO]);
    expect(screen.getByRole("region", { name: "Modes actifs" })).toHaveTextContent("6 modes actifs");

    reset();
    await saveGameplaySettingsToDB({ ...gameplay, VOICE_STREAMED_LLM: true, VOICE_HANDS_FREE: { ...gameplay.VOICE_HANDS_FREE, endOfSpeechFrom: "voice", softInterruptMs: 5000 } });
    await saveVideoTriggerSettingsToDB({ ...videoTriggerDefaults, LIVE_TEST_MODE: true, SMARTPHONE_VIDEO_MODE: "portrait", SMARTPHONE_PAN_START: 0.25 });
    expect(mine).toEqual(rows());
  });

  it("garde ce qu'une autre personne a changé ailleurs", async () => {
    await open();
    setFakeRow(GAMEPLAY, TEST_ENVIRONMENT, { ...gameplay, TIMEOUT_SECONDS: 480 });
    setFakeRow(VIDEO, TEST_ENVIRONMENT, { ...videoTriggerDefaults, MIN_TURNS_BETWEEN: 9 });
    change();
    await saveFromBar();
    expect(rows()).toMatchObject({ gameplay: { TIMEOUT_SECONDS: 480, VOICE_STREAMED_LLM: true }, video: { MIN_TURNS_BETWEEN: 9, LIVE_TEST_MODE: true } });
  });

  it("dit lequel des deux n'est pas enregistré, et garde son brouillon", async () => {
    await open();
    change();
    failFakeReads((key) => key === VIDEO);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("« Vidéos » n’est pas enregistré");
    expect(alert).toHaveTextContent("« Voix et interruptions » est bien enregistré");
    expect(fakeWrites().map(({ key }) => key)).toEqual([GAMEPLAY]);
    expect(field("Noter les vidéos pendant l’appel")).toBeChecked();
    const bar = await saveBar();
    expect(bar).toHaveTextContent("Noter les vidéos pendant l’appel");
    expect(bar).not.toHaveTextContent("Parler dès la première phrase");

    failFakeReads(() => false);
    await saveFromBar();
    expect(rows().video).toMatchObject({ LIVE_TEST_MODE: true, SMARTPHONE_PAN_START: 0.25 });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("remet un mode, puis tous, après confirmation", async () => {
    reset({ ...gameplay, VOICE_STREAMED_LLM: true, VOICE_INCREMENTAL_OUTPUT: true }, { ...videoTriggerDefaults, LIVE_TEST_MODE: true, SMARTPHONE_PAN_START: 0.1 });
    await open();
    const active = screen.getByRole("region", { name: "Modes actifs" });
    expect(active).toHaveTextContent("3 modes actifs");
    expect(active).toHaveTextContent("En jeu : Allumé · habituel : Éteint");

    fireEvent.click(screen.getByRole("button", { name: "Remettre : Parler dès la première phrase" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler" }));
    expect(screen.queryByTestId("unsaved-bar")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remettre : Parler dès la première phrase" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remettre" }));
    await saveBar();
    expect(fakeWrites()).toEqual([]);
    expect(active).toHaveTextContent("à enregistrer : Éteint");

    fireEvent.click(screen.getByRole("button", { name: "Tout remettre" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remettre" }));
    await waitFor(() => expect(field("Noter les vidéos pendant l’appel")).not.toBeChecked());
    await saveFromBar();
    expect(rows()).toEqual({ gameplay, video: videoTriggerDefaults });
    expect(active).toHaveTextContent("Aucun mode actif");
  });

  it("dit quand les modes ne sont pas lus, sans prétendre qu'aucun n'est actif", async () => {
    failFake("admin_settings", "lecture refusée");
    failFakeReads(() => true);
    renderAdmin(<TestModesPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Modes de test non lus (lecture refusée)");
    expect(screen.queryByText("Aucun mode actif")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("ferme les modes sans effet et dit pourquoi", async () => {
    reset({ ...gameplay, VOICE_HANDS_FREE: { ...gameplay.VOICE_HANDS_FREE, enabled: false } });
    await open();
    for (const name of ["Comment détecter une interruption", "Silence compté depuis", "Finir la phrase avant de s’arrêter", "Départ du cadrage vertical"]) expect(field(name)).toBeDisabled();
    expect(field("Parler dès la première phrase")).toBeEnabled();
  });

  it("bloque la page pendant une relecture et pendant l'enregistrement, puis la rend", async () => {
    await open();
    const held = () => (screen.getByTestId("test-modes-page").parentElement as HTMLElement).inert;
    await waitFor(() => expect(held()).toBeFalsy());
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    expect(held()).toBe(true);
    await waitFor(() => expect(held()).toBe(false));

    failFakeReads(() => true);
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    expect(held()).toBe(true);
    expect(await screen.findByRole("alert")).toHaveTextContent("peut dater");
    expect(held()).toBe(false);
    failFakeReads(() => false);

    for (const name of ["Parler dès la première phrase", "Noter les vidéos pendant l’appel"]) {
      fireEvent.click(field(name));
      fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
      await waitFor(() => expect(held()).toBe(true));
      await waitFor(() => expect(held()).toBe(false));
      expect(screen.queryByTestId("unsaved-bar")).toBeNull();
    }
  });

  it("ne compte pas comme actif un départ de cadrage sans effet, et le dit", async () => {
    reset(gameplay, { ...videoTriggerDefaults, SMARTPHONE_PAN_START: 0.1 });
    await open();
    const active = screen.getByRole("region", { name: "Modes actifs" });
    expect(active).toHaveTextContent("Aucun mode actif");
    expect(active).toHaveTextContent("Réglé : 10 % · habituel : 50 %");
    expect(active).toHaveTextContent("Sans effet tant que le format n’est pas vertical.");
    expect(active).not.toHaveTextContent("En jeu");
    expect(active).not.toHaveTextContent("Tout est à sa valeur habituelle");

    choose("Format des vidéos sur téléphone", "Vertical 9:16 plein écran (panoramique au doigt)");
    await saveFromBar();
    expect(active).toHaveTextContent("2 modes actifs");
    expect(active).toHaveTextContent("En jeu : 10 %");
    expect(active).not.toHaveTextContent("Sans effet");
  });

  it("dit qu'un mode de voix est sans effet quand le micro n'est pas toujours ouvert", async () => {
    reset({ ...gameplay, VOICE_HANDS_FREE: { ...gameplay.VOICE_HANDS_FREE, enabled: false, softInterruptMs: 2000 } });
    await open();
    expect(screen.getByRole("region", { name: "Modes actifs" })).toHaveTextContent("Sans effet tant que « Micro toujours ouvert » est éteint");
  });
});
