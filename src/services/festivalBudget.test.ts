import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const saveEnvironmentSetting = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("./environmentContext", () => ({ saveEnvironmentSetting }));

import { alertLevel, festivalCsv, festivalDefaults, festivalSettingsProblem, saveFestivalSettings, type FestivalReport } from "./festivalBudget";

const usage = { videoConversations: 2, voiceConversations: 5, refusals: 1, movedToVoice: 0, videoMinutes: 21.25, voiceCredits: 1200, llmUsd: 1.5, transcriptionMinutes: 30 };
const report = (settings = festivalDefaults): FestivalReport => ({
  settings, today: "2027-01-22", from: "2027-01-22", to: "2027-01-22",
  days: [{ day: "2027-01-22", ...usage }],
  totals: { ...usage, videoEstimated: 0, otherVoiceCharacters: 0, llmUnpriced: 0 },
  cost: { fixedUsd: 99, videoUsd: 0, voiceUsd: 0, llmUsd: 1.5, transcriptionUsd: 0.315, totalUsd: 100.815 },
  videoMinutesToday: 21.25, videoBlock: null,
});

describe("festival budget", () => {
  beforeEach(() => { rpc.mockReset(); saveEnvironmentSetting.mockReset(); });

  it("alerts at 50, 80 and 100 %, never without a limit", () => {
    expect([49.9, 50, 79.9, 80, 99.9, 100, 140].map((spent) => alertLevel(spent, 100))).toEqual([0, 50, 50, 80, 80, 100, 100]);
    expect(alertLevel(500, null)).toBe(0);
    expect(alertLevel(500, 0)).toBe(0);
  });

  it("explains an incoherent period", () => {
    expect(festivalSettingsProblem(festivalDefaults)).toBeNull();
    expect(festivalSettingsProblem({ ...festivalDefaults, startsOn: "2027-01-24", endsOn: "2027-01-22" })).toMatch(/avant le début/);
    expect(festivalSettingsProblem({ ...festivalDefaults, envelopeUsd: 800 })).toMatch(/premier jour/);
  });

  it("confirms a save by rereading what the server applies", async () => {
    const wanted = { ...festivalDefaults, voiceEverywhere: true };
    rpc.mockResolvedValueOnce({ data: report(wanted), error: null });
    await expect(saveFestivalSettings("prod", wanted)).resolves.toMatchObject({ settings: { voiceEverywhere: true } });
    expect(saveEnvironmentSetting).toHaveBeenCalledWith("festival_budget", wanted);
    rpc.mockResolvedValueOnce({ data: report(), error: null });
    await expect(saveFestivalSettings("prod", wanted)).rejects.toThrow(/Relecture différente/);
  });

  it("exports days, totals and cost for a French spreadsheet", () => {
    const lines = festivalCsv(report({ ...festivalDefaults, envelopeUsd: 800 })).split("\r\n");
    expect(lines[0].split(";")).toHaveLength(9);
    expect(lines[1]).toBe("2027-01-22;2;5;1;0;21,3;1200;1,50;30,0");
    expect(lines[2].startsWith("Total;2;5;1;")).toBe(true);
    expect(lines).toContain("Enveloppe;800,00");
  });
});
