import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConcurrencyLimits } from "@/services/conversationSeats";
import type { FestivalReport, FestivalSettings } from "@/services/festivalBudget";

const mocks = vi.hoisted(() => ({ report: vi.fn(), saveBudget: vi.fn(), limits: vi.fn(), saveLimits: vi.fn(), occupancy: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/contexts/AdminEnvironmentContext", () => ({ useAdminEnvironment: () => ({ environmentId: "sandbox-ulrich" }) }));
vi.mock("@/components/admin/unsaved/context", () => ({ useUnsavedChanges: () => {} }));
vi.mock("@/services/conversationSeats", async (original) => ({
  ...await original<typeof import("@/services/conversationSeats")>(),
  loadConcurrencyLimits: mocks.limits, saveConcurrencyLimits: mocks.saveLimits, loadSeatOccupancy: mocks.occupancy,
}));
vi.mock("@/services/festivalBudget", async (original) => ({
  ...await original<typeof import("@/services/festivalBudget")>(), loadFestivalReport: mocks.report, saveFestivalSettings: mocks.saveBudget,
}));

import { festivalDefaults } from "@/services/festivalBudget";
import FestivalPage from "./FestivalPage";

const usage = { videoConversations: 3, voiceConversations: 7, refusals: 2, movedToVoice: 1, videoMinutes: 40, voiceCredits: 900, llmUsd: 2, transcriptionMinutes: 50 };
const report = (settings: Partial<FestivalSettings> = {}, totalUsd = 0, extra: Partial<FestivalReport> = {}): FestivalReport => ({
  settings: { ...festivalDefaults, ...settings }, today: "2027-01-22", from: "2027-01-22", to: "2027-01-24",
  days: [{ day: "2027-01-22", ...usage }], totals: { ...usage, videoEstimated: 0, otherVoiceCharacters: 0, llmUnpriced: 0 },
  cost: { fixedUsd: 0, videoUsd: 0, voiceUsd: 0, llmUsd: 0, transcriptionUsd: 0, totalUsd },
  videoMinutesToday: 40, videoBlock: null, ...extra,
});
const limits: ConcurrencyLimits = {
  enabled: true, videoMax: 2, voiceMax: 10, leaseSeconds: 60, stationStartsPer10Min: 10,
  stations: [{ id: "s1", label: "Station 1", codeHash: "a".repeat(64) }, { id: "s2", label: "Station 2", codeHash: "b".repeat(64) }],
};
const seat = (id: string, kind: "video" | "voice", stationId: string | null = null, stale = false) =>
  ({ sessionId: id, kind, stale, stationId, acquiredAt: new Date(Date.now() - 6.5 * 60_000).toISOString(), heartbeatAt: "" });
const tile = async (name: string) => (await screen.findByText(name)).closest(".adm2-stat")!.textContent;

describe("Festival & places, nouvel admin", () => {
  beforeEach(() => {
    mocks.report.mockResolvedValue(report());
    mocks.limits.mockResolvedValue(limits);
    mocks.occupancy.mockResolvedValue({
      limits: { enabled: true, videoMax: 2, voiceMax: 10 }, today: { voice: 4 },
      seats: [seat("video-1", "video", "s1"), seat("old", "voice", null, true), ...[1, 2, 3, 4].map((n) => seat(`voix-${n}`, "voice"))],
    });
  });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it("montre d'abord ce qui se passe : places, minutes, coût, alerte, stations", async () => {
    mocks.report.mockResolvedValue(report({ startsOn: "2027-01-22", envelopeUsd: 800, videoMinutesPerDay: 240 }, 650));
    render(<FestivalPage />);
    expect(await tile("Places vidéo en direct")).toContain("1 sur 2");
    // The closed tab is not counted.
    expect(await tile("Places voix en direct")).toContain("4 sur 10");
    expect(await tile("Coût estimé")).toMatch(/650,00\s\$ sur 800 \$/);
    expect(screen.getByRole("alert").textContent).toContain("80 % de l’enveloppe");
    expect(screen.getByRole("progressbar", { name: "Coût estimé" }).getAttribute("aria-valuenow")).toBe("81");
    const [, first, second] = await screen.findAllByRole("row");
    expect(first.textContent).toContain("Appel depuis 6 min");
    expect(second.textContent).toContain("Libre");
    fireEvent.click(screen.getByRole("button", { name: "Montrer les 5 conversations" }));
    expect(screen.getAllByText(/session voix-/)).toHaveLength(4);
  });

  it("ne montre pas zéro quand les places ne sont pas comptées", async () => {
    mocks.occupancy.mockResolvedValue({ limits: { enabled: false, videoMax: 2, voiceMax: 10 }, today: {}, seats: [] });
    render(<FestivalPage />);
    await waitFor(async () => expect(await tile("Places vidéo en direct")).toContain("Limites de places éteintes"));
    expect(await tile("Places vidéo en direct")).toContain("Pas de mesure");
    expect((await screen.findAllByText("Non compté"))).toHaveLength(2);
  });

  it("applique le coupe-circuit tout de suite et laisse un réglage en cours non enregistré", async () => {
    mocks.saveBudget.mockImplementation(async (_env: string, settings: FestivalSettings) => report(settings, 0, { videoBlock: "voice_everywhere" }));
    render(<FestivalPage />);
    fireEvent.change(await screen.findByLabelText("Minutes de vidéo par jour"), { target: { value: "300" } });
    fireEvent.click(screen.getByRole("switch", { name: "Passer tout le monde en voix" }));
    await waitFor(() => expect(mocks.saveBudget).toHaveBeenCalledWith("sandbox-ulrich", { ...festivalDefaults, voiceEverywhere: true }));
    expect(await screen.findByText(/Voix partout est actif/)).toBeTruthy();
    expect((screen.getByLabelText("Minutes de vidéo par jour") as HTMLInputElement).value).toBe("300");
  });

  it("enregistre les places avec les mêmes champs que l'admin actuel", async () => {
    mocks.saveLimits.mockImplementation(async (value: ConcurrencyLimits) => value);
    render(<FestivalPage />);
    fireEvent.change(await screen.findByLabelText("Places voix"), { target: { value: "18" } });
    fireEvent.change(screen.getByLabelText("Libérer une place après"), { target: { value: "90" } });
    fireEvent.change(screen.getByLabelText("Nom de s2"), { target: { value: "Entrée" } });
    fireEvent.click(within(screen.getByRole("region", { name: "Places simultanées" })).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(mocks.saveLimits).toHaveBeenCalledWith({
      ...limits, voiceMax: 18, leaseSeconds: 90, stations: [limits.stations[0], { ...limits.stations[1], label: "Entrée" }],
    }));
  });

  it("dit qu'un lien attend l'enregistrement, seulement tant que c'est vrai", async () => {
    mocks.saveLimits.mockImplementation(async (value: ConcurrencyLimits) => value);
    render(<FestivalPage />);
    fireEvent.click((await screen.findAllByRole("button", { name: "Nouveau lien" }))[0]);
    expect(await screen.findByText("À enregistrer")).toBeTruthy();
    expect(screen.getByText(/Enregistrer pour activer ce lien/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("region", { name: "Places simultanées" })).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(screen.queryByText("À enregistrer")).toBeNull());
    // Another setting being edited does not concern the link, which already works.
    fireEvent.change(screen.getByLabelText("Places voix"), { target: { value: "12" } });
    expect(screen.queryByText(/Enregistrer pour activer ce lien/)).toBeNull();
    expect(screen.getByText(/Il ne sera plus montré ensuite/)).toBeTruthy();
  });

  it("garde les places utilisables quand le budget ne se lit pas", async () => {
    mocks.report.mockRejectedValue(new Error("function not found"));
    render(<FestivalPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("function not found");
    expect(await screen.findByLabelText("Places vidéo")).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Passer tout le monde en voix" })).toBeNull();
  });
});
