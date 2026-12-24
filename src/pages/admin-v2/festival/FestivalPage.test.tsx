import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { concurrencyLimitsDefaults, type ConcurrencyLimits } from "@/services/conversationSeats";
import { festivalDefaults, type FestivalReport, type FestivalSettings } from "@/services/festivalBudget";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, resetFakeAdminClient, setFakeAnswer } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));

import { fakeAdminClient } from "@/test/fakeAdminClient";
import FestivalPage from "./FestivalPage";
import { mergeStations, seatConsequences } from "./festivalGuards";

const usage = { videoConversations: 3, voiceConversations: 7, refusals: 2, movedToVoice: 1, videoMinutes: 40, voiceCredits: 900, llmUsd: 2, transcriptionMinutes: 50 };
const report = (settings: Partial<FestivalSettings> = {}, totalUsd = 0, extra: Partial<FestivalReport> = {}): FestivalReport => ({
  settings: { ...festivalDefaults, ...settings }, today: "2027-01-22", from: "2027-01-22", to: "2027-01-24",
  days: [{ day: "2027-01-22", ...usage }], totals: { ...usage, videoEstimated: 0, otherVoiceCharacters: 0, llmUnpriced: 0 },
  cost: { fixedUsd: 0, videoUsd: 0, voiceUsd: 12.5, llmUsd: 2, transcriptionUsd: 0, totalUsd },
  videoMinutesToday: 40, videoBlock: null, ...extra,
});
const limits: ConcurrencyLimits = {
  enabled: true, videoMax: 2, voiceMax: 10, leaseSeconds: 60, stationStartsPer10Min: 10,
  stations: [{ id: "s1", label: "Station 1", codeHash: "a".repeat(64) }, { id: "s2", label: "Station 2", codeHash: "b".repeat(64) }],
};
const seat = (id: string, kind: "video" | "voice", stationId: string | null = null, stale = false) =>
  ({ sessionId: id, kind, stale, stationId, acquiredAt: new Date(Date.now() - 6.5 * 60_000).toISOString(), heartbeatAt: "" });
const occupancy = {
  limits: { enabled: true, videoMax: 2, voiceMax: 10 }, today: { voice: 4 },
  seats: [seat("video-1", "video", "s1"), seat("old", "voice", null, true), ...[1, 2, 3, 4].map((n) => seat(`voix-${n}`, "voice"))],
};
const LIMITS = "concurrency_limits", BUDGET = "festival_budget";
/** The report of the server follows the saved settings, as in the base. */
const rpc = fakeAdminClient.rpc;
let served: FestivalReport;
const tile = async (name: string) => (await screen.findByText(name)).closest(".adm2-stat")!.textContent;
const answer = async (name: string) => fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
const open = () => renderAdmin(<FestivalPage />);

