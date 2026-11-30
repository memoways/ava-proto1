import { describe, expect, it } from "vitest";
import { formatSeconds, indexVoiceTurns, inputLabel, pipelineSummary, serviceLabel, stepLabel, turnAlerts } from "./turnDetailReading";

describe("turn detail reading", () => {
  it("merges the finished and completed voice events of a turn, without guessing missing fields", () => {
    const byTurn = indexVoiceTurns([
      { turn_index: 4, event_name: "voice_turn_finished", status: "completed", input_mode: "push_to_talk", first_sound: "4284",
        services: [{ service: "stt", requested_provider: "Gamilab", effective_provider: "Deepgram", effective_model: "nova-3", fallback: true }],
        capture_error: { kind: "permission", name: "NotAllowedError", message: "denied" } },
      { turn_index: 4, event_name: "voice_turn_completed", severity: "critical", blocker_step: "unknown", trigger: "ptt_flush", had_fallback: true, tts_failed: 2 },
      { turn_index: 5, event_name: "voice_turn_gm", status: "completed" },
      { turn_index: null, event_name: "voice_turn_finished", status: "failed" },
    ]);
    const turn = byTurn.get(4)!;
    expect(turn.firstSoundMs).toBe(4284);
    expect(turn.blocker).toBeUndefined();
    expect(inputLabel(turn)).toBe("appui pour parler · bouton relâché");
    expect(serviceLabel(turn.stt)).toBe("Deepgram · nova-3 (repli)");
    expect(turn.llm).toBeUndefined();
    expect(byTurn.has(5)).toBe(false);
    expect(turnAlerts({ voice: turn, hasReply: true })).toEqual([
      { tone: "error", text: "Micro : permission · NotAllowedError" },
      { tone: "error", text: "2 morceaux de voix en échec" },
      { tone: "warning", text: "Transcription de repli · Deepgram" },
    ]);
  });

  it("says nothing when a turn went well, and labels steps and seconds in French", () => {
    expect(turnAlerts({ voice: { status: "completed" }, hasReply: true, gmStatus: "executed" })).toEqual([]);
    expect(turnAlerts({ hasReply: true, gmStatus: "invalid", gmReason: "invalid_json" }))
      .toEqual([{ tone: "warning", text: "Game Master invalide · invalid_json" }]);
    expect(formatSeconds(3483)).toBe("3,5 s");
    expect(stepLabel("max_ms")).toBe("modèle");
    expect(pipelineSummary({ rag_ms: 120, max_ms: 800, total_ms: 1000, blocker: "max_ms" })).toBe("RAG 120 ms · modèle 800 ms · total 1000 ms");
  });
});
