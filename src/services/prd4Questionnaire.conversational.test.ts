import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { update?: unknown; eq?: unknown[]; is?: unknown[] } = {};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      update: (value: unknown) => {
        calls.update = value;
        return {
          eq: (...eq: unknown[]) => {
            calls.eq = eq;
            return { is: async (...is: unknown[]) => { calls.is = is; return { error: null }; } };
          },
        };
      },
    })),
  },
}));
vi.mock("@/services/posthogService", () => ({ trackEvent: vi.fn() }));
vi.mock("@/services/gameAuth", () => ({ authenticatedFunctionFetch: vi.fn() }));

import { createConversationalNotionSync, saveConversationalQuestionnaire } from "./prd4Questionnaire";
import { buildSessionContext, CONVERSATIONAL_DIMENSIONS, emptyDimensionAnswer, emptyQuickChoices } from "./conversationalQuestionnaire";
import type { QuestionnaireConversationalData, QuestionnaireConversationalProgress } from "@/types";

function data(score: unknown): QuestionnaireConversationalData {
  const dimensions = Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, emptyDimensionAnswer(key)])) as
    QuestionnaireConversationalData["dimensions"];
  dimensions.start_role = { ...dimensions.start_role, score: score as 1, score_source: score == null ? null : "touch" };
  return {
    version: "conversational-v2", status: "completed", started_at: "2026-11-08T00:00:00.000Z", last_step: 6,
    submitted_at: "2026-11-08T00:00:00.000Z", dimensions, choices: emptyQuickChoices(),
    summary: { text: "", edited_by_user: false, validated_at: "2026-11-08T00:00:00.000Z" },
    consent: { transcript_storage: true, opt_in_updates: false, opt_in_feedback: false },
    session_context: buildSessionContext({ sessionId: "s1", film: null, teaserSeen: false, teaserSkipped: false,
      startingCharacter: "max", conversation: [], watchedVideos: [], durationSeconds: 0, turnLatenciesMs: [], micErrors: 0,
      handsFree: false, endReason: null, deviceClass: "desktop", callMode: "tts", avatarFallback: false, roleProfile: null, posture: null }),
  };
}

describe("saveConversationalQuestionnaire", () => {
  beforeEach(() => { delete calls.update; delete calls.eq; delete calls.is; });

  it("écrit seulement si la session n'a pas encore de questionnaire (PRD4/legacy jamais écrasé)", async () => {
    await expect(saveConversationalQuestionnaire("s1", data(null))).resolves.toEqual({ saved: true });
    expect(calls.eq).toEqual(["id", "s1"]);
    expect(calls.is).toEqual(["questionnaire_responses", null]);
    const stored = (calls.update as { questionnaire_responses: QuestionnaireConversationalData }).questionnaire_responses;
    expect(stored.version).toBe("conversational-v2");
    expect(stored.dimensions.start_role.score).toBeNull();
  });

  it("n'écrit rien quand une note vaut 0", async () => {
    const result = await saveConversationalQuestionnaire("s1", data(0));
    expect(result).toMatchObject({ saved: false, reason: "invalid" });
    expect(calls.update).toBeUndefined();
  });
});

describe("createConversationalNotionSync", () => {
  const progress = (step: number) => ({ version: "conversational-v2", status: "in_progress", last_step: step } as unknown as QuestionnaireConversationalProgress);

  it("sérialise les envois : une seule requête à la fois, seul le dernier instantané en attente part", async () => {
    const sent: unknown[] = [];
    let release: () => void = () => {};
    const send = vi.fn((_id: string, payload: unknown) => {
      sent.push(payload);
      return new Promise<boolean>((resolve) => { release = () => resolve(true); });
    });
    const sync = createConversationalNotionSync("s1", send);
    const first = sync.push(progress(0));
    void sync.push(progress(1));
    void sync.push(progress(2));
    expect(send).toHaveBeenCalledTimes(1);
    release();
    await Promise.resolve(); await Promise.resolve();
    release();
    await first;
    expect(sent.map((p) => (p as { last_step: number }).last_step)).toEqual([0, 2]);
    expect(send.mock.calls.every(([id]) => id === "s1")).toBe(true);
  });

  it("la validation finale part en dernier et un instantané « en cours » tardif est ignoré", async () => {
    const sent: string[] = [];
    const send = vi.fn(async (_id: string, payload: { status: string }) => { sent.push(payload.status); return true; });
    const sync = createConversationalNotionSync("s1", send as never);
    const final = data(4);
    await sync.push(progress(5));
    await sync.push(final);
    await sync.push(progress(6));
    expect(sent).toEqual(["in_progress", "completed"]);
  });

  it("un échec d'envoi n'interrompt pas la file", async () => {
    const send = vi.fn(async () => false);
    const sync = createConversationalNotionSync("s1", send);
    await sync.push(progress(1));
    await sync.push(progress(2));
    expect(send).toHaveBeenCalledTimes(2);
  });
});
