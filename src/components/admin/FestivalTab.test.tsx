import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FestivalReport, FestivalSettings } from "@/services/festivalBudget";

const load = vi.hoisted(() => vi.fn());
const save = vi.hoisted(() => vi.fn());
const occupancy = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/contexts/AdminEnvironmentContext", () => ({ useAdminEnvironment: () => ({ environmentId: "sandbox-ulrich" }) }));
vi.mock("@/components/admin/unsaved/context", () => ({ useUnsavedChanges: () => {}, useConfirmLeave: () => () => true }));
vi.mock("@/services/conversationSeats", () => ({ loadSeatOccupancy: occupancy }));
vi.mock("@/services/festivalBudget", async (original) => ({
  ...await original<typeof import("@/services/festivalBudget")>(), loadFestivalReport: load, saveFestivalSettings: save,
}));

import { festivalDefaults } from "@/services/festivalBudget";
import FestivalTab from "./FestivalTab";

const usage = { videoConversations: 3, voiceConversations: 7, refusals: 2, movedToVoice: 1, videoMinutes: 40, voiceCredits: 900, llmUsd: 2, transcriptionMinutes: 50 };
const report = (settings: Partial<FestivalSettings> = {}, totalUsd = 0, extra: Partial<FestivalReport> = {}): FestivalReport => ({
  settings: { ...festivalDefaults, ...settings }, today: "2027-01-22", from: "2027-01-22", to: "2027-01-24",
  days: [{ day: "2027-01-22", ...usage }], totals: { ...usage, videoEstimated: 0, otherVoiceCharacters: 0, llmUnpriced: 0 },
  cost: { fixedUsd: 0, videoUsd: 0, voiceUsd: 0, llmUsd: 0, transcriptionUsd: 0, totalUsd },
  videoMinutesToday: 40, videoBlock: null, ...extra,
});
const seat = (kind: "video" | "voice", stale: boolean) => ({ sessionId: `${kind}${stale}`, kind, stale, stationId: null, acquiredAt: "", heartbeatAt: "" });

describe("Festival view", () => {
  beforeEach(() => {
    occupancy.mockResolvedValue({ limits: { enabled: true, videoMax: 2, voiceMax: 10 }, today: {}, seats: [seat("video", false), seat("voice", true)] });
  });
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it("shows live seats without the closed tabs, and the 80 % alert", async () => {
    load.mockResolvedValue(report({ startsOn: "2027-01-22", envelopeUsd: 800 }, 650));
    render(<FestivalTab />);
    expect(await screen.findByText("1 / 2")).toBeTruthy();
    expect(screen.getByText("0 / 10")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("80 % de l'enveloppe");
  });

  it("applies « voix partout » at once, leaving an edited field unsaved", async () => {
    load.mockResolvedValue(report());
    save.mockImplementation(async (_env: string, settings: FestivalSettings) => report(settings, 0, { videoBlock: "voice_everywhere" }));
    render(<FestivalTab />);
    fireEvent.change(await screen.findByLabelText("Minutes vidéo par jour"), { target: { value: "300" } });
    fireEvent.click(screen.getByRole("switch", { name: /Voix partout/ }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("sandbox-ulrich", { ...festivalDefaults, voiceEverywhere: true }));
    expect(await screen.findByText(/Voix partout est actif/)).toBeTruthy();
    expect((screen.getByLabelText("Minutes vidéo par jour") as HTMLInputElement).value).toBe("300");
  });

  it("says when the server part is missing", async () => {
    load.mockRejectedValue(new Error("function not found"));
    render(<FestivalTab />);
    expect((await screen.findByRole("alert")).textContent).toContain("function not found");
  });
});
