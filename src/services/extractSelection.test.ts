import { describe, expect, it } from "vitest";
import { extractDefaults, extractPlacementFrom, type ExtractSettings } from "@/services/settingsService";
import {
  buildExtractPostVideoContext,
  buildExtractSelectorMessages,
  extractDecisionBlockedReason,
  extractForMemory,
  extractMemoriesInPlay,
  extractPresentation,
  extractUsability,
  parseExtractSelection,
  selectExtract,
  selectExtractCandidates,
  type ExtractVideo,
  type SentMemory,
} from "./extractSelection";
import { extractMemoryJournal, memoryJournalLine, reasonLabel } from "./videoDecisionLog";
import { selectEligibleVideos } from "./videoEligibility";
import { formatWatchedVideos, watchedVideoFrom } from "./watchedVideoMemory";

function extract(overrides: Partial<ExtractVideo> & { id: string }): ExtractVideo {
  return {
    title: "Le procès-verbal", nature: "extract", characters: ["all"], video_url: "https://cdn/x.mp4", context: null,
    description: "Un policier lit le procès-verbal de l'interrogatoire devant la famille.", ai_description: null, themes: [],
    priority: 1, transcription: null, dialogue: "silent", transcription_verified: false, ...overrides,
  };
}
const settings: ExtractSettings = { ...extractDefaults, ENABLED: true, MIN_TURNS_BEFORE_FIRST: 2, MIN_TURNS_BETWEEN: 2 };
const base = { path: "unseen" as const, character: "max", shownVideoIds: [] as string[], settings, userTurn: 3, lastExtractTurn: null };
const spokenVerified = extract({ id: "a", dialogue: "spoken", transcription: "Vous avez signé le procès-verbal, monsieur.", transcription_verified: true });

describe("extract usability", () => {
  it("accepts silent and verified spoken extracts only", () => {
    const input = { character: "max", shownVideoIds: [], requireVerifiedTranscript: true };
    expect(extractUsability(extract({ id: "s" }), input)).toBe("usable");
    expect(extractUsability(spokenVerified, input)).toBe("usable");
    expect(extractUsability(extract({ id: "u", dialogue: "spoken", transcription: "texte", transcription_verified: false }), input)).toBe("transcript_unreliable");
    expect(extractUsability(extract({ id: "m", dialogue: "spoken", transcription: " ", transcription_verified: true }), input)).toBe("transcript_unreliable");
    expect(extractUsability(extract({ id: "n", dialogue: null }), input)).toBe("transcript_unreliable");
  });
  it("accepts an unverified transcription only when the setting allows it", () => {
    const unverified = extract({ id: "u", dialogue: "spoken", transcription: "texte", transcription_verified: false });
    expect(extractUsability(unverified, { character: "max", shownVideoIds: [], requireVerifiedTranscript: false })).toBe("usable");
  });
  it("rejects shown, medialess, other-character and non-extract videos", () => {
    const input = { character: "max", shownVideoIds: ["a"], requireVerifiedTranscript: true };
    expect(extractUsability(spokenVerified, input)).toBe("already_shown");
    expect(extractUsability(extract({ id: "b", video_url: "" }), input)).toBe("no_media");
    expect(extractUsability(extract({ id: "c", characters: ["emma"] }), input)).toBe("other_character");
    expect(extractUsability(extract({ id: "d", nature: "transformed" }), input)).toBe("not_extract");
  });
  it("silent plays over the voice, spoken after it", () => {
    expect(extractPresentation(extract({ id: "s" }))).toBe("overlay");
    expect(extractPresentation(spokenVerified)).toBe("interrupt");
  });
});

