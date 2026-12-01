import { describe, expect, it } from "vitest";
import { alignFinishedTurns, formatSeconds, indexVoiceTurns, inputLabel, pipelineSummary, readSouvenirs, serviceLabel, souvenirTitle, stepLabel, turnAlerts, voiceForCharacter } from "./turnDetailReading";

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

  it("reads a Max → Emma turn per character instead of merging the two replies", () => {
    const byTurn = indexVoiceTurns([
      { turn_index: 12, event_name: "voice_turn_finished", character: "max", status: "completed", first_sound: 4456 },
      { turn_index: 12, event_name: "voice_turn_completed", character: "max", stt_ms: "21" },
      { turn_index: 12, event_name: "voice_turn_finished", character: "emma", status: "interrupted" },
    ]);
    const turn = byTurn.get(12)!;
    expect(turn.status).toBe("interrupted");
    expect(voiceForCharacter(turn, "Max")).toMatchObject({ status: "completed", firstSoundMs: 4456, sttMs: 21 });
    expect(voiceForCharacter(turn, "emma")?.status).toBe("interrupted");
    expect(voiceForCharacter(turn, "léo")).toBeUndefined();
    const single = indexVoiceTurns([{ turn_index: 3, event_name: "voice_turn_finished", status: "completed" }]).get(3);
    expect(voiceForCharacter(single, "max")?.status).toBe("completed");
    const maxOnly = indexVoiceTurns([{ turn_index: 11, event_name: "voice_turn_finished", character: "max", status: "interrupted" }]).get(11);
    expect(voiceForCharacter(maxOnly, "emma", true)).toBeUndefined();
    expect(voiceForCharacter(maxOnly, "max", true)?.status).toBe("interrupted");
  });

  it("reads a completed reply at the turn of its completed row, not the next turn_index (session ab76a0c9, turn 11)", () => {
    const finished = [
      { turn_index: 10, event_name: "voice_turn_finished", created_at: "2026-11-27 18:31:49.763416+00", character: "max", status: "completed", first_sound: "2477" },
      { turn_index: 11, event_name: "voice_turn_finished", created_at: "2026-11-27 18:31:55.855563+00", character: "max", status: "interrupted" },
      { turn_index: 12, event_name: "voice_turn_finished", created_at: "2026-11-27 18:32:07.945381+00", character: "max", status: "completed", first_sound: "4456" },
      { turn_index: 12, event_name: "voice_turn_finished", created_at: "2026-11-27 18:32:26.677969+00", character: "emma", status: "interrupted" },
      { turn_index: 14, event_name: "voice_turn_finished", created_at: "2026-11-27 18:32:47.453401+00", character: "emma", status: "completed" },
    ];
    const completed = [
      { turn_index: 10, event_name: "voice_turn_completed", created_at: "2026-11-27 18:31:49.76248+00", character: "max" },
      { turn_index: 11, event_name: "voice_turn_completed", created_at: "2026-11-27 18:32:07.93404+00", character: "max" },
      { turn_index: 14, event_name: "voice_turn_completed", created_at: "2026-11-27 18:32:47.458432+00", character: "emma" },
    ];
    const aligned = alignFinishedTurns(finished, completed);
    expect(aligned.map((row) => row.turn_index)).toEqual([10, 11, 11, 12, 14]);
    expect(finished[2].turn_index).toBe(12);
    const byTurn = indexVoiceTurns([...aligned, ...completed]);
    expect(voiceForCharacter(byTurn.get(11), "max")?.status).toBe("completed");
    expect(voiceForCharacter(byTurn.get(11), "max")?.firstSoundMs).toBe(4456);
    expect(Object.keys(byTurn.get(12)?.byCharacter ?? {})).toEqual(["emma"]);
  });

  it("keeps a finished row at its own turn without a completed row of the same character in the same second", () => {
    const aligned = alignFinishedTurns(
      [
        { turn_index: 5, created_at: "2026-11-27 10:00:01.500+00", character: "max", status: "completed" },
        { turn_index: 7, created_at: "2026-11-27 10:00:10.000+00", character: "max", status: "completed" },
        { turn_index: 8, character: "max", status: "completed" },
      ],
      [
        { turn_index: 4, created_at: "2026-11-27 10:00:01.400+00", character: "emma" },
        { turn_index: 6, created_at: "2026-11-27 10:00:08.500+00", character: "max" },
        { turn_index: 7, created_at: "2026-11-27 10:00:20.000+00", character: "max" },
      ],
    );
    expect(aligned.map((row) => row.turn_index)).toEqual([5, 7, 8]);
  });

  it("orders voice-side durations with the journal first and telemetry filling the gaps", () => {
    expect(pipelineSummary({ stt_service_ms: 19, stt_ms: 40, rag_ms: 120, max_ms: 800, tts_ms: 355, video_ms: 2100, video_status: "failed", total_ms: 3000 }, { sttMs: 99, ttsFirstByteMs: 200 }))
      .toBe("transcription 19 ms · RAG 120 ms · modèle 800 ms · voix (1er son) 355 ms · vidéo 2100 ms (échec) · total 3000 ms");
    expect(pipelineSummary({ max_ms: 800 }, { sttMs: 25, ttsFirstByteMs: 310, videoWaitMs: 1500 }))
      .toBe("transcription 25 ms · modèle 800 ms · voix (1er octet) 310 ms · vidéo 1500 ms");
    expect(pipelineSummary(undefined, {})).toBeNull();
  });

  it("names a souvenir from its indexed heading and keeps unknown ids visible", () => {
    const content = "Personnage: Max Lorenzo | Partie 42/124\n## Il y a quatre jours, jour 1 à la montagne\n\n### SOUVENIR MAX J-4.04 — Emma t'appelle à la fenêtre\n\nPoint de vue : Max";
    expect(souvenirTitle(content)).toBe("SOUVENIR MAX J-4.04 — Emma t'appelle à la fenêtre");
    expect(souvenirTitle("Personnage: Emma\n## Le chalet")).toBe("Le chalet");
    expect(souvenirTitle("Personnage: Emma\nLe lac gelé ce matin-là.")).toBe("Le lac gelé ce matin-là.");
    expect(souvenirTitle("   ")).toBeNull();
    expect(readSouvenirs(["a", "b"], new Map([["a", "Souvenir A"]]))).toEqual([{ id: "a", title: "Souvenir A" }, { id: "b", title: null }]);
  });
});
