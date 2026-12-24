import type { ReactNode } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sharedTelemetry } from "@/components/admin/telemetry/telemetryChoices";
import { readVoiceTurnPage } from "@/lib/mcp/voiceTurnQuery";
import { renderAdmin, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeAdminClient, fakeOtherWrites, resetFakeAdminClient, setFakeAnswer, setFakeTable } from "@/test/fakeAdminClient";
import { fakeWrites } from "@/test/fakeAdminSettings";
import InternalTelemetryPage from "./InternalTelemetryPage";
import PosthogLatencyPage from "./PosthogLatencyPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/lib/mcp/voiceTurnQuery", async (original) => {
  const real = await original<typeof import("@/lib/mcp/voiceTurnQuery")>();
  return { ...real, readVoiceTurnPage: vi.fn(real.readVoiceTurnPage) };
});
// Sizes do not exist in jsdom: the figures are read in the tables.
vi.mock("recharts", () => {
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Nothing = () => null;
  return { ResponsiveContainer: Box, LineChart: Box, BarChart: Box, Line: Nothing, Bar: Nothing, CartesianGrid: Nothing, Tooltip: Nothing, XAxis: Nothing, YAxis: Nothing };
});

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
const metric = (p50: number | null, p95: number | null, measured = 3) => ({ p50, p95, measured });
const slowTurn = {
  turnId: "partie-1:4", sessionId: "partie-1", timestamp: ago(2), turnIndex: 4, character: "max", model: "modele-a", stt: "gradium", tts: "elevenlabs", video: "anam", videoModel: "avatar-1", videoStatus: "started",
  browser: "WebKit", device: "tablet", responseReadyMs: 1500, firstSoundMs: 2100, endToEndMs: 8200, sttMs: 400, ragMs: 200, maxMs: 900, ttsMs: null, videoMs: 700, blocker: "max_llm", severity: "failed", fallback: false,
};
const posthog = (over: object = {}) => ({
  source: "PostHog", hasData: true, freshAt: ago(0), period: { key: "24h", from: ago(24), to: ago(0) }, dashboardUrl: "https://example.test",
  totals: { sessions: 2, turns: 3, errors: 1, errorRate: 1 / 3, fallbacks: 0, fallbackRate: 0 },
  latency: { responseReady: metric(1200, 2500), firstSound: metric(1600, 3400), endToEnd: metric(2100, 4400), stt: metric(210, 440), rag: metric(160, 330), max: metric(720, 1500), tts: metric(310, 650), video: metric(null, null, 0), gmPost: metric(1900, 4000) },
  blockers: [{ key: "unknown", count: 9 }, { key: "max_llm", count: 2 }],
  providers: { models: [{ key: "modele-a", count: 3 }], stt: [{ key: "gradium", count: 3 }], tts: [], video: [], browsers: [], devices: [], characters: [{ key: "max", count: 3 }] },
  actions: { cinematics: { recommended: 5, played: 3, skipped: 2 }, handoffs: { proposed: 1, accepted: 1, refused: 0, executed: 1, blocked: 0 } },
  timeline: [{ timestamp: ago(3), turns: 3, responseReadyP50: 1100, responseReadyP95: 2000, firstSoundP50: 1600, firstSoundP95: 3000, endToEndP50: 2100, endToEndP95: 4400 }],
  slowestTurns: [slowTurn], turnIds: ["t0", "t1", "t2"], ...over,
});
const turns = (count: number, over: Record<string, unknown> = {}) => Array.from({ length: count }, (_, i) => ({
  id: `v${i}`, created_at: ago(20 - i), event_name: "voice_turn_completed", session_id: `s${i % 3}`, turn_id: `t${i}`, environment_id: TEST_ENVIRONMENT, context_type: "public", severity: "ok",
  metadata_json: { character: "max", max_model: i % 2 ? "modele-a" : "modele-b", stt_provider: "gradium", tts_provider: "elevenlabs", first_sound_status: "measured", t_stt_total_ms: 400, t_rag_total_ms: 200, t_max_llm_ms: 800, t_tts_total_ms: 300, t_turn_response_ready_ms: 1400, t_turn_voice_ready_ms: 4500, t_turn_end_to_end_ms: 9000, ...over },
}));

