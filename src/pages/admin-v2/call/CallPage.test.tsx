import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NewsletterSettingsPanel } from "@/components/admin/NewsletterSettingsPanel";
import GameMasterConfigTab from "@/components/GameMasterConfigTab";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { getDefaultGameplaySettings, type GameplaySettings } from "@/services/settingsService";
import { normalizeSpeechPace } from "@/services/speechPace";
import CallPage from "./CallPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const KEY = "ava_gameplay_settings";
const NEWS = "ava_newsletter_settings";
const defaults = getDefaultGameplaySettings();
const stored: GameplaySettings = { ...defaults, SPEECH_PACE: normalizeSpeechPace(defaults.SPEECH_PACE), VOICE_HANDS_FREE: { ...defaults.VOICE_HANDS_FREE, enabled: true } };
const news = { ENABLED: false, SUBSCRIBE_URL: "https://news.example.test/subscribe" };
const reset = (gameplay: unknown = stored) => {
  localStorage.clear();
  resetFakeAdminClient([{ key: KEY, environment_id: TEST_ENVIRONMENT, value: gameplay }, { key: NEWS, environment_id: TEST_ENVIRONMENT, value: news }]);
  setFakeTable("character_runtime_profiles", []);
};
const open = async () => {
  renderAdmin(<CallPage />);
  await screen.findByRole("list", { name: "Déroulé d’un appel" });
  openFolds();
};
const field = (name: string) => screen.getByLabelText(name);
const change = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const row = () => fakeRow(KEY, TEST_ENVIRONMENT) as GameplaySettings;

