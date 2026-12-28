import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INCIDENT_ALERTS_KEY, incidentDefaults, saveIncidentSettings, type Incident } from "@/services/incidentAlerts";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeAnswer, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeReport, setFakeRow } from "@/test/fakeAdminSettings";
import AlertsPage from "./AlertsPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), message: vi.fn() } }));
const { toast } = await import("sonner");

const saved = { ...incidentDefaults, enabled: true, serviceErrors: 4 };
const now = new Date().toISOString();
const incident = (over: Partial<Incident>): Incident =>
  ({ id: 1, kind: "service", subject: "stt", firstSeenAt: now, lastSeenAt: now, closedAt: null, outcome: null, calls: 2, sent: true, ...over });
const report = (over: object = {}) => setFakeAnswer("admin_incident_alerts", { settings: saved, incidents: [], watching: true, lastError: null, ...over });
const open = async () => {
  renderAdmin(<AlertsPage />);
  const page = await screen.findByTestId("alerts-page");
  await waitFor(() => expect(within(page).queryByText("Lecture des alertes…")).toBeNull());
  await waitFor(() => expect(within(page).getByRole("button", { name: "Rafraîchir" })).toBeEnabled());
  return page;
};
const nowCard = () => screen.getByRole("region", { name: "En ce moment" });
const tile = (name: string) => screen.getAllByText(name).map((node) => node.closest(".adm2-stat")).find(Boolean) as HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  resetFakeAdminClient([{ key: INCIDENT_ALERTS_KEY, environment_id: TEST_ENVIRONMENT, value: saved }]);
  setFakeReport("admin_incident_alerts", INCIDENT_ALERTS_KEY, incidentDefaults);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Alerts page of the new admin", () => {
  it("shows every setting of the inventory and writes nothing on opening", async () => {
    const page = await open();
    await screen.findByLabelText("Recevoir les alertes sur Telegram");
    expect(missingSettings("alertes", page, (id) => !id.startsWith("alertes-"))).toEqual([]);
    expect([fakeWrites(), fakeOtherWrites()]).toEqual([[], []]);
    expect(within(nowCard()).getByText("Aucune panne en cours")).toBeInTheDocument();
  });

  it("puts open incidents first, with severity, what to do and where", async () => {
    report({ incidents: [incident({}), incident({ id: 2, kind: "video", subject: "calls", sent: false }), incident({ id: 3, subject: "tts", closedAt: now, outcome: "recovered" })] });
    await open();
    const card = nowCard();
    expect(within(card).getByText("2 pannes en cours")).toBeInTheDocument();
    expect(within(card).getAllByRole("listitem")).toHaveLength(2);
    expect(within(card).getByText("Transcription en panne")).toBeInTheDocument();
    expect(within(card).getByText("Grave")).toBeInTheDocument();
    expect(within(card).getAllByText("À faire :")).toHaveLength(2);
    expect(within(card).getAllByRole("link").length).toBeGreaterThan(0);
    expect(within(screen.getByRole("table", { name: "Dernières pannes" })).getAllByRole("row")).toHaveLength(4);
  });

  it.each([
    ["alerts switched off", () => report({ settings: { ...saved, enabled: false } }), /Alertes éteintes/],
    ["a watch that is not installed", () => report({ watching: false }), /Surveillance non installée/],
    ["a watch in error", () => report({ lastError: "délai dépassé" }), /délai dépassé/],
    ["a report that cannot be read", () => failFake("admin_incident_alerts"), /Alertes indisponibles/],
  ])("never says all is well with %s", async (_name, arrange, message) => {
    arrange();
    await open();
    expect(within(nowCard()).getByText("État inconnu")).toBeInTheDocument();
    expect(within(nowCard()).getByRole("alert").textContent).toMatch(message);
    expect(screen.queryByText("Aucune panne en cours")).toBeNull();
  });

  it("stops at a field a colleague changed meanwhile, even once reread, then replaces it on demand", async () => {
    const page = await open();
    await openFolds(page);
    const field = page.querySelector("#alertes-erreurs-service") as HTMLInputElement ?? (await screen.findAllByRole("spinbutton"))[0] as HTMLInputElement;
    fireEvent.change(field, { target: { value: "7" } });
    fireEvent.blur(field);
    const change = (await saveBar());
    const theirs = { ...saved, serviceErrors: 9, enabled: false };
    setFakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT, theirs);
    fireEvent.click(within(page).getByRole("button", { name: "Rafraîchir" }));
    await waitFor(() => expect(within(page).getByRole("button", { name: "Rafraîchir" })).toBeEnabled());
    const save = () => fireEvent.click(within(change).getByRole("button", { name: "Enregistrer" }));
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/quelqu’un d’autre a changé entre-temps .*maintenant : 9/)));
    expect(fakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT)).toEqual(theirs);
    save();
    await waitFor(() => expect(fakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT)).toMatchObject({ serviceErrors: 7, enabled: false }));
  });

  it("saves the same object as the current panel and keeps what a colleague changed", async () => {
    await saveIncidentSettings(TEST_ENVIRONMENT, { ...saved, mutedReplies: 5 });
    const expected = fakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT) as object;
    setFakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT, saved);
    const page = await open();
    openFolds(page);
    fireEvent.change(await screen.findByLabelText("Réponses ratées de suite"), { target: { value: "5" } });
    await saveBar();
    setFakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT, { ...saved, videoCalls: 7 });
    await saveFromBar();
    expect(fakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT)).toEqual({ ...expected, videoCalls: 7 });
  });

  it("keeps the draft and says it when the save cannot read the stored settings", async () => {
    const page = await open();
    openFolds(page);
    fireEvent.change(await screen.findByLabelText("Réponses ratées de suite"), { target: { value: "5" } });
    failFakeReads((key) => key === INCIDENT_ALERTS_KEY);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByLabelText("Réponses ratées de suite")).toHaveValue(5);
    expect(fakeRow(INCIDENT_ALERTS_KEY, TEST_ENVIRONMENT)).toEqual(saved);
  });

  it("says in plain words that a character could not answer, and why", async () => {
    setFakeTable("voice_error_events", [{ id: "e2", created_at: now, component: "llm", error_type: "character_rescue_line", provider: "openrouter", session_id: "partie-2", environment_id: TEST_ENVIRONMENT, metadata_json: { error_message: "LLM error: 503", metadata: { character: "emma" } } }]);
    await open();
    expect(screen.getByRole("region", { name: "Erreurs récentes" })).toHaveTextContent("Emma a dit une phrase de secours au lieu de répondre : LLM error: 503");
  });

  it("links an error to its session and says a journal that was not read, never zero", async () => {
    setFakeTable("voice_error_events", [{ id: "e1", created_at: now, component: "stt", error_type: "stt_connection", provider: "gradium", session_id: "partie-1", environment_id: TEST_ENVIRONMENT, metadata_json: { locale: "fr" } }]);
    failFake("voice_turn_events");
    await open();
    expect(screen.getByRole("link", { name: "Voir la partie" }).getAttribute("href")).toContain("partie-1");
    expect(tile("Erreurs voix")).toHaveTextContent("1");
    expect(tile("Solutions de secours")).toHaveTextContent("Lecture impossible");
    expect(screen.getByText("Chiffres incomplets.").closest("[role=alert]")).toHaveTextContent("les tours de parole");
  });

  it("filters the signals by session language", async () => {
    setFakeTable("voice_error_events", ["fr", "en"].map((locale) => ({ id: locale, created_at: now, component: "stt", error_type: `erreur_${locale}`, provider: "gradium", session_id: null, environment_id: TEST_ENVIRONMENT, metadata_json: { locale } })));
    await open();
    expect(screen.getByText(/erreur_fr/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Langue de session des alertes"), { target: { value: "en" } });
    expect(screen.queryByText(/erreur_fr/)).toBeNull();
    expect(screen.getByText(/erreur_en/)).toBeInTheDocument();
  });

  it("says why a test message did not leave", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false }), { status: 500 })));
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Envoyer un message d’essai" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Message non envoyé (500)."));
  });
});