const ready = async () => { await waitFor(() => expect(screen.getByRole("button", { name: "Actualiser" })).toBeEnabled()); };
const openInternal = async () => { renderAdmin(<InternalTelemetryPage />); await screen.findByTestId("internal-telemetry-page"); await ready(); };
const openPosthog = async () => { renderAdmin(<PosthogLatencyPage />); await screen.findByTestId("posthog-latency-page"); await ready(); };
const view = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const invoke = vi.spyOn(fakeAdminClient.functions, "invoke");
const asked = () => (invoke.mock.calls as unknown as Array<[string, { body: Record<string, unknown> }]>).map(([, { body }]) => body);

beforeEach(() => {
  vi.clearAllMocks();
  sharedTelemetry.reset();
  resetFakeAdminClient();
  setFakeAnswer("posthog-latency-stats", posthog());
  setFakeTable("voice_turn_events", turns(12));
});
afterEach(cleanup);

describe("Internal telemetry page of the new admin", () => {
  it("shows the eight stages, says what is not measured, and writes nothing", async () => {
    await openInternal();
    expect(screen.getByText(/enregistré par Ava dans sa base/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Premier son" })).toHaveTextContent("4,50 s");
    expect(screen.getByRole("group", { name: "Écoute (STT)" })).toHaveTextContent("12 mesures");
    expect(screen.getByRole("group", { name: "Vidéo (voix intégrée)" })).toHaveTextContent("Pas de mesure");
    expect([fakeWrites(), fakeOtherWrites()]).toEqual([[], []]);
  });

  it("keeps the figures of each chart in a table, for the chosen stages", async () => {
    await openInternal();
    const table = () => screen.getByRole("table", { name: "Chiffres : évolution par étape", hidden: true });
    expect(within(table()).queryByText("Texte prêt")).toBeNull();
    const chips = screen.getByRole("group", { name: "Étapes affichées" });
    fireEvent.click(within(chips).getByRole("button", { name: "Texte prêt" }));
    expect(within(table()).getByText("Texte prêt")).toBeInTheDocument();
    expect(within(table()).getAllByText("1,40 s").length).toBeGreaterThan(0);
  });

  it("compares the services of the chosen stage", async () => {
    await openInternal();
    view("Comparer les services");
    fireEvent.change(screen.getByLabelText("Regrouper par"), { target: { value: "model" } });
    const table = screen.getByRole("table", { name: "Chiffres par service" });
    expect(within(table).getByText("modele-a")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Étape comparée"), { target: { value: "video" } });
    expect(screen.getByText(/étape non mesurée/)).toBeInTheDocument();
  });

  it("announces the limit the decision really uses and takes the budget into account", async () => {
    await openInternal();
    view("Contrôle interne");
    expect(screen.getByText("limite de la décision : p95 ≤ 5 s")).toBeInTheDocument();
    // 4,5 s: over the 4 s announced by the current panel, within what the decision accepts.
    expect(screen.queryByText("Au-dessus de la limite")).toBeNull();
    const line = screen.getByText(/p95 premier son 4500 ms ≤ 5000 ms/).closest("li") as HTMLElement;
    expect(within(line).getByText("Tenu")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Critères de la décision" })).getAllByRole("listitem")).toHaveLength(6);
    expect(screen.getByText(/budget par session à valider/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Budget maximum par session (USD)"), { target: { value: "1" } });
    expect(screen.queryByText(/budget par session à valider/)).toBeNull();
    expect(fakeWrites()).toEqual([]);
  });

  it("says a failed reading, and an empty period is not a zero", async () => {
    failFake("voice_turn_events", "droits insuffisants");
    await openInternal();
    expect(screen.getByRole("alert")).toHaveTextContent("Mesures AVA internes indisponibles pour cette période. droits insuffisants");
    expect(screen.queryByRole("group", { name: "Premier son" })).toBeNull();
    cleanup();
    resetFakeAdminClient();
    setFakeAnswer("posthog-latency-stats", posthog());
    await openInternal();
    expect(screen.getByText(/absence de données, pas une latence nulle/)).toBeInTheDocument();
  });

  it("still shows Ava's own measures when PostHog does not answer", async () => {
    failFake("posthog-latency-stats", "quota");
    await openInternal();
    expect(screen.getByRole("group", { name: "Premier son" })).toHaveTextContent("4,50 s");
    view("Contrôle interne");
    expect(screen.getByText(/la persistance ne peut pas être jugée/)).toBeInTheDocument();
  });
});

describe("V2 voice timeline", () => {
  const page = (offset: number, nextOffset: number | null) => ({
    events: [], invalidRows: 0, summary: { attempts: 0, gmObservations: 0, coverage: {}, byOrigin: {} }, page: { offset, limit: 100, nextOffset, cappedAt: 3000, capped: false },
  }) as unknown as Awaited<ReturnType<typeof readVoiceTurnPage>>;

  it("pages with the filters applied, not with those being typed", async () => {
    vi.mocked(readVoiceTurnPage).mockResolvedValue(page(0, 100));
    await openInternal();
    view("Chronologie vocale V2");
    const next = await screen.findByRole("button", { name: "Page suivante" });
    fireEvent.change(screen.getByLabelText("Identifiant du tour"), { target: { value: "t9" } });
    expect(screen.getByText("choix pas encore appliqués")).toBeInTheDocument();
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    await waitFor(() => expect(vi.mocked(readVoiceTurnPage).mock.lastCall?.[1]).toMatchObject({ offset: 100, environment: TEST_ENVIRONMENT }));
    expect(vi.mocked(readVoiceTurnPage).mock.lastCall?.[1].turn_id).toBeUndefined();
    const apply = screen.getByRole("button", { name: "Appliquer les filtres V2" });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);
    await waitFor(() => expect(vi.mocked(readVoiceTurnPage).mock.lastCall?.[1]).toMatchObject({ offset: 0, turn_id: "t9" }));
  });

  it("says a failed reading", async () => {
    vi.mocked(readVoiceTurnPage).mockRejectedValue(new Error("refus"));
    await openInternal();
    view("Chronologie vocale V2");
    expect(await screen.findByText(/Mesures V2 indisponibles/)).toBeInTheDocument();
    expect(screen.queryByText(/Aucune donnée V2/)).toBeNull();
  });
});

describe("PostHog latency page of the new admin", () => {
  it("shows the state first, and never calls « no slow stage » the worst one", async () => {
    await openPosthog();
    expect(screen.getByText(/regroupé par PostHog/)).toBeInTheDocument();
    const worst = screen.getByText("Étape qui bloque le plus").closest(".adm2-stat");
    expect(worst).toHaveTextContent("Texte du personnage (LLM)");
    expect(worst).toHaveTextContent("2 fois");
    expect(screen.getByRole("link", { name: "Ouvrir dans PostHog" })).toHaveAttribute("href", "https://eu.posthog.com/project/137897/dashboard");
    expect(within(screen.getByRole("list", { name: "Décomposition de la latence" })).getByText("aucune mesure")).toBeInTheDocument();
    expect([fakeWrites(), fakeOtherWrites()]).toEqual([[], []]);
  });

  it("changes the measure followed over time", async () => {
    await openPosthog();
    const table = () => screen.getByRole("table", { name: "Chiffres : évolution des latences", hidden: true });
    expect(table()).toHaveTextContent("2,10 s");
    fireEvent.change(screen.getByLabelText("Mesure de la chronologie"), { target: { value: "firstSound" } });
    expect(table()).toHaveTextContent("1,60 s");
  });

  it("opens the detail of a slow turn and links to its session", async () => {
    await openPosthog();
    view("Tours les plus lents");
    expect(screen.getByRole("link", { name: /partie/ }).getAttribute("href")).toContain("partie-1");
    expect(screen.getByText("Erreur")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Détail du tour 4/ }));
    const detail = screen.getByRole("group", { name: "Détail du tour 4" });
    expect(detail).toHaveTextContent("avatar-1");
    expect(detail).toHaveTextContent("Voix (TTS)non mesuré");
  });

  it("shows the breakdown, the actions and the comparison with Ava's own measures", async () => {
    await openPosthog();
    view("Répartition et actions");
    expect(within(screen.getByRole("table", { name: "Actions d’expérience" })).getAllByRole("row")).toHaveLength(9);
    fireEvent.change(screen.getByLabelText("Dimension technique"), { target: { value: "tts" } });
    expect(screen.getByText("Cette dimension n’est pas mesurée.")).toBeInTheDocument();
    view("Comparer avec l’interne");
    const row = within(screen.getByRole("table", { name: "Mêmes mesures dans PostHog et AVA interne" })).getByText("Tours").closest("tr");
    expect(row).toHaveTextContent("Tours312");
  });

  it("says PostHog is unavailable, and no event is not a zero", async () => {
    failFake("posthog-latency-stats", "quota dépassé");
    await openPosthog();
    expect(screen.getByRole("alert")).toHaveTextContent("PostHog indisponible. quota dépassé");
    expect(screen.queryByText("Sessions analysées")).toBeNull();
    cleanup();
    resetFakeAdminClient();
    setFakeAnswer("posthog-latency-stats", posthog({ hasData: false }));
    await openPosthog();
    expect(screen.getByText(/absence de données, pas une mesure égale à zéro/)).toBeInTheDocument();
    expect(screen.queryByText("Sessions analysées")).toBeNull();
  });

  it("says when the internal side of the comparison was not read", async () => {
    failFake("voice_turn_events");
    await openPosthog();
    view("Comparer avec l’interne");
    expect(screen.getByRole("alert")).toHaveTextContent("Comparaison interne non disponible");
  });
});

describe("Period and filters", () => {
  it("sends nothing before « Appliquer », then keeps the choices for the other page", async () => {
    await openPosthog();
    const before = invoke.mock.calls.length;
    fireEvent.change(screen.getByLabelText("Personnage"), { target: { value: "max" } });
    expect(screen.getByText("choix pas encore appliqués")).toBeInTheDocument();
    expect(invoke.mock.calls).toHaveLength(before);
    view("Appliquer les filtres");
    await ready();
    expect(asked().at(-1)).toMatchObject({ period: "24h", filters: { character: "max" }, include_sandbox: false });
    cleanup();
    await openInternal();
    expect(screen.getByLabelText("Personnage")).toHaveValue("max");
    expect(asked().at(-1)).toMatchObject({ filters: { character: "max" } });
    view("Réinitialiser");
    await ready();
    expect(asked().at(-1)).toMatchObject({ filters: {} });
  });

  it("reads again on a preset period or the sandboxes, and refuses an impossible custom period", async () => {
    await openInternal();
    view("7 jours");
    await waitFor(() => expect(asked().at(-1)).toMatchObject({ period: "7d" }));
    fireEvent.click(screen.getByLabelText("Inclure les sandboxes"));
    await waitFor(() => expect(asked().at(-1)).toMatchObject({ include_sandbox: true }));
    await ready();
    const before = invoke.mock.calls.length;
    view("Personnalisée");
    fireEvent.change(screen.getByLabelText("Début"), { target: { value: "2026-12-10T10:00" } });
    fireEvent.change(screen.getByLabelText("Fin"), { target: { value: "2026-12-09T10:00" } });
    expect(screen.getByRole("button", { name: "Appliquer les filtres" })).toBeDisabled();
    expect(invoke.mock.calls).toHaveLength(before);
    fireEvent.change(screen.getByLabelText("Fin"), { target: { value: "2026-12-11T10:00" } });
    view("Appliquer les filtres");
    await waitFor(() => expect(asked().at(-1)).toMatchObject({ period: "custom", from: new Date("2026-12-10T10:00").toISOString() }));
  });
});
