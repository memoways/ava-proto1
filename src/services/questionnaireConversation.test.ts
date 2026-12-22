import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  rpc: vi.fn(), row: null as unknown, updates: [] as Array<{ id: unknown; value: { questionnaire_responses: { session_context: { session_id: string } } } }>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: db.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.row, error: null }) }) }),
      update: (value: never) => ({ eq: (_: string, id: unknown) => ({ is: async () => { db.updates.push({ id, value }); return { error: null }; } }) }),
    }),
  },
}));
vi.mock("@/services/posthogService", () => ({ trackEvent: vi.fn() }));
const fetchFn = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => new Response("{}")));
vi.mock("@/services/gameAuth", () => ({ authenticatedFunctionFetch: fetchFn }));

import { claimedConversationId, isQuestionnaireConversation, type QuestionnaireSessionRow } from "../../supabase/functions/_shared/questionnaireConversation";
import type { ConversationalSessionContext, QuestionnaireConversationalData } from "@/types";
import { buildSessionContext, CONVERSATIONAL_DIMENSIONS, emptyDimensionAnswer, emptyQuickChoices } from "./conversationalQuestionnaire";
import { createConversationalNotionSync, saveConversationalQuestionnaire } from "./prd4Questionnaire";
import { resolveQuestionnaireContext } from "./questionnaireConversation";

const SHORT = "52bc80a2-0000-4000-8000-000000000000";
const REAL = "3e4b9d36-0000-4000-8000-000000000000";
const said = (count: number) => Array.from({ length: count }, (_, i) => [
  { role: "user" as const, content: `Phrase ${i}`, timestamp: i }, { role: "emma" as const, content: "Oui.", timestamp: i }]).flat();
const own = (sentences = 0): ConversationalSessionContext => buildSessionContext({
  sessionId: SHORT, film: "vu", teaserSeen: true, teaserSkipped: false, startingCharacter: "max", conversation: said(sentences), watchedVideos: [],
  durationSeconds: 2, turnLatenciesMs: [], micErrors: 0, handsFree: true, endReason: "user_end", deviceClass: "desktop", callMode: "tts",
  avatarFallback: false, roleProfile: null, posture: null });
const answers = (context: ConversationalSessionContext): QuestionnaireConversationalData => ({
  version: "conversational-v2", status: "completed", started_at: "2026-12-19T09:31:00Z", last_step: 6, submitted_at: "2026-12-19T09:40:00Z",
  dimensions: Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, emptyDimensionAnswer(key)])) as QuestionnaireConversationalData["dimensions"],
  choices: emptyQuickChoices(), summary: { text: "", edited_by_user: false, validated_at: "2026-12-19T09:40:00Z" },
  consent: { transcript_storage: true, opt_in_updates: false, opt_in_feedback: false }, session_context: context });

beforeEach(() => {
  db.rpc.mockReset(); db.updates.length = 0; fetchFn.mockClear();
  db.row = { id: REAL, conversation_log: said(18), duration_seconds: 640, has_seen_film: "pas_vu", teaser_shown: true, active_character: "max",
    game_over_reason: "user_end", device_class: "tablet", output_mode: "tts", streaming_avatar_fallback_reason: null, player_role: null };
});

