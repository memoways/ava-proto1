import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openFolds, renderAdmin } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

import LatencyBlockingTab from "@/components/LatencyBlockingTab";
import { blockingStep, waitEvolution } from "@/components/admin/latencyBlocking/latencyAnswer";
import { TooltipProvider } from "@/components/ui/tooltip";
import { aggregateLatencySession, aggregateLatencySessions, type SessionRow } from "@/services/latencyBlockingAnalysis";
import LatencyPage from "./LatencyPage";

const PATH = "/admin/qualite/latence-et-blocages";
const services = { max_ms: { serviceProvider: "openrouter", model: "modele-a" }, tts_ms: { serviceProvider: "voix-a", model: "modele-b" } };
const measured = (max: number, total: number, origin = "ptt_finalized") => ({
  rag_ms: 120, max_ms: max, tts_first_playback_ms: 300, tts_first_audio_ms: 300, total_ms: total, latency_origin: origin, first_sound_status: "measured", segmentServices: services,
});
const row = (id: string, day: string, pipelines: Array<Record<string, unknown> | null>, more: Record<string, unknown> = {}) => ({
  id, name: `Partie ${id}`, context_type: "sandbox", environment_id: "sandbox-ulrich", started_at: `2026-12-${day}T10:00:00Z`, ended_at: null, duration_seconds: 60,
  game_over_reason: "fin", tester_label: null, test_invitation_id: null, gm_post_turn_log: [],
  conversation_log: pipelines.flatMap((pipeline, index) => [
    { role: "user", spokenWith: "max", content: `Question ${index + 1}`, timestamp: index * 2 },
    { role: "max", spokenWith: "max", content: `Réponse ${index + 1}`, timestamp: index * 2 + 1, ...(pipeline ? { pipeline } : {}) },
  ]),
  ...more,
});
const SESSIONS = [
  row("aaaaaaaa", "01", [measured(500, 1000), measured(600, 1200)]),
  row("bbbbbbbb", "02", [measured(900, 1800), measured(1000, 2200)]),
  row("cccccccc", "03", [measured(1100, 2400), measured(1300, 2600)]),
  row("dddddddd", "04", [null]),
];
const usage = (session: string, cost: number | null = 0.02) => ({ session_id: session, feature_key: "character_reply", request_type: "chat", model: "modele-a", prompt_tokens: 100, completion_tokens: 20, total_tokens: 120, cost_usd: cost, status: "ok" });

const open = async (path = PATH) => {
  const view = renderAdmin(<LatencyPage />, path);
  await screen.findByText(/sessions? et \d+ tours? comparés/);
  await waitFor(() => expect(screen.queryByText("…")).toBeNull());
  return view;
};
const stat = (label: string) => screen.getAllByText(label).map((node) => node.closest(".adm2-stat")).find(Boolean) as HTMLElement;
const showTab = (name: string) => fireEvent.mouseDown(screen.getByRole("tab", { name }));
const picker = () => screen.getByRole("region", { name: "Sessions à comparer" });