describe("extract candidates: only a souvenir sent for this reply opens them (lot 18)", () => {
  const hotel = extract({ id: "hotel", memory_refs: ["max:J-2.08"] });
  const untagged = extract({ id: "untagged", memory_refs: [] });
  const input = { ...base, memoryRefs: ["max:J-2.08"] };

  it("only the unseen path, with the extracts' own frequency rules", () => {
    expect(selectExtractCandidates([hotel], { ...input, path: "seen" })).toMatchObject({ ok: false, reason: "extract_film_seen_path" });
    expect(selectExtractCandidates([hotel], { ...input, settings: { ...settings, ENABLED: false } })).toMatchObject({ ok: false, reason: "extracts_disabled" });
    expect(selectExtractCandidates([hotel], { ...input, userTurn: 1 })).toMatchObject({ ok: false, reason: "extract_first_turn" });
    expect(selectExtractCandidates([hotel], { ...input, lastExtractTurn: 2 })).toMatchObject({ ok: false, reason: "extract_spacing" });
    expect(selectExtractCandidates([hotel], { ...input, settings: { ...settings, MAX_PER_SESSION: 1 }, shownVideoIds: ["hotel"], userTurn: 9 }))
      .toMatchObject({ ok: false, reason: "extract_session_maximum" });
    expect(selectExtractCandidates([hotel], input)).toMatchObject({ ok: true });
  });

  it("never offers an extract without a code, or with another souvenir's code", () => {
    expect(selectExtractCandidates([hotel, untagged], input)).toMatchObject({ ok: true, candidates: [{ id: "hotel" }], skippedByReason: { no_memory_link: 1 } });
    expect(selectExtractCandidates([hotel, untagged], { ...input, memoryRefs: ["max:J-2.05"] }))
      .toMatchObject({ ok: false, reason: "extract_no_linked_candidate" });
    expect(selectExtractCandidates([hotel], { ...input, memoryRefs: [] })).toMatchObject({ ok: false, reason: "extract_no_linked_candidate" });
    // The player naming the place opens nothing.
    expect(selectExtractCandidates([hotel], { ...input, memoryRefs: [], userMessage: "Et à l'hôtel, le protogyne ?" }))
      .toMatchObject({ ok: false, reason: "extract_no_linked_candidate" });
  });

  it("keeps only the called character's souvenirs, in search order", () => {
    const sent = [{ ref: "max:J-2.20", text: "a" }, { ref: "emma:J-2.15", text: "b" }, { ref: "max:J-2.08", text: "c" }];
    expect(extractMemoriesInPlay(sent, "max").map((memory) => memory.ref)).toEqual(["max:J-2.20", "max:J-2.08"]);
    expect(extractMemoriesInPlay(sent, "ava")).toEqual([]);
    expect(extractMemoriesInPlay(undefined, "max")).toEqual([]);
  });

  it("several extracts of one souvenir: lowest priority number, then catalogue order", () => {
    const videos = [extract({ id: "p2", priority: 2, memory_refs: ["max:J-2.08"] }), extract({ id: "p1", priority: 1, memory_refs: ["max:J-2.08"] }),
      extract({ id: "p1bis", priority: 1, memory_refs: ["max:J-2.08"] })];
    expect(extractForMemory(videos, "max:J-2.08")?.id).toBe("p1");
    expect(extractForMemory(videos, "max:J-1.06")).toBeNull();
  });
});

describe("identification answer", () => {
  const memories: SentMemory[] = [{ ref: "max:J-1.06", text: "### SOUVENIR MAX J-1.06 / devant le chalet" }, { ref: "max:J-3.19", text: "### SOUVENIR MAX J-3.19 / abri" }];
  const reply = "Agotha tenait un pistolet braqué vers Emma, alors j'ai pris le fusil.";
  const answer = (patch: Record<string, unknown> = {}) => JSON.stringify({ souvenir: "s1", confidence: 0.9, replyCue: "un pistolet braqué vers Emma", ...patch });

  it("names one listed souvenir, quoted from the reply", () => {
    expect(parseExtractSelection(answer(), memories, reply)).toMatchObject({ status: "identified", memoryRef: "max:J-1.06" });
  });
  it("none, doubt, unknown id and invented quote never identify", () => {
    expect(parseExtractSelection('{"souvenir": null}', memories, reply).status).toBe("none");
    expect(parseExtractSelection(answer({ confidence: 0.4 }), memories, reply).status).toBe("low_confidence");
    expect(parseExtractSelection(answer({ souvenir: "s9" }), memories, reply).status).toBe("invalid");
    expect(parseExtractSelection(answer({ souvenir: ["s1", "s2"] }), memories, reply).status).toBe("invalid");
    expect(parseExtractSelection(answer({ replyCue: "la neige tombait" }), memories, reply)).toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
    expect(parseExtractSelection("pas du json", memories, reply).status).toBe("invalid");
  });
  it("sends the souvenir texts, never a video", () => {
    const [, user] = buildExtractSelectorMessages({ replyText: reply, userMessage: "Et hier ?", characterName: "Max", memories });
    expect(user.content).toContain("[s1]");
    expect(user.content).toContain("J-3.19 / abri");
    expect(user.content).not.toContain("titre=");
  });
});

