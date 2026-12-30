import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failFakeReads, fakeRow, fakeWrites, setFakeReport, setFakeRow } from "@/test/fakeAdminSettings";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeAnswer, setFakeTable } from "@/test/fakeAdminClient";
import { persistAdminEnvironment } from "@/services/environmentContext";
import { renderAdmin, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { FESTIVAL_BUDGET_KEY, festivalDefaults } from "@/services/festivalBudget";
import type { Incident } from "@/services/incidentAlerts";
import { getDefaultGameplaySettings, videoTriggerDefaults } from "@/services/settingsService";
import { activeTestModes } from "@/components/admin/testModes/testModes";
import { hashStationCode } from "@/services/conversationSeats";
import CockpitPage from "./CockpitPage";
import { notCallable } from "./callReads";
import { incidentsOfTheDay } from "./cockpitReads";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const session = {
  id: "partie-1", name: "Station 1", started_at: "2026-12-24T09:00:00Z", ended_at: "2026-12-24T09:09:40Z", duration_seconds: 580,
  game_over_reason: "user_end_experience", tester_label: null, test_invitation_id: null, environment_id: TEST_ENVIRONMENT,
  conversation_log: [{ role: "user", content: "a" }, { role: "max", content: "b" }], personnage_appele: "max", active_character: "max",
};
const tile = (name: string) => screen.getByText(name).closest(".adm2-stat")!;
const live = (seats: Array<{ kind: "video" | "voice" }>, enabled = true) => ({
  limits: { enabled, videoMax: 2, voiceMax: 18 }, today: {},
  seats: seats.map((seat, index) => ({ sessionId: `s${index}`, stationId: null, acquiredAt: "", heartbeatAt: "", stale: false, ...seat })),
});

describe("Cockpit", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetFakeAdminClient();
    setFakeReport("admin_festival_report", FESTIVAL_BUDGET_KEY, festivalDefaults);
    setFakeAnswer("admin_conversation_occupancy", live([{ kind: "video" }, { kind: "voice" }, { kind: "voice" }]));
    setFakeAnswer("admin_incident_alerts", { settings: { enabled: true }, watching: true, lastError: null, incidents: [] });
    setFakeTable("sessions", [session]);
    setFakeAnswer("get_published_active_characters", ["max", "emma", "ava", "leo"]);
    setFakeAnswer("get_character_runtime_readiness_for_environment", ({ p_character_key: key }: { p_character_key: string }) =>
      [{ character_key: key, ready: key === "max" || key === "emma" }]);
  });
  afterEach(cleanup);

  it("montre l'état du jeu sans rien écrire", async () => {
    renderAdmin(<CockpitPage outputMode="streaming_avatar" />);
    await waitFor(() => expect(tile("Joueurs en ce moment")).toHaveTextContent("3 sur 20 places"));
    expect(tile("Joueurs en ce moment")).toHaveTextContent("1 en vidéo, 2 en voix");
    await waitFor(() => expect(tile("Pannes, 24 heures")).toHaveTextContent("Aucune panne vue"));
    const row = (await screen.findByRole("link", { name: "Station 1" })).closest("tr")!;
    expect(row).toHaveTextContent("Max");
    expect(row).toHaveTextContent("9 min 40");
    expect(row).toHaveTextContent("Raccroché");
    const people = within(screen.getByRole("region", { name: "Personnages" }));
    expect((await people.findAllByRole("listitem")).map((item) => item.textContent)).toEqual([
      expect.stringContaining("Max"), expect.stringContaining("Emma"), expect.stringMatching(/Ava.*Inactif/), expect.stringMatching(/Léo.*Inactif/),
    ]);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("dit qu'une lecture a échoué, jamais zéro ni « rien à faire »", async () => {
    failFake("admin_conversation_occupancy");
    failFake("admin_incident_alerts");
    failFake("posthog-latency-stats");
    failFake("cinematic_feedback");
    renderAdmin(<CockpitPage outputMode="tts" />);
    await waitFor(() => expect(tile("Joueurs en ce moment")).toHaveTextContent("Pas de mesureOccupation indisponible"));
    await waitFor(() => expect(tile("Pannes, 24 heures")).toHaveTextContent("Pas de mesureAlertes indisponibles"));
    await waitFor(() => expect(tile("Temps de réponse")).toHaveTextContent("Pas de mesurePostHog ne répond pas"));
    expect(await screen.findByText("Retours vidéo : lecture impossible")).toBeInTheDocument();
  });

  it("ne rassure pas quand rien n'est surveillé, ni quand les réglages sont illisibles", async () => {
    setFakeAnswer("admin_incident_alerts", { settings: { enabled: false }, watching: true, lastError: null, incidents: [] });
    failFakeReads((key) => key === "");
    renderAdmin(<CockpitPage outputMode="streaming_avatar" />);
    await waitFor(() => expect(tile("Pannes, 24 heures")).toHaveTextContent("Pas de mesureAlertes éteintes : rien n’est surveillé"));
    expect(await screen.findByText("Modes de test : lecture impossible")).toBeInTheDocument();
    expect(await screen.findByText(/Réglages illisibles/)).toBeInTheDocument();
    expect(screen.queryByTestId("calls-max")).toBeNull();
    cleanup();
    setFakeAnswer("admin_incident_alerts", { settings: { enabled: true }, watching: true, lastError: "requête refusée", incidents: [] });
    renderAdmin(<CockpitPage outputMode="streaming_avatar" />);
    await waitFor(() => expect(tile("Pannes, 24 heures")).toHaveTextContent("La surveillance est en erreur : requête refusée"));
  });

  it("dit ce que chaque personnage aura, et que ce navigateur reste en voix sans être une station", async () => {
    const limits = { enabled: true, videoMax: 2, voiceMax: 18, stations: [{ id: "s1", label: "Tablette", codeHash: await hashStationCode("code-de-la-station-1") }] };
    setFakeRow("concurrency_limits", TEST_ENVIRONMENT, limits);
    renderAdmin(<CockpitPage outputMode="streaming_avatar" />);
    expect(await screen.findByText(/Ce navigateur n’est pas une station/)).toBeInTheDocument();
    expect(await screen.findByTestId("calls-max")).toHaveTextContent("Max");
    expect(screen.getByTestId("calls-leo")).toHaveTextContent("Pas appelableSon interrupteur « Actif » est éteint.");
    cleanup();
    localStorage.setItem("ava_station_code", "code-de-la-station-1");
    renderAdmin(<CockpitPage outputMode="streaming_avatar" />);
    expect(await screen.findByText(/Ce navigateur est la station « Tablette »/)).toBeInTheDocument();
  });

  it("porte le mot de passe du site, modifiable en production seulement", async () => {
    renderAdmin(<CockpitPage outputMode="tts" />);
    const card = () => within(screen.getByRole("region", { name: "Mot de passe du site public" }));
    expect(card().getByText(/Se change depuis la production/)).toBeInTheDocument();
    expect(card().queryByPlaceholderText("Nouveau mot de passe")).toBeNull();
    cleanup();
    persistAdminEnvironment("prod", "admin");
    renderAdmin(<CockpitPage outputMode="tts" />);
    fireEvent.change(card().getByPlaceholderText("Nouveau mot de passe"), { target: { value: "un-mot-de-passe" } });
    await saveFromBar();
    // One value, on production, and only its hash.
    expect(fakeWrites()).toMatchObject([{ key: "public_access.password", environment_id: "prod" }]);
    expect(fakeWrites()[0].value).not.toContain("un-mot-de-passe");
  });

  it("relit le budget juste avant de passer tout le monde en voix, et demande d'abord", async () => {
    setFakeRow(FESTIVAL_BUDGET_KEY, TEST_ENVIRONMENT, { ...festivalDefaults, envelopeUsd: 800 });
    setFakeAnswer("admin_conversation_occupancy", live([], false));
    renderAdmin(<CockpitPage outputMode="streaming_avatar" />);
    const button = await screen.findByRole("switch", { name: "Passer tout le monde en voix" });
    // Someone else changes the envelope after this page was read.
    setFakeRow(FESTIVAL_BUDGET_KEY, TEST_ENVIRONMENT, { ...festivalDefaults, envelopeUsd: 2500 });
    fireEvent.click(button);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler" }));
    expect(fakeWrites()).toEqual([]);
    fireEvent.click(button);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Passer en voix" }));
    await waitFor(() => expect(fakeRow(FESTIVAL_BUDGET_KEY, TEST_ENVIRONMENT)).toEqual({ ...festivalDefaults, envelopeUsd: 2500, voiceEverywhere: true }));
    // Nothing was typed here: the envelope of the other person leaves no draft behind.
    await waitFor(() => expect(button).toBeChecked());
    expect(screen.queryByTestId("unsaved-bar")).toBeNull();
  });
});

