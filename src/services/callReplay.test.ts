import { describe, expect, it } from "vitest";
import { buildReplayTurns, formatCallReplayReport, measureReply, previousHeardReplies, rebuildMemoryAtTurn, summarizeInputs, type RecordedCall } from "@/services/callReplay";
import type { PRD4PostTurnEvaluation } from "@/types";

const T0 = Date.parse("2026-12-04T12:49:39.296Z");
const at = (seconds: number) => T0 + seconds * 1000;
const iso = (seconds: number) => new Date(at(seconds)).toISOString();

const delta = (topic: string, tier: "contact" | "link") => ({
  topics: [topic], userFacts: [], commitments: [], openThreads: [], maxDisclosures: [], resolvedThreadIds: [],
  interlocutor: { name: null, role: null, traits: [] }, lastExchange: topic,
  relationship: { tier, depth: "fissure", trust: "neutre", evidence: [], sourceTurn: 1, characterKey: "max", justification: "", policyVersion: "v1", topicOpenness: {}, emotionalState: null },
});

const gm = (turn: number, writtenAt: number, extra: Partial<PRD4PostTurnEvaluation> = {}): PRD4PostTurnEvaluation => ({
  engagement_delta: 0, confusion_detected: false, role_usage_quality: "unknown", topics_covered: [`sujet ${turn}`],
  transition_recommended: false, cinematic_hint: null, next_turn_guidance: `Conseil après ${turn}.`, end_recommended: false,
  moderation_flag: false, notes: "", turn_index: turn, character_key: "max", execution_status: "executed",
  created_at: iso(writtenAt), gm_mode: "full", speech_guidance: "on", speech_state_played: turn === 1 ? "Bloqué" : null,
  injected: { text: turn === 3 ? "Conseil après 1." : "", speechState: null, topicsCovered: [] },
  character_state_used: { lucidite: 1 } as never, character_state_after: { lucidite: 2 } as never,
  memory_delta: delta(`sujet ${turn}`, turn === 2 ? "link" : "contact") as never,
  orchestration_version_id: "v-88", orchestration_config: { editor: { gmMode: "full" } } as never,
  speech_relationship_tier: "contact",
  ...extra,
});

const reply = (turn: number, seconds: number, text: string, extra: Record<string, unknown> = {}) => ({
  role: "max", content: text, timestamp: at(seconds), spokenWith: "max",
  delivery: { turnId: `s:${turn}`, turnIndex: turn, character: "max", generated: text, delivered: text, uncertain: "", privateContinuation: "", status: "completed", intent: null, scheduledSamples: null, playedSamples: null, sampleRate: null },
  pipeline: { prompt: { variant: "optimized_v3", systemChars: 1, limitChars: 2, sections: [], souvenirs: [`souvenir-${turn}`] } },
  ...extra,
});

function call(): RecordedCall {
  return {
    id: "973aea25-04da-4d68-a687-6c7e0c4b223b", environment_id: "sandbox-ulrich", started_at: iso(-5),
    orchestration_version_id: "v-88",
    conversation_log: [
      { role: "max", content: "Oui, c'est Max.", timestamp: at(0), callStart: { startedAt: at(0) }, delivery: { turnIndex: 0, status: "completed", delivered: "Oui, c'est Max.", generated: "Oui, c'est Max." } },
      { role: "user", content: "Raconte le chalet.", timestamp: at(20), spokenWith: "max" },
      reply(1, 23, "Le chalet. Agotha tenait son arme sur Emma ce soir-là."),
      { role: "user", content: "Et après ?", timestamp: at(60), spokenWith: "max" },
      reply(2, 62, "Agotha tenait son arme sur Emma ce soir-là. Léo m'a pris le fusil."),
      { role: "user", content: "Et puis ?", timestamp: at(80), spokenWith: "max" },
      reply(3, 82, "On est rentrés."),
      { role: "user", content: "Et les autres ?", timestamp: at(100), spokenWith: "max" },
      { role: "max", content: "Je ne sais pas.", timestamp: at(103), spokenWith: "max", pipeline: { prompt: { variant: "optimized_v3", systemChars: 1, limitChars: 2, sections: [], souvenirs: ["souvenir-4"] } } },
    ] as never,
    gm_post_turn_log: [
      gm(1, 30), // written after turn 2 started? no: 30 s < 60 s, read by turn 2
      gm(2, 81), // written 1 s after turn 3 started: inside the race window, not read
      gm(3, 99.5), // written 0.5 s before turn 4: read, but doubtful
    ],
    character_speech_runtime: { max: { rugosite: 3, settings_version: "2026-12-02", environment_id: "sandbox-ulrich", state_profile: null } },
  };
}