describe("call f014f1db, 10 December: no extract of another moment", () => {
  const chaletMan = extract({ id: "chalet", memory_refs: ["max:J-3.07", "max:J-3.08"] });
  const speech = extract({ id: "discours", memory_refs: ["max:J-2.07"] });
  const neighbours = extract({ id: "voisins", memory_refs: ["max:J-4.04", "max:J-4.05"] });
  const shelter = extract({ id: "abri", memory_refs: ["max:J-3.16", "max:J-3.19"] });
  const attack = extract({ id: "attaque", memory_refs: ["max:J-5.10"] });
  const hotel = extract({ id: "hotel", memory_refs: ["max:J-2.08"] });
  const videos = [chaletMan, speech, neighbours, shelter, attack, hotel];
  const memories = (...refs: string[]): SentMemory[] => refs.map((ref) => ({ ref, text: ref }));
  const turn = async (sent: SentMemory[], reply: string, answer: string) => {
    const gate = selectExtractCandidates(videos, { ...base, userTurn: 9, memoryRefs: sent.map((memory) => memory.ref) });
    if ("reason" in gate) return { status: gate.reason };
    return selectExtract({ replyText: reply, userMessage: "Et alors ?", characterName: "Max", memories: sent, candidates: gate.candidates }, async () => answer);
  };
  const told = (souvenir: string | null, replyCue: string) => JSON.stringify({ souvenir, confidence: 0.95, replyCue });

  it("turn 3: the chalet of another day is not even offered", async () => {
    expect(await turn(memories("max:J-1.06", "max:J-1.16", "max:J-1.17"), "Agotha braquait son pistolet.", told("s1", "Agotha braquait son pistolet")))
      .toEqual({ status: "extract_no_linked_candidate" });
  });
  it("turn 6: the souvenir told has no extract, the other one's extract stays out", async () => {
    expect(await turn(memories("max:J-1.08", "max:J-1.09", "max:J-3.19"), "Karine courait vers Louise.", told("s2", "Karine courait vers Louise")))
      .toMatchObject({ status: "no_extract_for_memory", memoryRef: "max:J-1.09" });
  });
  it("turn 8: the story told is none of the souvenirs sent", async () => {
    expect(await turn(memories("max:J-5.08", "max:J-2.09", "max:J-5.10"), "Devant le chalet, hier.", '{"souvenir": null}'))
      .toMatchObject({ status: "none" });
  });
  it("keeps the shelter and the hotel when their own souvenir is the one told", async () => {
    expect(await turn(memories("max:J-3.19"), "Le corps était là, sous l'abri.", told("s1", "sous l'abri")))
      .toMatchObject({ status: "selected", videoId: "abri", memoryRef: "max:J-3.19" });
    expect(await turn(memories("max:J-2.05", "max:J-2.08"), "Anne a saisi une poêle.", told("s2", "Anne a saisi une poêle")))
      .toMatchObject({ status: "selected", videoId: "hotel", presentation: "overlay" });
  });
  it("timeout and errors mean no extract", async () => {
    const input = { replyText: "Anne a saisi une poêle.", userMessage: "?", characterName: "Max", memories: memories("max:J-2.08"), candidates: [hotel] };
    expect((await selectExtract({ ...input, timeoutMs: 20 }, () => new Promise<string>(() => {}))).status).toBe("timeout");
    expect((await selectExtract(input, async () => { throw new Error("boom"); })).status).toBe("error");
  });
});

describe("journal", () => {
  it("keeps the references sent, the one told and the extract's link", () => {
    const fields = extractMemoryJournal({ refsInPlay: ["max:J-2.08"], told: "max:J-2.08", videoId: "hotel", linked: [{ id: "hotel", refs: ["max:J-2.08"] }] });
    expect(memoryJournalLine(fields)).toBe("Souvenirs en jeu : max:J-2.08 · 1 extrait relié · souvenir raconté : max:J-2.08 · extrait choisi relié");
    expect(memoryJournalLine(extractMemoryJournal({ refsInPlay: [], linked: [] }))).toBe("Souvenirs en jeu : aucun");
    expect(memoryJournalLine({})).toBeNull();
    expect(reasonLabel("extract_selection_no_extract_for_memory")).toBe("aucun extrait pour le souvenir raconté");
  });
});