describe("questionnaire of a session opened only to answer (C10)", () => {
  it("describes the earlier conversation the database names", async () => {
    db.rpc.mockResolvedValue({ data: REAL, error: null });
    const context = await resolveQuestionnaireContext(own());
    expect(db.rpc).toHaveBeenCalledWith("questionnaire_conversation", { p_session_id: SHORT });
    expect(context).toMatchObject({ session_id: REAL, filled_from_session_id: SHORT, turn_count: 18, duration_seconds: 640, film: "pas_vu",
      starting_character: "emma", characters_called: ["emma"], device_class: "tablet", avg_latency_ms: null, transcript_available: true });
  });
  it("asks nothing for a real conversation", async () => {
    const context = own(2);
    expect(await resolveQuestionnaireContext(context)).toBe(context);
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ["no earlier conversation", () => db.rpc.mockResolvedValue({ data: null, error: null })],
    ["function not deployed", () => db.rpc.mockResolvedValue({ data: null, error: { message: "PGRST202" } })],
    ["network down", () => db.rpc.mockRejectedValue(new Error("offline"))],
    ["unreadable row", () => { db.rpc.mockResolvedValue({ data: REAL, error: null }); db.row = null; }],
  ])("keeps the current session: %s", async (_label, arrange) => {
    arrange();
    const context = own();
    expect(await resolveQuestionnaireContext(context)).toBe(context);
  });
  it("gives up after a short wait", async () => {
    vi.useFakeTimers();
    try {
      db.rpc.mockReturnValue(new Promise(() => {}));
      const context = own();
      const pending = resolveQuestionnaireContext(context);
      await vi.advanceTimersByTimeAsync(3_000);
      expect(await pending).toBe(context);
    } finally { vi.useRealTimers(); }
  });
  it("saves on the earlier conversation, never on the empty session", async () => {
    db.rpc.mockResolvedValue({ data: true, error: null });
    const data = answers({ ...own(18), session_id: REAL, filled_from_session_id: SHORT });
    expect(await saveConversationalQuestionnaire(SHORT, data, own())).toEqual({ saved: true });
    expect(db.rpc).toHaveBeenCalledWith("save_questionnaire_for_conversation", { p_session_id: SHORT, p_conversation_id: REAL, p_data: data });
    expect(db.updates).toEqual([]);
  });
  it.each([
    ["refused", () => db.rpc.mockResolvedValue({ data: false, error: null })],
    ["failed", () => db.rpc.mockRejectedValue(new Error("offline"))],
  ])("never loses the answers when the earlier conversation is %s", async (_label, arrange) => {
    arrange();
    const result = await saveConversationalQuestionnaire(SHORT, answers({ ...own(18), session_id: REAL, filled_from_session_id: SHORT }), own());
    expect(result).toMatchObject({ saved: true, data: { session_context: { session_id: SHORT, turn_count: 0 } } });
    expect(result.data?.session_context.filled_from_session_id).toBeUndefined();
    expect(db.updates).toHaveLength(1);
    expect(db.updates[0]).toMatchObject({ id: SHORT, value: { questionnaire_responses: { session_context: { session_id: SHORT } } } });
  });
  it("tells Notion which conversation is answered, and stays silent otherwise", async () => {
    const sync = createConversationalNotionSync(SHORT);
    await sync.push(answers({ ...own(18), session_id: REAL, filled_from_session_id: SHORT }));
    await createConversationalNotionSync(SHORT).push(answers(own()));
    const bodies = fetchFn.mock.calls.map(([, init]) => JSON.parse((init as { body: string }).body));
    expect(bodies[0]).toMatchObject({ sessionId: SHORT, conversationSessionId: REAL });
    expect(bodies[1].sessionId).toBe(SHORT);
    expect(bodies[1]).not.toHaveProperty("conversationSessionId");
  });
});

describe("sync-questionnaire checks the claimed conversation", () => {
  const row = (id: string, extra: Partial<QuestionnaireSessionRow> = {}): QuestionnaireSessionRow => ({ id, user_id: "u", test_invitation_id: "i",
    environment_id: "sandbox-benoit", started_at: id === REAL ? "2026-12-18T15:00:00Z" : "2026-12-19T09:31:00Z", questionnaire_responses: null, ...extra });
  it("reads a well-formed claim only", () => {
    expect(claimedConversationId({ sessionId: SHORT, conversationSessionId: REAL })).toBe(REAL);
    for (const conversationSessionId of [undefined, "", SHORT, "x' or 1=1", 4]) expect(claimedConversationId({ sessionId: SHORT, conversationSessionId })).toBeNull();
  });
  it("accepts the same tester's conversation, before and after its answers are saved", () => {
    expect(isQuestionnaireConversation(row(SHORT), row(REAL))).toBe(true);
    expect(isQuestionnaireConversation(row(SHORT), row(REAL, { questionnaire_responses: { session_context: { filled_from_session_id: SHORT } } }))).toBe(true);
  });
  it.each([
    ["another person", row(SHORT), row(REAL, { user_id: "v" })],
    ["another invitation", row(SHORT), row(REAL, { test_invitation_id: "j" })],
    ["no invitation", row(SHORT, { test_invitation_id: null }), row(REAL, { test_invitation_id: null })],
    ["another environment", row(SHORT), row(REAL, { environment_id: "prod" })],
    ["a later session", row(REAL), row(SHORT)],
    ["too old", row(SHORT), row(REAL, { started_at: "2026-12-01T15:00:00Z" })],
    ["already answered", row(SHORT), row(REAL, { questionnaire_responses: { session_context: { session_id: REAL } } })],
    ["missing", row(SHORT), null],
  ])("refuses %s", (_label, current, target) => {
    expect(isQuestionnaireConversation(current, target)).toBe(false);
  });
});