describe("lectures du Cockpit", () => {
  it("n'ouvre Ava et Léo qu'avec leur interrupteur et la version publiée du Game Master", () => {
    const state = (key: string, active: boolean, missing: string[] = []) => ({ key, name: key, portrait: null, active, missing });
    expect(notCallable(state("max", true), true, [])).toBeNull();
    // Switched on, but the game finds the profile unready: nobody can call, Max included.
    expect(notCallable(state("max", true, ["Portrait"]), false, [])).toBe("Son profil est incomplet. Il manque : Portrait.");
    expect(notCallable(state("leo", true), true, ["max", "emma"])).toBe("Absent de la version publiée du Game Master.");
    expect(notCallable(state("leo", true), true, ["leo"])).toBeNull();
    expect(notCallable(state("leo", false, ["Avatar vidéo"]), false, ["leo"])).toContain("Il manque : Choix vidéo (« Pas de vidéo » convient).");
  });

  it("compte les pannes des dernières 24 heures et celles encore ouvertes", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const incident = (id: number, lastSeenAt: string, closedAt: string | null) => ({ id, lastSeenAt, closedAt }) as Incident;
    const kept = incidentsOfTheDay([
      incident(1, "2026-12-24T11:00:00Z", "2026-12-24T11:10:00Z"), incident(2, "2026-12-20T11:00:00Z", null), incident(3, "2026-12-23T11:00:00Z", "2026-12-23T11:10:00Z"),
    ], now);
    expect(kept.map(({ id }) => id)).toEqual([1, 2]);
  });

  it("ne compte comme mode de test que ce qui n'est pas à sa valeur habituelle", () => {
    const gameplay = getDefaultGameplaySettings();
    expect(activeTestModes({ gameplay, video: videoTriggerDefaults })).toEqual([]);
    expect(activeTestModes({ gameplay: { ...gameplay, VOICE_STREAMED_LLM: true }, video: { ...videoTriggerDefaults, SMARTPHONE_PAN_START: 20 } }).map(({ id }) => id))
      .toEqual(["modes-test-voix-premiere-phrase"]);
  });
});