describe("LatencyPage", () => {
  beforeEach(() => {
    resetFakeAdminClient();
    setFakeTable("sessions", SESSIONS);
    setFakeTable("llm_usage", [usage("aaaaaaaa"), usage("bbbbbbbb"), usage("cccccccc", null)]);
  });
  afterEach(cleanup);

  it("answers first: the wait, the step that blocks and since when, and writes nothing", async () => {
    await open();
    expect(stat("Attente médiane")).toHaveTextContent(/2\.00 s.*6 tours/);
    expect(stat("Attente p95")).toHaveTextContent("Cible 4 s tenue");
    expect(stat("Étape qui bloque")).toHaveTextContent(/Texte du personnage.*4 tours sur 6/);
    expect(stat("Depuis quand")).toHaveTextContent(/02\.12\.2026.*2 sessions de suite/);
    expect(screen.getByText(/4 sessions chargées, sandboxes incluses ; 3 avec mesures, 1 sans/)).toBeInTheDocument();
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("gives the same figures as the current panel", async () => {
    const classic = renderAdmin(<TooltipProvider><LatencyBlockingTab /></TooltipProvider>, PATH);
    await screen.findByText("Sessions (3)");
    await screen.findByText(/3 sélectionnée/);
    const waits = classic.container.textContent?.match(/p50 (.+? m?s) · p95 (.+? m?s)/);
    const cells = (root: ParentNode, first: string) => [...root.querySelectorAll("tr")].map((line) => [...line.children].map((cell) => cell.textContent)).find(([name, provider]) => name === first && provider === "openrouter")?.slice(1);
    const llm = cells(classic.container, "Personnage LLM");
    const pieces = [...classic.container.querySelectorAll("[aria-label$='Cliquer pour le détail.']")].map((node) => node.getAttribute("aria-label")?.match(/: (.+?) — /)?.[1]);
    const averages = [...classic.container.textContent!.matchAll(/latence moy\. ?([\d.]+ m?s)/gi)].map(([, value]) => value);
    cleanup();

    const { container } = await open();
    expect(waits).toBeTruthy();
    expect(stat("Attente médiane")).toHaveTextContent(waits![1]);
    expect(stat("Attente p95")).toHaveTextContent(waits![2]);
    expect(averages).toHaveLength(3);
    expect([...container.textContent!.matchAll(/latence moy\. ?([\d.]+ m?s)/gi)].map(([, value]) => value)).toEqual(averages);
    expect(pieces).toHaveLength(9);
    expect([...container.querySelectorAll(".adm2-lat-bar button")].map((node) => node.getAttribute("aria-label")?.match(/ : (.+?), /)?.[1])).toEqual(pieces);
    showTab("Par service");
    await screen.findByRole("region", { name: "Comparaison par segment et service" });
    const shown = cells(container, "Texte du personnage (LLM)");
    expect(llm?.slice(0, 6)).toEqual(shown?.slice(0, 6));
  });

  it("says that the sessions could not be read, and shows no figure", async () => {
    failFake("sessions");
    renderAdmin(<LatencyPage />, PATH);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Aucun chiffre ne peut être montré/);
    expect(screen.queryByText("Attente médiane")).toBeNull();
    expect(screen.queryByText(/Aucune mesure de latence disponible/)).toBeNull();
    failFakeOff();
    fireEvent.click(screen.getByRole("button", { name: "Rafraîchir" }));
    await waitFor(() => expect(stat("Attente médiane")).toHaveTextContent("2.00 s"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not say « none » before the answer, then says it", async () => {
    setFakeTable("sessions", [SESSIONS[3]]);
    renderAdmin(<LatencyPage />, PATH);
    expect(screen.queryByText(/Aucune mesure de latence disponible/)).toBeNull();
    expect(screen.getAllByText("…").length).toBeGreaterThan(3);
    expect(await screen.findByText(/Aucune mesure de latence disponible/)).toBeInTheDocument();
  });

  it("keeps origins apart and leaves estimates out of the median", async () => {
    setFakeTable("sessions", [
      row("aaaaaaaa", "01", [measured(500, 1000)]), row("bbbbbbbb", "02", [measured(500, 3000, "transcript_final")]), row("cccccccc", "03", [{ max_ms: 700, rag_ms: 100 }]),
    ]);
    await open();
    expect(screen.queryByText("Attente médiane")).toBeNull();
    expect(stat("Transcription finalisée")).toHaveTextContent(/3\.00 s.*1 tour\./);
    openFolds();
    expect(screen.getByText(/2\/3 tours · 1 estimations historiques/)).toBeInTheDocument();
    const table = screen.getByRole("region", { name: "Attente par session" });
    expect(within(table).getByText("Estimation (somme des étapes)").closest("tr")).toHaveTextContent(/800 ms/);
  });

  it("opens the session of the address, with links to its traces", async () => {
    await open(`${PATH}?session=bbbbbbbb`);
    const card = await screen.findByRole("region", { name: "Session ouverte" });
    expect(within(card).getByRole("link", { name: "Traces" }).getAttribute("href")).toMatch(/\?session=bbbbbbbb$/);
    expect(within(card).getByRole("link", { name: "Traces du tour 2" }).getAttribute("href")).toMatch(/session=bbbbbbbb&turn=2$/);
    expect(within(card).queryByText("Réponse 1")).toBeNull();
    fireEvent.click(within(card).getByRole("button", { name: "Voir la conversation" }));
    expect(within(card).getByText("Réponse 1")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("region", { name: "Session ouverte" })).toBeNull();
  });

  it("says when the session of the address has no measure", async () => {
    await open(`${PATH}?session=dddddddd`);
    expect(screen.getByText(/La session demandée par l’adresse n’a pas de mesure/)).toBeInTheDocument();
  });

  it("compares only the checked sessions", async () => {
    await open();
    fireEvent.click(within(picker()).getByRole("checkbox", { name: /Partie aaaaaaaa/ }));
    expect(screen.getByText("2 sessions et 4 tours comparés.")).toBeInTheDocument();
    expect(stat("Depuis quand")).toHaveTextContent("Cela a pu commencer avant");
    fireEvent.click(within(picker()).getByRole("button", { name: "Aucune" }));
    expect(screen.getByText(/Cochez des sessions dans la liste/)).toBeInTheDocument();
    expect(stat("Étape qui bloque")).toHaveTextContent("Aucune session cochée");
    fireEvent.click(within(picker()).getByRole("button", { name: "Tout" }));
    expect(screen.getByText("3 sessions et 6 tours comparés.")).toBeInTheDocument();
  });

  it("filters the sessions and resets the filters", async () => {
    await open();
    fireEvent.change(screen.getByLabelText("Blocage"), { target: { value: "without" } });
    expect(within(picker()).getByRole("heading")).toHaveTextContent("Sessions (1 / 3)");
    expect(screen.getByText(/2 écartées par les filtres/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Réinitialiser les filtres" }));
    expect(within(picker()).getByRole("heading")).toHaveTextContent("Sessions (3)");
    fireEvent.change(screen.getByLabelText("Période"), { target: { value: "custom" } });
    expect(screen.getByLabelText("Du")).toBeInTheDocument();
    expect(screen.getByLabelText("Au")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Min. tours personnage"), { target: { value: "9" } });
    expect(screen.getByText("Aucune session ne correspond aux filtres.")).toBeInTheDocument();
  });

  it("reads again without the sandboxes and says what is hidden", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: "Inclure les sandboxes" }));
    expect(await screen.findByText(/hors sandbox/)).toHaveTextContent("Les sessions sandbox sont masquées");
  });

  it("explains one piece of a bar and unfolds the turns", async () => {
    await open();
    const [piece] = screen.getAllByRole("button", { name: /^Texte du personnage \(LLM\) : 1\.20 s/ });
    fireEvent.click(piece);
    const sheet = screen.getByRole("complementary", { name: /Analyse : Texte du personnage/ });
    expect(sheet).toHaveTextContent(/800 ms/);
    expect(sheet).toHaveTextContent("openrouter");
    expect(sheet).toHaveTextContent("Hypothèses indicatives");
    fireEvent.click(within(sheet).getByRole("button", { name: "Fermer l’analyse" }));
    expect(screen.queryByRole("complementary", { name: /Analyse/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Afficher les tours, Partie cccccccc/ }));
    expect(screen.getByText("Tour #2")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Sévérité minimale"), { target: { value: "critical" } });
    expect(document.querySelectorAll(".adm2-lat-dim").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByLabelText("Répartition relative"));
    expect(screen.getByRole("region", { name: /Parts du cumul/ })).toHaveTextContent(/Texte du personnage \(LLM\) : \d+ %/);
  });

  it("marks a session in the figures of the evolution, and opens an extreme case", async () => {
    await open();
    showTab("Évolution par service");
    const table = await screen.findByRole("region", { name: "Chiffres par session, Texte du personnage (LLM)" });
    const name = within(table).getByRole("button", { name: "Partie aaaaaaaa" });
    fireEvent.click(name);
    expect(name).toHaveAttribute("aria-pressed", "true");
    showTab("Par service");
    fireEvent.click((await screen.findAllByRole("button", { name: /Ouvrir la session/ }))[0]);
    expect(await screen.findByRole("region", { name: "Session ouverte" })).toHaveTextContent("Partie cccccccc");
  });

  it("shows the cost of the tokens, and what it leaves out", async () => {
    await open();
    showTab("Coût en tokens");
    expect(await screen.findByText(/1 appel sans prix enregistré/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Tokens par agent et par modèle" })).toHaveTextContent(/character_reply.*modele-a/);
  });

  it("says that the tokens could not be read, without « none »", async () => {
    failFake("llm_usage");
    await open();
    showTab("Coût en tokens");
    expect(await screen.findByRole("alert")).toHaveTextContent(/n’est pas connu/);
    expect(screen.queryByText(/Aucun relevé/)).toBeNull();
  });

  it("says that the reading of the tokens was cut", async () => {
    setFakeTable("llm_usage", Array.from({ length: 5003 }, () => usage("aaaaaaaa")));
    await open();
    showTab("Coût en tokens");
    expect(await screen.findByText(/Lecture coupée : 3 appels de plus/)).toBeInTheDocument();
  });
});

describe("latencyAnswer", () => {
  const aggregates = (rows: unknown[]) => rows.map((session) => aggregateLatencySession(session as SessionRow));
  it("says when the latest session is back within the budget, and when no session is above it", () => {
    const back = aggregates([row("a", "01", [measured(1200, 2000)]), row("b", "02", [measured(400, 900)])]);
    expect(blockingStep(aggregateLatencySessions(back), back)).toMatchObject({ key: "max_ms", over: 1, turns: 2, run: [], last: { id: "a" } });
    const isolated = aggregates([row("a", "01", [measured(400, 900), measured(500, 900), measured(1200, 2000)])]);
    expect(blockingStep(aggregateLatencySessions(isolated), isolated)).toMatchObject({ run: [], last: null });
    expect(blockingStep(null, [])).toBeNull();
  });
  it("orders the sessions by date and never mixes measures and estimates", () => {
    const points = waitEvolution(aggregates([row("b", "02", [{ max_ms: 700 }]), row("a", "01", [measured(500, 1000)])]));
    expect(points.map(({ session, origin, p50 }) => [session.id, origin, p50])).toEqual([["a", "ptt_finalized", 1000], ["b", "legacy_service_sum", 700]]);
  });
});

function failFakeOff() {
  resetFakeAdminClient();
  setFakeTable("sessions", SESSIONS);
}
