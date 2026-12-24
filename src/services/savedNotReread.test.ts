import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetFakeAdminClient, setFakeAnswer, failFake } from "@/test/fakeAdminClient";
import { fakeWrites } from "@/test/fakeAdminSettings";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

import { festivalDefaults, saveFestivalSettings } from "./festivalBudget";
import { incidentDefaults, saveIncidentSettings } from "./incidentAlerts";
import { loadVideoDecisions, type DecisionReader } from "./videoDecisionLog";

const saves = [
  ["festival", "admin_festival_report", () => saveFestivalSettings("prod", { ...festivalDefaults, voiceEverywhere: true })],
  ["alertes", "admin_incident_alerts", () => saveIncidentSettings("prod", { ...incidentDefaults, serviceErrors: 9 })],
] as const;

describe("a read that fails is said", () => {
  beforeEach(() => resetFakeAdminClient());

  it.each(saves)("%s : a save that cannot be read back is not « nothing saved »", async (_name, report, save) => {
    failFake(report, "coupure");
    await expect(save()).rejects.toMatchObject({ name: "SavedNotReread" });
    expect(fakeWrites()).toHaveLength(1);
    resetFakeAdminClient();
    setFakeAnswer(report, null);
    await expect(save()).rejects.toMatchObject({ name: "SavedNotReread" });
  });

  it("the decisions journal says that the ratings were refused", async () => {
    const reader = {
      events: async () => ({ data: [{ id: "e", session_id: "a", turn_index: 1, turn_id: "t", event_type: "video_decision", created_at: "2026-12-01T10:00:00Z", payload: {} }], error: null }),
      videos: async () => ({ data: [], error: null }), sessionLogs: async () => ({ data: [], error: null }),
      feedback: async () => ({ data: null, error: { message: "accès refusé" } }),
    } as unknown as DecisionReader;
    expect((await loadVideoDecisions({ sinceDays: 30, reader })).feedbackError).toBe("accès refusé");
  });
});
