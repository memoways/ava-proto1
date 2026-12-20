import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

import {
  buildQuestionnaireRow, cleanTesterLabel, diagnosticText, formatDuration, formatNote, globalNote,
  notionOnlyRows, personName, splitByNotion, type NotionIndexState, type QuestionnaireSessionInput,
} from "./questionnaireAdminList";

const dimension = (score: number | null, answer = "") => ({ question: "Q", answer, follow_up: null, score, score_source: null, score_comment: null, ai_score: null, ai_confidence: null });

function session(id: string, extra: Partial<QuestionnaireSessionInput> = {}, wrapUp: number | null = 4): QuestionnaireSessionInput {
  return {
    id,
    started_at: "2026-12-17T12:43:42Z",
    duration_seconds: 760,
    tester_label: "Mael - 17.12.2026",
    environment_id: "sandbox-benoit",
    locale: "fr",
    questionnaire_responses: {
      version: "conversational-v2",
      dimensions: {
        start_role: dimension(3), interface: dimension(2), characters: dimension(null), immersion: dimension(5),
        technical: dimension(2, "Il y a eu des coupures"), wrap_up: dimension(wrapUp),
      },
      consent: { transcript_storage: true, contact_email: "mael@example.test", opt_in_updates: false, opt_in_feedback: false },
      session_context: { device_class: "desktop", call_mode: "streaming_avatar", avatar_fallback: true, duration_seconds: 755, turn_count: 21, end_reason: "timer", avg_latency_ms: 2900, max_latency_ms: 6100 },
    },
    ...extra,
  };
}

const notion = (rows: Array<{ sessionId: string; people?: string[] }>): NotionIndexState => ({
  state: "ok",
  readAt: "2026-12-20T10:00:00Z",
  rows: new Map(rows.map((row) => [row.sessionId, { sessionId: row.sessionId, pageId: `p-${row.sessionId}`, url: `https://notion.test/${row.sessionId}`, title: "t", status: "Complété", people: row.people ?? [] }])),
});

describe("questionnaire admin list", () => {
  it("prefers the Notion person, then the tester label without its date, then the e-mail", () => {
    expect(cleanTesterLabel("Mael - 17.12.2026")).toBe("Mael");
    expect(cleanTesterLabel("Leo 3 - Decembre 2026")).toBe("Leo 3 - Decembre 2026");
    const row = session("a");
    expect(personName(row, { sessionId: "a", pageId: "p", url: "u", title: "t", status: null, people: ["Maël Drezen"] })).toEqual({ name: "Maël Drezen", source: "notion" });
    expect(personName(row, undefined)).toEqual({ name: "Mael", source: "tester" });
    expect(personName({ ...row, tester_label: null }, undefined)).toEqual({ name: "mael@example.test", source: "email" });
    expect(personName({ ...row, tester_label: null, questionnaire_responses: null }, undefined)).toEqual({ name: "Anonyme", source: "none" });
  });

  it("reads the global note, else the mean of the rated steps", () => {
    expect(formatNote(globalNote(session("a").questionnaire_responses as never))).toBe("4/5");
    expect(formatNote(globalNote(session("b", {}, null).questionnaire_responses as never))).toBe("moy. 3/5");
    expect(formatNote(null)).toBe("—");
  });

  it("builds a line with its context and hides what Notion no longer has", () => {
    const state = notion([{ sessionId: "a", people: ["Maël"] }, { sessionId: "z" }]);
    const rows = [buildQuestionnaireRow(session("a"), state, []), buildQuestionnaireRow(session("b"), state, [])];
    expect(rows[0]).toMatchObject({ name: "Maël", device: "desktop", callMode: "streaming_avatar", avatarFallback: true, durationSeconds: 755, turnCount: 21, missingInNotion: false });
    const { shown, hidden } = splitByNotion(rows);
    expect(shown.map((row) => row.sessionId)).toEqual(["a"]);
    expect(hidden.map((row) => row.sessionId)).toEqual(["b"]);
    expect(notionOnlyRows(state, new Set(["a", "b"])).map((row) => row.sessionId)).toEqual(["z"]);
  });

  it("hides nothing while Notion is unreadable", () => {
    const row = buildQuestionnaireRow(session("a"), { state: "unavailable", error: "x" }, []);
    expect(row.missingInNotion).toBe(false);
    expect(row.name).toBe("Mael");
  });

  it("formats durations", () => {
    expect(formatDuration(755)).toBe("12 min 35");
    expect(formatDuration(42)).toBe("42 s");
    expect(formatDuration(null)).toBe("—");
  });

  it("writes a diagnostic text with the person's words on the technique and every trace", () => {
    const input = session("a");
    const row = buildQuestionnaireRow(input, { state: "unavailable", error: "x" }, []);
    const text = diagnosticText(row, input.questionnaire_responses as never, [
      { sessionId: "a", at: "2026-12-17T12:45:00Z", kind: "failure", title: "Réplique 3 en échec", detail: "llm · HTTP 503", turnIndex: 3 },
    ]);
    expect(text).toContain("# Bugs de la session a");
    expect(text).toContain("> Il y a eu des coupures");
    expect(text).toContain("- [PANNE] 2026-12-17T12:45:00Z · réplique 3 · Réplique 3 en échec\n  llm · HTTP 503");
    expect(text).not.toContain("mael@example.test");
  });
});