describe("callReplay — inputs of a recorded call", () => {
  it("lists each player turn with its recorded words, history before it and original reply", () => {
    const turns = buildReplayTurns(call());
    expect(turns.map((turn) => turn.turn)).toEqual([1, 2, 3, 4]);
    expect(turns[1]).toMatchObject({ character: "max", userMessage: "Et après ?", timeElapsedSeconds: 60, souvenirIds: ["souvenir-2"] });
    expect(turns[1].history.map((message) => message.content)).toEqual(["Oui, c'est Max.", "Raconte le chalet.", "Le chalet. Agotha tenait son arme sur Emma ce soir-là."]);
    expect(turns[3].original).toEqual({ generated: "Je ne sais pas.", heard: "Je ne sais pas.", status: null });
  });

  it("rebuilds the memory from the GM deltas written before the turn, in write order", () => {
    const entries = call().gm_post_turn_log as PRD4PostTurnEvaluation[];
    expect(rebuildMemoryAtTurn(entries, 1, at(20)).applied).toEqual([]);
    expect(rebuildMemoryAtTurn(entries, 2, at(60))).toMatchObject({ applied: [1], late: [] });
    const third = rebuildMemoryAtTurn(entries, 3, at(80));
    expect(third).toMatchObject({ applied: [1], late: [2], race: [2] });
    expect(JSON.stringify(third.memory.topics)).toContain("sujet 1");
    expect(JSON.stringify(third.memory.topics)).not.toContain("sujet 2");
    expect(rebuildMemoryAtTurn(entries, 4, at(100)).memory.lastTurn).toBe(3);
  });

  it("flags a GM write that may or may not have been read as approximate, never as recorded", () => {
    const turns = buildReplayTurns(call());
    const memoryNote = (index: number) => turns[index].notes.find((note) => note.key === "memory")!;
    expect(memoryNote(1).status).toBe("rebuilt");
    expect(memoryNote(2).status).toBe("approximate");
    expect(memoryNote(3).status).toBe("approximate");
  });

  it("uses the GM text the character really received, and rebuilds it only when the turn has no GM entry", () => {
    const turns = buildReplayTurns(call());
    expect(turns[2].injected.text).toBe("Conseil après 1.");
    expect(turns[2].notes.find((note) => note.key === "gm_injected")!.status).toBe("recorded");
    // Turn 4 has no GM entry: guidance of turn 3, written 0.5 s before it started.
    expect(turns[3].injected).toEqual({ text: "Conseil après 3.", speechState: null, topicsCovered: ["sujet 1", "sujet 2", "sujet 3"] });
    expect(turns[3].notes.find((note) => note.key === "gm_injected")!.status).toBe("approximate");
    expect(turns[3].characterStateUsed).toEqual({ lucidite: 2 });
  });

  it("takes the published configuration from the GM log and recent speech states from earlier turns", () => {
    const turns = buildReplayTurns(call());
    expect(turns[0].director).toEqual({ versionId: "v-88", config: { editor: { gmMode: "full" } } });
    expect(turns[3].notes.find((note) => note.key === "director")!.status).toBe("rebuilt");
    expect(turns[1].recentSpeechStates).toEqual(["Bloqué"]);
  });

  it("knows the summary only when it was written before the turn, otherwise says it is missing", () => {
    const summaries = [{ character_key: "max", summary: "- Le chalet.", last_turn: 2, updated_at: iso(90) }];
    const turns = buildReplayTurns(call(), { summaries, summaryEvery: 2 });
    expect(turns[1].summary).toBeNull();
    expect(turns[1].notes.find((note) => note.key === "summary")!.status).toBe("rebuilt");
    expect(turns[2].notes.find((note) => note.key === "summary")!.status).toBe("missing");
    expect(turns[3].summary).toEqual({ summary: "- Le chalet.", lastTurn: 2 });
  });

  it("says when the GM log is empty instead of inventing guidance", () => {
    const turns = buildReplayTurns({ ...call(), gm_post_turn_log: [] });
    expect(turns[1].injected.text).toBe("");
    expect(turns[1].notes.find((note) => note.key === "gm_injected")!.status).toBe("missing");
    expect(turns[1].notes.find((note) => note.key === "director")!.status).toBe("missing");
  });
});

describe("callReplay — measures and report", () => {
  it("counts words, sentences, tics and sentences already said earlier in the call", () => {
    const turns = buildReplayTurns(call());
    const measure = measureReply(turns[1].original.heard, turns[1].userMessage, previousHeardReplies(turns[1]));
    expect(measure.words).toBe(13);
    expect(measure.sentences).toBe(2);
    expect(measure.repeated).toEqual(["Agotha tenait son arme sur Emma ce soir-là."]);
  });

  it("writes an inventory, the differences with today and each turn side by side", () => {
    const turns = buildReplayTurns(call());
    const report = formatCallReplayReport({
      session: "973aea25-04da", env: "sandbox-ulrich", startedAt: iso(0), playEnv: "sandbox-ulrich", codeSha: "abc12345",
      date: "2026-12-04", dryRun: false, costUsd: 0.004, estimateUsd: 0.005, differences: ["Fiche Max : même version."],
      turns: turns.slice(1, 2).map((turn) => ({
        turn: turn.turn, character: turn.character, question: turn.userMessage, loggedTier: "contact", rebuiltTier: "link", notes: turn.notes,
        souvenirs: [{ id: "souvenir-2", label: "J-1.14", found: true }],
        original: { text: turn.original.heard, status: "completed", measure: measureReply(turn.original.heard, turn.userMessage, previousHeardReplies(turn)) },
        replays: [{ text: "Léo m'a pris le fusil.", error: null, injectedMatches: false, souvenirs: turn.souvenirIds, measure: measureReply("Léo m'a pris le fusil.", turn.userMessage, []) }],
      })),
    });
    expect(report).toContain("| Mémoire structurée | reconstruit 1 |");
    expect(report).toContain("- Fiche Max : même version.");
    expect(report).toContain("Palier de relation : link (enregistré : contact) ⚠ différent");
    expect(report).toContain("⚠ consigne du Game Master différente de l'origine");
    expect(report).toContain("> Léo m'a pris le fusil.");
    expect(report).toContain("| Phrases déjà dites (total, par passage) | 1 | 0.0 |");
  });

  it("groups the input statuses and lists the turns to watch", () => {
    const rows = summarizeInputs(buildReplayTurns(call()));
    expect(rows.find((row) => row.key === "memory")).toEqual({ key: "memory", counts: { rebuilt: 2, approximate: 2 }, turns: "3, 4" });
  });
});