describe("Festival & places, nouvel admin", () => {
  beforeEach(() => {
    resetFakeAdminClient([{ key: LIMITS, environment_id: TEST_ENVIRONMENT, value: limits }]);
    served = report();
    setFakeAnswer("admin_conversation_occupancy", occupancy);
    fakeAdminClient.rpc = ((name: string, args: { p_environment_id: string }) => {
      if (name === "admin_festival_report") setFakeAnswer(name, { ...served, settings: { ...served.settings, ...(fakeRow(BUDGET, TEST_ENVIRONMENT) as object | undefined) } });
      return rpc(name, args);
    }) as typeof rpc;
  });
  afterEach(() => { cleanup(); fakeAdminClient.rpc = rpc; vi.clearAllMocks(); });

  it("montre d'abord ce qui se passe : places, minutes, coût, alerte, stations", async () => {
    served = report({ startsOn: "2027-01-22", envelopeUsd: 800, videoMinutesPerDay: 240 }, 650);
    open();
    await waitFor(async () => expect(await tile("Places vidéo en direct")).toContain("1 sur 2"));
    // The closed tab is not counted.
    expect(await tile("Places voix en direct")).toContain("4 sur 10");
    expect(await tile("Coût estimé")).toMatch(/650,00\s\$ sur 800 \$/);
    expect(screen.getByRole("alert").textContent).toContain("80 % de l’enveloppe");
    const [, first, second] = await screen.findAllByRole("row");
    expect(first.textContent).toContain("Appel depuis 6 min");
    expect(second.textContent).toContain("Libre");
    fireEvent.click(screen.getByRole("button", { name: "Montrer les 5 conversations" }));
    expect(screen.getAllByText(/session voix-/)).toHaveLength(4);
    expect(screen.getByRole("region", { name: "Demandes d’aujourd’hui, par raison" }).textContent).toContain("voix4");
  });

  it("montre tous les réglages de l'inventaire et des graphiques tirés du tableau", async () => {
    open();
    await screen.findByLabelText("Places vidéo");
    const page = await screen.findByTestId("festival-page");
    await screen.findByText("Bilan par jour et en cumul");
    expect(missingSettings("festival", page)).toEqual([]);
    expect(screen.getByRole("region", { name: "Minutes de vidéo, jour par jour" }).textContent).toContain("40 min");
    expect(screen.getByRole("region", { name: "Conversations, jour par jour" }).textContent).toContain("3 vidéo, 7 voix");
    expect(screen.getByRole("region", { name: "Coût estimé par poste" }).textContent).toMatch(/Voix en plus12,50\s\$/);
  });

  it("ne montre pas zéro quand les places ne sont pas comptées", async () => {
    setFakeAnswer("admin_conversation_occupancy", { limits: { enabled: false, videoMax: 2, voiceMax: 10 }, today: {}, seats: [] });
    open();
    await waitFor(async () => expect(await tile("Places vidéo en direct")).toContain("Limites de places éteintes"));
    expect(await tile("Places vidéo en direct")).toContain("Pas de mesure");
    expect(await screen.findAllByText("Non compté")).toHaveLength(2);
  });

  it("demande avant le coupe-circuit, puis l'applique sans enregistrer un réglage en cours", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Minutes de vidéo par jour"), { target: { value: "300" } });
    const everyone = () => screen.getByRole("switch", { name: "Passer tout le monde en voix" }) as HTMLInputElement;
    fireEvent.click(everyone());
    await answer("Annuler");
    expect(fakeWrites()).toEqual([]);
    fireEvent.click(everyone());
    await answer("Passer en voix");
    await waitFor(() => expect(everyone().checked).toBe(true));
    expect(fakeRow(BUDGET, TEST_ENVIRONMENT)).toEqual({ ...festivalDefaults, voiceEverywhere: true });
    expect((screen.getByLabelText("Minutes de vidéo par jour") as HTMLInputElement).value).toBe("300");
    expect((await saveBar()).textContent).toContain("aucun plafond");
  });

  it("enregistre depuis la barre les seuls champs changés, avec avant et après", async () => {
    open();
    const voice = await screen.findByLabelText("Places voix") as HTMLInputElement;
    fireEvent.change(voice, { target: { value: "" } });
    expect(screen.queryByTestId("unsaved-bar")).toBeNull();
    fireEvent.change(voice, { target: { value: "18" } });
    fireEvent.change(screen.getByLabelText("Nom de s2"), { target: { value: "Entrée" } });
    const bar = await saveBar();
    expect(bar.textContent).toContain("Places voix10 places → devient  18 places");
    expect(bar.textContent).toContain("Station 2 (lien bbbb) → devient  Station 1 (lien aaaa), Entrée (lien bbbb)");
    // Changed by a colleague meanwhile: kept.
    setFakeRow(LIMITS, TEST_ENVIRONMENT, { ...limits, leaseSeconds: 90 });
    await saveFromBar();
    expect(fakeRow(LIMITS, TEST_ENVIRONMENT)).toEqual({ ...limits, voiceMax: 18, leaseSeconds: 90, stations: [limits.stations[0], { ...limits.stations[1], label: "Entrée" }] });
  });

  it("ne remplace pas sans le dire le même réglage changé par un collègue", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Minutes de vidéo par jour"), { target: { value: "300" } });
    setFakeRow(BUDGET, TEST_ENVIRONMENT, { ...festivalDefaults, videoMinutesPerDay: 120 });
    // The reading every 30 seconds brings the colleague's value: it must not become the « before » of this page.
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    await waitFor(async () => expect(await tile("Minutes vidéo aujourd’hui")).toContain("sur 120 min"));
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(toasts.error).toHaveBeenCalledWith(expect.stringContaining("Minutes de vidéo par jour (maintenant : 120 min)")));
    expect(fakeRow(BUDGET, TEST_ENVIRONMENT)).toMatchObject({ videoMinutesPerDay: 120 });
    await saveFromBar();
    expect(fakeRow(BUDGET, TEST_ENVIRONMENT)).toMatchObject({ videoMinutesPerDay: 300 });
  });

  it("explique ce qui empêche d'enregistrer le budget", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Budget total"), { target: { value: "800" } });
    expect((await screen.findByRole("alert")).textContent).toContain("premier jour");
    expect((within(await saveBar()).getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Premier jour"), { target: { value: "2027-01-22" } });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(fakeRow(BUDGET, TEST_ENVIRONMENT)).toMatchObject({ envelopeUsd: 800, startsOn: "2027-01-22" }));
  });

  it("dit ce que perd une tablette avant d'enregistrer, et ne montre plus un lien annulé", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Nouveau lien pour Station 1" }));
    expect(await screen.findByText("À enregistrer")).toBeTruthy();
    expect(screen.getByText(/Enregistrer pour activer ce lien/)).toBeTruthy();
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Annuler : Stations" }));
    await waitFor(() => expect(screen.queryByText(/station=/, { selector: "code.adm2-link" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Nouveau lien pour Station 1" }));
    await screen.findByText("À enregistrer");
    fireEvent.click(screen.getByRole("button", { name: "Retirer Station 2" }));
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    const question = await screen.findByRole("alertdialog");
    expect(question.textContent).toContain("L’ancien lien de « Station 1 » ne marche plus");
    expect(question.textContent).toContain("« Station 2 » n’a plus droit à la vidéo");
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(toasts.error).toHaveBeenCalledWith(expect.stringContaining("vous avez annulé")));
    expect(fakeWrites()).toEqual([]);

    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await answer("Enregistrer");
    await waitFor(() => expect(screen.queryByText("À enregistrer")).toBeNull());
    expect((fakeRow(LIMITS, TEST_ENVIRONMENT) as ConcurrencyLimits).stations.map(({ id }) => id)).toEqual(["s1"]);
    // Another setting being edited does not concern the link, which already works.
    fireEvent.change(screen.getByLabelText("Places voix"), { target: { value: "12" } });
    expect(screen.queryByText(/Enregistrer pour activer ce lien/)).toBeNull();
    expect(screen.getByText(/Il ne sera plus montré ensuite/)).toBeTruthy();
  });

  it("dit ce que change l'interrupteur des places", () => {
    expect(seatConsequences(limits, { ...limits, voiceMax: 4 })).toEqual([]);
    expect(seatConsequences(limits, { ...limits, enabled: false })[0]).toContain("ne sont plus limitées");
    expect(seatConsequences(concurrencyLimitsDefaults, { ...concurrencyLimitsDefaults, enabled: true })[0]).toContain("plus personne n’a la vidéo");
  });

  it("garde les places utilisables quand le budget ne se lit pas", async () => {
    failFake("admin_festival_report", "function not found");
    open();
    expect((await screen.findByRole("alert")).textContent).toContain("function not found");
    expect(await screen.findByLabelText("Places vidéo")).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Passer tout le monde en voix" })).toBeNull();
  });

  it("ne montre pas des places de départ quand elles ne se lisent pas", async () => {
    failFakeReads((key) => key === LIMITS);
    open();
    expect(await screen.findByText(/Places et stations non lues/)).toBeTruthy();
    expect(screen.queryByLabelText("Places vidéo")).toBeNull();
    failFakeReads(() => false);
    fireEvent.click(screen.getByRole("button", { name: "Relire les places" }));
    expect((await screen.findByLabelText("Places vidéo") as HTMLInputElement).value).toBe("2");
  });

  it("ne dit pas « rien enregistré » quand seule la relecture du coupe-circuit échoue, et montre l'état inconnu", async () => {
    open();
    const everyone = () => screen.getByRole("switch", { name: "Passer tout le monde en voix" }) as HTMLInputElement;
    await screen.findByRole("switch", { name: "Passer tout le monde en voix" });
    const working = fakeAdminClient.rpc;
    let down = true;
    fakeAdminClient.rpc = ((name: string, args: { p_environment_id: string }) => (down && name === "admin_festival_report" && fakeWrites().length > 0
      ? Promise.resolve({ data: null, error: { message: "coupure" } }) : working(name, args))) as typeof rpc;
    fireEvent.click(everyone());
    await answer("Passer en voix");
    expect(await screen.findByText(/État inconnu/)).toBeTruthy();
    expect(fakeRow(BUDGET, TEST_ENVIRONMENT)).toMatchObject({ voiceEverywhere: true });
    expect(toasts.error).toHaveBeenCalledWith(expect.stringContaining("Enregistrement envoyé"));
    expect(toasts.error).not.toHaveBeenCalledWith(expect.stringContaining("Rien n’a été enregistré"));
    expect(screen.queryByRole("switch", { name: "Passer tout le monde en voix" })).toBeNull();
    down = false;
    fireEvent.click(screen.getByText("Relire"));
    await waitFor(() => expect(everyone().checked).toBe(true));
    expect(screen.queryByText(/État inconnu/)).toBeNull();
  });

  it("garde la station ajoutée par un collègue pendant qu'une autre est renommée", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Nom de s1"), { target: { value: "Entrée" } });
    const third = { id: "s3", label: "Station 3", codeHash: "c".repeat(64) };
    setFakeRow(LIMITS, TEST_ENVIRONMENT, { ...limits, stations: [...limits.stations, third] });
    await saveFromBar();
    expect((fakeRow(LIMITS, TEST_ENVIRONMENT) as ConcurrencyLimits).stations).toEqual([{ ...limits.stations[0], label: "Entrée" }, limits.stations[1], third]);
    expect(await screen.findByLabelText("Nom de s3")).toBeTruthy();
  });

  it("réunit les stations une par une et relève la même changée des deux côtés", () => {
    const [one, two] = limits.stations;
    const mine = { id: "s3", label: "Station 3", codeHash: "d".repeat(64) }, theirs = { ...mine, codeHash: "c".repeat(64) };
    expect(mergeStations([one, two], [one, two, mine], [one, two, theirs]).stations).toEqual([one, two, theirs, { ...mine, id: "s4", label: "Station 4" }]);
    expect(mergeStations([one, two], [one], [one, two, theirs]).stations).toEqual([one, theirs]);
    expect(mergeStations([one, two], [one, two], [one]).stations).toEqual([one]);
    expect(mergeStations([one, two], [one, { ...two, label: "Bar" }], [one]).restored).toEqual([{ ...two, label: "Bar" }]);
    expect(mergeStations([one], [{ ...one, label: "Bar" }], [{ ...one, label: "Hall" }]).conflicts).toHaveLength(1);
  });

  it("refuse une première fois quand un collègue a renommé la même station", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Nom de s1"), { target: { value: "Entrée" } });
    setFakeRow(LIMITS, TEST_ENVIRONMENT, { ...limits, stations: [{ ...limits.stations[0], label: "Hall" }, limits.stations[1]] });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(toasts.error).toHaveBeenCalledWith(expect.stringContaining("maintenant : Hall")));
    expect(fakeWrites()).toEqual([]);
    await saveFromBar();
    expect((fakeRow(LIMITS, TEST_ENVIRONMENT) as ConcurrencyLimits).stations[0].label).toBe("Entrée");
  });

  it("ne garde pas « Appel depuis » quand l'occupation ne se lit plus", async () => {
    open();
    expect(await screen.findByText("Appel depuis 6 min")).toBeTruthy();
    failFake("admin_conversation_occupancy", "coupure");
    fireEvent.click(screen.getByRole("button", { name: "Actualiser l’occupation" }));
    expect(await screen.findAllByText("Non lu")).toHaveLength(2);
    expect(screen.queryByText("Appel depuis 6 min")).toBeNull();
  });
});