describe("extracts never come through the cinematic pool", () => {
  it("whatever the settings", () => {
    const cinematic = { id: "t", type: "transformed", nature: "transformed" as const, characters: [] as string[] };
    const ext = { id: "e", type: "extract", nature: "extract" as const, characters: [] as string[] };
    expect(selectEligibleVideos([cinematic, ext], { currentCharacter: "max", playedVideoIds: [] }).map((v) => v.id)).toEqual(["t"]);
  });
});

describe("late or misattached decision", () => {
  const ok = { turnIsCurrent: true, replyInFlight: true, sameCharacter: true, transitionIdle: true, alreadyShown: false,
    enoughSpeechForOverlay: true, presentation: "interrupt" as const };
  it("applies only to the current turn, character and an idle transition", () => {
    expect(extractDecisionBlockedReason(ok)).toBeNull();
    expect(extractDecisionBlockedReason({ ...ok, turnIsCurrent: false })).toBe("extract_other_turn");
    expect(extractDecisionBlockedReason({ ...ok, sameCharacter: false })).toBe("extract_other_character");
    expect(extractDecisionBlockedReason({ ...ok, replyInFlight: false })).toBe("extract_reply_over");
    expect(extractDecisionBlockedReason({ ...ok, transitionIdle: false })).toBe("extract_video_overlap");
    expect(extractDecisionBlockedReason({ ...ok, alreadyShown: true })).toBe("extract_already_shown");
  });
  it("a silent extract also needs enough speech to cover; a spoken one does not", () => {
    expect(extractDecisionBlockedReason({ ...ok, presentation: "overlay", enoughSpeechForOverlay: false })).toBe("extract_reply_too_short");
    expect(extractDecisionBlockedReason({ ...ok, enoughSpeechForOverlay: false })).toBeNull();
  });
});

describe("resumption", () => {
  it("restates the question and only what was really broadcast", () => {
    const full = buildExtractPostVideoContext(spokenVerified, { question: "Qu'a-t-il signé ?", partial: false });
    expect(full).toContain("Qu'a-t-il signé ?");
    expect(full).toContain("Vous avez signé le procès-verbal");
    const partial = buildExtractPostVideoContext(spokenVerified, { question: "Qu'a-t-il signé ?", partial: true });
    expect(partial).not.toContain("Vous avez signé le procès-verbal");
    expect(partial).toContain("interrompu");
  });
  it("watched memory keeps what was said for a heard spoken extract only", () => {
    const heard = watchedVideoFrom(spokenVerified, 3, false, { transcription: spokenVerified.transcription });
    expect(formatWatchedVideos([heard])).toContain("dit : « Vous avez signé");
    const cut = watchedVideoFrom(spokenVerified, 3, true, { transcription: spokenVerified.transcription });
    expect(formatWatchedVideos([cut])).not.toContain("dit :");
    expect(formatWatchedVideos([watchedVideoFrom(spokenVerified, 3, false)])).not.toContain("dit :");
  });
});

describe("presentation", () => {
  it("a silent extract plays after the reply when the setting says so", () => {
    expect(extractPresentation(extract({ id: "s" }), "after")).toBe("interrupt");
    expect(extractPresentation(extract({ id: "s" }), "during")).toBe("overlay");
    expect(extractPresentation(extract({ id: "s" }))).toBe("overlay");
  });

  it("lot 11: « cue » placement lays a silent extract over the voice and keeps a spoken one after the reply", () => {
    expect(extractPresentation(extract({ id: "s" }), "cue")).toBe("overlay");
    expect(extractPresentation(spokenVerified, "cue")).toBe("interrupt");
  });

  it("« Après la réplique » : the video's own box wins over every general setting", () => {
    for (const placement of ["during", "cue", "after"] as const) {
      expect(extractPresentation(extract({ id: "box", after_reply: true }), placement)).toBe("interrupt");
    }
    expect(extractPresentation(extract({ id: "nobox", after_reply: false }), "cue")).toBe("overlay");
    expect(extractPlacementFrom("cue")).toBe("cue");
    expect(extractPlacementFrom("after")).toBe("after");
    expect(extractPlacementFrom("nonsense")).toBe("during");
    expect(extractDefaults.PLACEMENT).toBe("during");
  });
});