describe("Appel & rythme, nouvel admin", () => {
  beforeEach(() => reset());
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    await open();
    expect(missingSettings("appel", screen.getByTestId("call-page"))).toEqual([]);
    expect(screen.getByTestId("call-page")).toHaveTextContent("sans sous-titres");
    expect(screen.getByRole("link", { name: "Personnages" })).toHaveAttribute("href", expect.stringContaining("/admin/"));
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre le même objet que l'admin actuel", async () => {
    await open();
    change("Durée maximale de l’appel", "900");
    change("Échanges avant le raccourci d’appel", "50");
    change("Formules d’au revoir", "Au revoir\nau revoir\nSalut");
    change("Silence avant la réponse", "850");
    change("Attente en plus si le joueur hésite", "400");
    change("Mots nécessaires pour interrompre", "3");
    fireEvent.click(field("Questionnaire à la voix"));
    expect(screen.getByRole("list", { name: "Déroulé d’un appel" })).toHaveTextContent("Appel, 15 min au plusMicro toujours ouvertQuestionnaireÀ la voix");
    expect(screen.getByText(/1 formule ne sera pas gardée/)).toBeInTheDocument();
    await saveFromBar();
    const mine = row();
    expect(mine).toMatchObject({ TIMEOUT_SECONDS: 900, CALL_SHORTCUT_AFTER_EXCHANGES: 20, CALL_FAREWELL_PHRASES: ["Au revoir", "Salut"], QUESTIONNAIRE_MODE: "conversational" });

    cleanup();
    reset();
    renderAdmin(<GameMasterConfigTab />);
    fireEvent.change(await screen.findByLabelText("Échanges avant le raccourci d’appel"), { target: { value: "50" } });
    change("Formules d’au revoir", "Au revoir\nau revoir\nSalut");
    fireEvent.click(field("Questionnaire conversationnel"));
    await saveFromBar();
    // The sliders of the current panel do not move in jsdom: their three fields are laid on its object.
    expect(mine).toEqual({ ...row(), TIMEOUT_SECONDS: 900, VOICE_HANDS_FREE: { ...row().VOICE_HANDS_FREE, endOfSpeechMs: 850, hesitationExtraMs: 400, bargeInMinWords: 3 } });
  });

  it("garde ce qu'une autre personne a changé ailleurs", async () => {
    await open();
    setFakeRow(KEY, TEST_ENVIRONMENT, { ...stored, RAG_TOP_K: 17, VOICE_STREAMED_LLM: true, VOICE_HANDS_FREE: { ...stored.VOICE_HANDS_FREE, softInterruptMs: 2000 } });
    change("Silence avant la réponse", "850");
    await saveFromBar();
    expect(row()).toMatchObject({ RAG_TOP_K: 17, VOICE_STREAMED_LLM: true, VOICE_HANDS_FREE: { softInterruptMs: 2000, endOfSpeechMs: 850 } });
  });

  it("enregistre les nouvelles à part, avec leur adresse, comme l'admin actuel", async () => {
    await open();
    fireEvent.click(field("Envoyer les inscriptions à Memoways"));
    expect(await saveBar()).toHaveTextContent("Nouvelles de Gamiways");
    await saveFromBar();
    const mine = fakeRow(NEWS, TEST_ENVIRONMENT);
    expect(mine).toMatchObject({ ENABLED: true, SUBSCRIBE_URL: news.SUBSCRIBE_URL });
    expect(fakeWrites().map(({ key }) => key)).toEqual([NEWS]);

    cleanup();
    reset();
    renderAdmin(<NewsletterSettingsPanel />);
    await waitFor(() => expect(localStorage.length).toBeGreaterThan(0));
    fireEvent.click(screen.getByLabelText("Envoyer les demandes Nouvelles de Gamiways"));
    await saveFromBar();
    expect(mine).toEqual(fakeRow(NEWS, TEST_ENVIRONMENT));
  });

  it("dit la raison quand les réglages ne sont pas lus, et ne laisse rien enregistrer", async () => {
    failFake("admin_settings", "lecture refusée");
    failFakeReads(() => true);
    renderAdmin(<CallPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Réglages de l’appel non lus (lecture refusée). Rien ne peut être enregistré.");
    expect(screen.queryByLabelText("Durée maximale de l’appel")).toBeNull();
  });

  it("allume le panneau « Qui est qui ? », éteint par défaut, comme l'admin actuel", async () => {
    const label = "Panneau « Qui est qui ? »";
    await open();
    expect(field(label)).not.toBeChecked();
    fireEvent.click(field(label));
    await saveFromBar();
    const mine = row();
    expect(mine).toEqual({ ...stored, SHOW_WHO_IS_WHO: true });

    cleanup();
    reset();
    renderAdmin(<GameMasterConfigTab />);
    fireEvent.click(await screen.findByRole("switch", { name: label }));
    await saveFromBar();
    expect(row()).toEqual(mine);
  });

  it("garde le brouillon quand l'enregistrement est refusé", async () => {
    await open();
    change("Durée maximale de l’appel", "900");
    failFakeReads(() => true);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(within(screen.getByTestId("unsaved-bar")).getByRole("button", { name: "Enregistrer" })).toBeEnabled());
    expect(field("Durée maximale de l’appel")).toHaveValue("900");
    expect(fakeWrites()).toEqual([]);
  });

  it("ferme les réglages sans effet et dit pourquoi", async () => {
    await open();
    fireEvent.click(field("Le joueur peut couper la parole"));
    expect(field("Mots nécessaires pour interrompre")).toBeDisabled();
    fireEvent.click(field("Micro toujours ouvert"));
    for (const name of ["Silence avant la réponse", "Attente en plus si le joueur hésite", "Le joueur peut couper la parole"]) expect(field(name)).toBeDisabled();
    expect(screen.getAllByText("Seulement avec « Micro toujours ouvert ».")).toHaveLength(4);
    fireEvent.click(field("Questionnaire à la fin"));
    expect(field("Questionnaire à la voix")).toBeDisabled();
    expect(screen.getByRole("list", { name: "Déroulé d’un appel" })).toHaveTextContent("Le joueur appuie pour parlerQuestionnaireCoupé");
  });

  it("montre les modes de test actifs, sans les régler ici", async () => {
    reset({ ...stored, VOICE_STREAMED_LLM: true, VOICE_HANDS_FREE: { ...stored.VOICE_HANDS_FREE, softInterruptMs: 2000 } });
    await open();
    const modes = screen.getByRole("region", { name: "Modes de test actifs" });
    expect(modes).toHaveTextContent("2 modes de test changent l’appel");
    expect(modes).toHaveTextContent("Parler dès la première phrase : Allumé");
    expect(within(modes).getByRole("link", { name: "Modes de test" })).toHaveAttribute("href", "/admin/tests/modes");
    expect(within(modes).queryByRole("switch")).toBeNull();
  });

  it("bloque la page pendant une relecture et pendant l'enregistrement, puis la rend", async () => {
    await open();
    const held = () => (screen.getByTestId("call-page").parentElement as HTMLElement).inert;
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

    for (const name of ["Questionnaire à la fin", "Envoyer les inscriptions à Memoways"]) {
      fireEvent.click(field(name));
      fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
      await waitFor(() => expect(held()).toBe(true));
      await waitFor(() => expect(held()).toBe(false));
      expect(screen.queryByTestId("unsaved-bar")).toBeNull();
    }
  });
});
