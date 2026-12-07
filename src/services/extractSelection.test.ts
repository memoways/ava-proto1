import { describe, expect, it } from "vitest";
import { extractDefaults, extractPlacementFrom, type ExtractSettings } from "@/services/settingsService";
import {
  buildExtractPostVideoContext,
  buildExtractSelectorMessages,
  extractDecisionBlockedReason,
  EXTRACT_MAX_CANDIDATES,
  EXTRACT_MEMORY_LINK_RULE,
  EXTRACT_SELECTOR_SYSTEM_PROMPT,
  extractAnchorText,
  extractMemoryRefsInPlay,
  extractOutOfChronology,
  memoryRefDay,
  memoryRefsDays,
  extractPresentation,
  extractRelevance,
  extractSpecificWordTest,
  extractUsability,
  formatExtractCandidateLine,
  orderExtractCandidates,
  parseExtractSelection,
  selectExtract,
  selectExtractCandidates,
  type ExtractVideo,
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

describe("extract candidates and frequency", () => {
  it("only the unseen path, with the extracts' own frequency rules", () => {
    const videos = [extract({ id: "s" })];
    expect(selectExtractCandidates(videos, { ...base, path: "seen" })).toMatchObject({ ok: false, reason: "extract_film_seen_path" });
    expect(selectExtractCandidates(videos, { ...base, settings: { ...settings, ENABLED: false } })).toMatchObject({ ok: false, reason: "extracts_disabled" });
    expect(selectExtractCandidates(videos, { ...base, userTurn: 1 })).toMatchObject({ ok: false, reason: "extract_first_turn" });
    expect(selectExtractCandidates(videos, { ...base, userTurn: 3, lastExtractTurn: 2 })).toMatchObject({ ok: false, reason: "extract_spacing" });
    expect(selectExtractCandidates(videos, { ...base, settings: { ...settings, MAX_PER_SESSION: 1 }, shownVideoIds: ["s"], userTurn: 9 }))
      .toMatchObject({ ok: false, reason: "extract_session_maximum" });
    expect(selectExtractCandidates(videos, base)).toMatchObject({ ok: true });
  });
  it("without usable extract (transcription absent), nothing is offered and the reasons are counted", () => {
    const result = selectExtractCandidates([extract({ id: "u", dialogue: null })], base);
    expect(result).toMatchObject({ ok: false, reason: "extract_no_usable_candidate", skippedByReason: { transcript_unreliable: 1 } });
  });
  it("an already shown extract is not offered again", () => {
    const result = selectExtractCandidates([extract({ id: "s" }), extract({ id: "t" })], { ...base, shownVideoIds: ["s"] });
    expect(result.ok && result.candidates.map((v) => v.id)).toEqual(["t"]);
  });
});

describe("pool switch", () => {
  const cinematic = { id: "t", type: "transformed", nature: "transformed" as const, characters: [] as string[] };
  const ext = { id: "e", type: "extract", nature: "extract" as const, characters: [] as string[] };
  const input = { path: "unseen" as const, currentCharacter: "max", playedVideoIds: [], extractsShown: 0, minExtractsBeforeCinematic: 2 };
  it("unchanged while the switch is off", () => {
    expect(selectEligibleVideos([cinematic, ext], input).map((v) => v.id)).toEqual(["e"]);
  });
  it("extracts leave the cinematic pool in one switch, whatever the minimum", () => {
    expect(selectEligibleVideos([cinematic, ext], { ...input, extractsSeparate: true }).map((v) => v.id)).toEqual(["t"]);
    expect(selectEligibleVideos([cinematic, ext], { ...input, extractsSeparate: true, minExtractsBeforeCinematic: 0 }).map((v) => v.id)).toEqual(["t"]);
  });
});

describe("selection prompt", () => {
  it("tells apart what is shown and what is said, and lists shown extracts", () => {
    const line = formatExtractCandidateLine(spokenVerified, "v1");
    expect(line).toContain('montre="Un policier');
    expect(line).toContain('dit="Vous avez signé');
    expect(formatExtractCandidateLine(extract({ id: "s" }), "v2")).toContain("extrait silencieux");
    const messages = buildExtractSelectorMessages({ replyText: "Il a signé quelque chose.", userMessage: "Qu'a-t-il signé ?", characterName: "Max",
      candidates: [spokenVerified], shown: [{ title: "Le couteau", summary: "Un couteau sur la table." }] });
    expect(messages[1].content).toContain("EXTRAITS DÉJÀ MONTRÉS");
    expect(messages[1].content).toContain("Le couteau");
    expect(messages[0].content).toContain("APPORTER");
  });
  it("orders by priority", () => {
    expect(orderExtractCandidates([extract({ id: "x", priority: 3 }), extract({ id: "y", priority: 1 })]).map((v) => v.id)).toEqual(["y", "x"]);
  });
});

describe("selection answer", () => {
  const ctx = { replyText: "Il a signé le procès-verbal sans le lire.", userMessage: "Qu'est-ce qui s'est passé au commissariat ?" };
  const answer = (patch: Record<string, unknown>) => JSON.stringify({ videoId: "v1", confidence: 0.9,
    replyCue: "signé le procès-verbal", videoCue: "lit le procès-verbal", complement: "on voit la scène de la signature elle-même", ...patch });
  it("selects a relevant extract with a concrete link and a complement", () => {
    expect(parseExtractSelection(answer({}), [spokenVerified], ctx, ["Max"])).toMatchObject({ status: "selected", videoId: "a" });
  });
  it("a shared theme without a concrete link is refused", () => {
    expect(parseExtractSelection(answer({ replyCue: "famille", videoCue: "famille" }), [spokenVerified], ctx, ["Max"]).status).toBe("weak_link");
  });
  it("high confidence without a shared concrete word, or on a vague word alone, never selects (5 Dec false positives)", () => {
    const attack = extract({ id: "n", title: "Emma attaque inconnu qui s'avère être Max", description: null,
      ai_description: "Une personne se déplace dans un environnement sombre, éclairé par une lampe torche. Des flocons tombent." });
    const shelter = extract({ id: "h", title: "Max découvre l'homme inconnu sous l'abri effondré", description: null,
      ai_description: "La lumière est douce, suggérant un temps couvert ou le crépuscule." });
    const read = (video: ExtractVideo, userMessage: string, replyText: string, replyCue: string, videoCue: string, confidence: number) =>
      parseExtractSelection(JSON.stringify({ videoId: "v1", confidence, replyCue, videoCue, complement: "on voit la scène elle-même" }),
        [video], { userMessage, replyText }, ["Emma"]);
    expect(read(attack, "Il fait quel temps chez vous ?", "Du brouillard, tout le temps.", "Du brouillard, tout le temps", "Des flocons tombent", 0.87))
      .toMatchObject({ status: "weak_link", detail: "no_shared_word" });
    expect(read(attack, "Vous vous disputez souvent ?", "Mais on tient ensemble.", "on tient ensemble", "les deux personnes", 0.99).status).toBe("weak_link");
    expect(read(shelter, "C'est quoi ton plus grand regret ?", "Ne pas avoir été là à temps.", "pas avoir été là à temps", "un temps couvert", 0.99))
      .toMatchObject({ status: "weak_link", detail: "no_shared_word" });
    expect(read(attack, "Tu as eu peur ?", "J'avais la lampe torche.", "la lampe torche", "une lampe torche", 0.75).status).toBe("selected");
    // The shared word may be outside the quoted cue, in the question or the reply.
    expect(read(attack, "Qu'est-ce que tu tenais ?", "J'ai eu très peur. Torche à la main, dehors.", "J'ai eu très peur", "environnement sombre", 0.9).status)
      .toBe("selected");
  });
  it("an extract that adds nothing is refused", () => {
    expect(parseExtractSelection(answer({ complement: "" }), [spokenVerified], ctx, ["Max"]).status).toBe("no_complement");
  });
  it("low confidence, null and unknown ids never select", () => {
    expect(parseExtractSelection(answer({ confidence: 0.4 }), [spokenVerified], ctx).status).toBe("low_confidence");
    expect(parseExtractSelection('{"videoId": null}', [spokenVerified], ctx).status).toBe("none");
    expect(parseExtractSelection(answer({ videoId: "v9" }), [spokenVerified], ctx).status).toBe("invalid");
    expect(parseExtractSelection("pas du json", [spokenVerified], ctx).status).toBe("invalid");
  });
  it("end to end: presentation follows the dialogue; timeout and errors mean no extract", async () => {
    const ok = await selectExtract({ ...ctx, characterName: "Max", candidates: [spokenVerified] }, async () => answer({}));
    expect(ok).toMatchObject({ status: "selected", presentation: "interrupt" });
    const silent = await selectExtract({ ...ctx, characterName: "Max", candidates: [extract({ id: "s" })] }, async () => answer({}));
    expect(silent).toMatchObject({ status: "selected", presentation: "overlay" });
    const slow = await selectExtract({ ...ctx, characterName: "Max", candidates: [spokenVerified], timeoutMs: 20 }, () => new Promise<string>(() => {}));
    expect(slow.status).toBe("timeout");
    const failing = await selectExtract({ ...ctx, characterName: "Max", candidates: [spokenVerified] }, async () => { throw new Error("boom"); });
    expect(failing.status).toBe("error");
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

describe("selector answer budget", () => {
  it("leaves room for the full JSON and asks for short cues", async () => {
    const { EXTRACT_SELECTOR_MAX_TOKENS, EXTRACT_SELECTOR_SYSTEM_PROMPT } = await import("./extractSelection");
    expect(EXTRACT_SELECTOR_MAX_TOKENS).toBeGreaterThanOrEqual(400);
    expect(EXTRACT_SELECTOR_SYSTEM_PROMPT).toContain("Reste bref");
  });
});

describe("memories in play (memories lot 2)", () => {
  const hotel = extract({ id: "hotel", title: "L'hôtel", priority: null, memory_refs: ["max:J-2.08"] });
  const camp = extract({ id: "camp", priority: null, memory_refs: ["max:J-2.20", "emma:J-2.15"] });
  const fillers = Array.from({ length: EXTRACT_MAX_CANDIDATES + 3 }, (_, index) => extract({ id: `f${index}`, priority: 1 }));
  const ids = (videos: ExtractVideo[]) => videos.map((video) => video.id);

  it("keeps only the called character's references, in search rank order; « off » ignores them", () => {
    const sent = ["max:J-2.20", "emma:J-2.15", "max:J-2.08"];
    expect(extractMemoryRefsInPlay(sent, "max", "preference")).toEqual(["max:J-2.20", "max:J-2.08"]);
    expect(extractMemoryRefsInPlay(sent, "emma", "required")).toEqual(["emma:J-2.15"]);
    expect(extractMemoryRefsInPlay(sent, "max", "off")).toEqual([]);
    expect(extractMemoryRefsInPlay(undefined, "max", "preference")).toEqual([]);
  });
  it("puts a linked extract first before the cut, even far down the catalogue and without priority", () => {
    const videos = [...fillers, hotel];
    expect(ids(orderExtractCandidates(videos))).not.toContain("hotel");
    const ordered = orderExtractCandidates(videos, ["max:J-2.08"]);
    expect(ordered[0].id).toBe("hotel");
    expect(ordered).toHaveLength(EXTRACT_MAX_CANDIDATES);
    // Extracts without a reference stay, in their usual order, after the linked ones.
    expect(ids(ordered).slice(1, 3)).toEqual(["f0", "f1"]);
  });
  it("orders linked extracts by best search rank, then priority, then position", () => {
    const first = extract({ id: "p2", priority: 2, memory_refs: ["max:J-2.08"] });
    const second = extract({ id: "p1", priority: 1, memory_refs: ["max:J-2.08"] });
    expect(ids(orderExtractCandidates([first, second, camp], ["max:J-2.20", "max:J-2.08"]))).toEqual(["camp", "p1", "p2"]);
    expect(ids(orderExtractCandidates([camp, first], ["max:J-2.08", "max:J-2.20"]))).toEqual(["p2", "camp"]);
  });
  it("another character's reference on the same extract changes nothing", () => {
    const videos = [extract({ id: "x", priority: 1 }), camp];
    expect(ids(orderExtractCandidates(videos, extractMemoryRefsInPlay(["emma:J-2.15"], "max", "preference")))).toEqual(["x", "camp"]);
  });
  it("without any sent souvenir, order and selector messages are the current ones", () => {
    const videos = [hotel, extract({ id: "x" })];
    const input = { replyText: "J'ai tiré.", userMessage: "Et à l'hôtel ?", characterName: "Max", candidates: videos };
    expect(ids(orderExtractCandidates(videos, []))).toEqual(["x", "hotel"]);
    expect(buildExtractSelectorMessages({ ...input, memoryRefs: [] })).toEqual(buildExtractSelectorMessages(input));
    expect(buildExtractSelectorMessages(input)[0].content).toBe(EXTRACT_SELECTOR_SYSTEM_PROMPT);
  });
  it("marks the linked line only, without any identifier or memory text", () => {
    const [system, user] = buildExtractSelectorMessages({ replyText: "J'ai tiré.", userMessage: "Et à l'hôtel ?", characterName: "Max",
      candidates: [extract({ id: "x" }), hotel], memoryRefs: ["max:J-2.08"] });
    expect(system.content).toContain(EXTRACT_MEMORY_LINK_RULE);
    const lines = user.content.split("\n").filter((line) => line.startsWith("- id="));
    expect(lines[0]).toContain("L'hôtel");
    expect(lines[0]).toMatch(/\| souvenir évoqué$/);
    expect(lines[1]).not.toContain("souvenir évoqué");
    expect(`${system.content}${user.content}`).not.toMatch(/J-2\.08|max:/);
  });
  it("reads the answer against the same order, and the mention never makes a link", async () => {
    const ctx = { replyText: "J'ai vu le policier lire le procès-verbal.", userMessage: "Qu'est-ce qu'il a lu ?", characterName: "Max" };
    const linked = extract({ id: "linked", priority: 9, memory_refs: ["max:J-2.08"] });
    const candidates = [extract({ id: "x" }), linked];
    const answer = (extra: Record<string, unknown>) => async () => JSON.stringify({ videoId: "v1", confidence: 0.9,
      replyCue: "procès-verbal", videoCue: "procès-verbal de l'interrogatoire", complement: "On voit la famille écouter.", ...extra });
    expect(await selectExtract({ ...ctx, candidates, memoryRefs: ["max:J-2.08"] }, answer({}))).toMatchObject({ status: "selected", videoId: "linked" });
    expect(await selectExtract({ ...ctx, candidates, memoryRefs: ["max:J-2.08"] }, answer({ videoCue: "souvenir évoqué" }))).toMatchObject({ status: "weak_link" });
    expect(await selectExtract({ ...ctx, candidates, memoryRefs: ["max:J-2.08"] }, async () => '{"videoId": null}')).toMatchObject({ status: "none" });
  });
  it("the default is « preference » and keeps extracts without reference", () => {
    expect(extractDefaults).toMatchObject({ ENABLED: false, MEMORY_LINK: "preference" });
    const result = selectExtractCandidates([extract({ id: "x" }), hotel], { ...base, memoryRefs: ["max:J-2.08"] });
    expect(result.ok && ids(result.candidates)).toEqual(["x", "hotel"]);
  });
  it("« required » offers linked extracts only, and nothing without a sent souvenir", () => {
    const required: ExtractSettings = { ...settings, MEMORY_LINK: "required" };
    const videos = [extract({ id: "x" }), hotel];
    const result = selectExtractCandidates(videos, { ...base, settings: required, memoryRefs: ["max:J-2.08"] });
    expect(result).toMatchObject({ ok: true, skippedByReason: { no_memory_link: 1 } });
    expect(result.ok && ids(result.candidates)).toEqual(["hotel"]);
    expect(selectExtractCandidates(videos, { ...base, settings: required, memoryRefs: [] }))
      .toMatchObject({ ok: false, reason: "extract_no_linked_candidate", skippedByReason: { no_memory_link: 2 } });
  });
  it("a link changes none of the other filters", () => {
    const refs = ["max:J-2.08"];
    const input = { character: "max", shownVideoIds: [] as string[], requireVerifiedTranscript: true };
    expect(extractUsability(hotel, { ...input, shownVideoIds: ["hotel"] })).toBe("already_shown");
    expect(extractUsability({ ...hotel, nature: "transformed" }, input)).toBe("not_extract");
    expect(extractUsability({ ...hotel, characters: ["emma"] }, input)).toBe("other_character");
    expect(extractUsability({ ...hotel, dialogue: "spoken", transcription: "texte" }, input)).toBe("transcript_unreliable");
    expect(selectExtractCandidates([hotel], { ...base, shownVideoIds: ["hotel"], memoryRefs: refs }).ok).toBe(false);
  });
  it("journals the references in play and whether the extract was linked", () => {
    const fields = extractMemoryJournal({ mode: "preference", refsInPlay: ["max:J-2.08"], videoId: "hotel",
      linked: [{ id: "hotel", refs: ["max:J-2.08"] }, { id: "x", refs: [] }] });
    expect(fields).toEqual({ memoryLink: "preference", memoryRefs: ["max:J-2.08"], memoryLinkedIds: ["hotel"], memoryLinked: true, memorySharedRefs: ["max:J-2.08"] });
    expect(memoryJournalLine(fields)).toBe("Souvenirs en jeu : max:J-2.08 · 1 extrait relié · extrait choisi relié (max:J-2.08)");
    expect(memoryJournalLine(extractMemoryJournal({ mode: "preference", refsInPlay: [], linked: [] }))).toBe("Souvenirs en jeu : aucun");
    expect(memoryJournalLine({})).toBeNull();
    expect(reasonLabel("extract_no_linked_candidate")).toBe("aucun extrait relié à un souvenir en jeu");
  });
});

// Lot 9: the link comes from the question or the start of the reply, with words that tell extracts apart.
describe("extract anchored on the question (lot 9)", () => {
  const filler = (n: number) => extract({ id: `f${n}`, title: `Scène ${n}`, description: `Un homme parle à une femme, scène ${n}, dans une pièce.` });
  const hotel = extract({ id: "hotel", title: "Max tue un protogyne à l'hôtel", description: "Dans la cuisine de l'hôtel, un homme tombe au sol." });
  const abri = extract({ id: "abri", title: "Max découvre l'homme inconnu sous l'abri effondré", description: "Un homme sous l'abri effondré, près de la forêt." });
  const attache = extract({ id: "attache", title: "Max attache l'homme inconnu", description: "Un homme attaché sur une chaise, un homme près de lui." });
  const catalogue = [filler(1), filler(2), filler(3), filler(4), hotel, abri, attache];
  const hotelReply = "À l'hôtel, il y a deux jours, Anne et moi, on cherchait Peter. Le parking était vide. Il ressemblait à celui que j'avais laissé sous l'abri…";
  const peterReply = "Peter, c'est l'homme qu'Anne a retrouvé derrière la porte de l'hôtel. Alors je ne sais plus qui était celui de l'abri.";
  const json = (videoId: string, replyCue: string, videoCue: string) =>
    JSON.stringify({ videoId, confidence: 0.9, replyCue, videoCue, complement: "on voit la scène elle-même" });

  it("anchors on the question and the first two sentences only", () => {
    expect(extractAnchorText({ userMessage: "Et l'abri ?", replyText: "Un. Deux. Trois." })).toBe("Et l'abri ?. Un. Deux");
  });
  it("a word carried by most extracts is not specific", () => {
    const specific = extractSpecificWordTest(catalogue);
    expect(specific("homme")).toBe(false);
    expect(specific("hotel")).toBe(true);
  });
  it("ranks the extract of the question first, whatever the reply quotes later", () => {
    const relevance = extractRelevance(catalogue, { userMessage: "Qu'est-ce qui s'est passé à l'hôtel", replyText: hotelReply }, ["Max"]);
    expect(relevance.get("hotel")!).toBeGreaterThan(relevance.get("abri")!);
    expect(orderExtractCandidates(catalogue, [], relevance)[0].id).toBe("hotel");
    expect(buildExtractSelectorMessages({ replyText: hotelReply, userMessage: "À l'hôtel ?", characterName: "Max", candidates: catalogue })[1].content)
      .toMatch(/EXTRAITS CANDIDATS :\n- id=v1 \| titre="Max tue un protogyne à l'hôtel"/);
  });
  it("refuses the extract of a place quoted at the end of the reply (5 Dec call, hotel question)", () => {
    const ctx = { userMessage: "Qu'est-ce qui s'est passé à l'hôtel", replyText: hotelReply };
    const parsed = parseExtractSelection(json("abri", "laissé sous l'abri", "sous l'abri effondré"), [abri], ctx, ["Max"], extractSpecificWordTest(catalogue));
    expect(parsed).toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
    expect(parseExtractSelection(json("hotel", "À l'hôtel", "cuisine de l'hôtel"), [hotel], ctx, ["Max"], extractSpecificWordTest(catalogue)).status).toBe("selected");
  });
  it("lot 11: a story told over several paragraphs may be cued late when the QUESTION names the extract's subject (call 6e7526f7, turns 2 and 6)", () => {
    const longReply = "On est arrivés devant l'hôtel avec Anne, il y a deux jours. Le parking était vide. Anne avait déjà sorti son pistolet.\n\nLa porte était ouverte. On a avancé jusqu'à la cuisine.\n\nEt puis l'homme roux est apparu.";
    const asked = { userMessage: "Mais raconte-moi ce qui s'est passé à l'hôtel en fait.", replyText: longReply };
    const cued = json("hotel", "l'homme roux est apparu", "un homme tombe au sol");
    const specific = extractSpecificWordTest(catalogue);
    expect(parseExtractSelection(cued, [hotel], asked, ["Max"], specific)).toMatchObject({ status: "selected", videoId: "hotel" });
    // The question must name it: « Et puis » carries no word, the late cue stays refused.
    expect(parseExtractSelection(cued, [hotel], { ...asked, userMessage: "Et puis" }, ["Max"], specific)).toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
    // A cue the reply never says is still refused.
    expect(parseExtractSelection(json("hotel", "la neige tombait", "un homme tombe au sol"), [hotel], asked, ["Max"], specific))
      .toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
    // A shared word of the reply only (not the question) does not open the wide reading.
    expect(parseExtractSelection(cued, [hotel], { ...asked, userMessage: "Mais raconte-moi ce qui s'est passé en fait." }, ["Max"], specific))
      .toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
  });
  it("lot 11: the wide reading never links through a word of the extract's dialogue (« je comprends » of the question)", () => {
    const dialogue = extract({ id: "dire", title: "Il faut le dire à Anne", description: "Deux personnes discutent dans une pièce sombre.", dialogue: "spoken",
      transcription: "Voix 2 : Je comprends. Voix 1 : Faut que je lui en parle.", transcription_verified: true });
    const asked = { userMessage: "Sous l'abri, je comprends pas. Mais raconte-moi ce qui s'est passé à l'hôtel.",
      replyText: "On est arrivés devant l'hôtel. Le parking était vide.\n\nMoi, je savais que je devais lui dire que Peter était mort, mais les mots restaient coincés." };
    const raw = json("dire", "je devais lui dire que Peter était mort", "Faut que je lui en parle");
    expect(parseExtractSelection(raw, [dialogue], asked, ["Max"], () => true)).toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
  });
  it("a generic shared word (« homme ») never links", () => {
    const ctx = { userMessage: "C'est qui Peter", replyText: "Peter, c'est l'homme qu'Anne a retrouvé. Je ne sais plus." };
    const parsed = parseExtractSelection(json("attache", "l'homme", "un homme attaché"), [attache], ctx, ["Max"], extractSpecificWordTest(catalogue));
    expect(parsed.status).toBe("weak_link");
  });
  it("keeps a specific word of the question", () => {
    const ctx = { userMessage: "Et à l'abri, qu'est-ce qui s'est passé", replyText: "Je l'avais attaché là. Le toit était par terre." };
    expect(parseExtractSelection(json("abri", "à l'abri", "sous l'abri effondré"), [abri], ctx, ["Max"], extractSpecificWordTest(catalogue)).status).toBe("selected");
  });
  it("selectExtract applies the same order and gate end to end", async () => {
    const llm = async () => json("v1", "À l'hôtel", "cuisine de l'hôtel");
    const result = await selectExtract({ replyText: hotelReply, userMessage: "Qu'est-ce qui s'est passé à l'hôtel", characterName: "Max", candidates: catalogue }, llm);
    expect(result).toMatchObject({ status: "selected", videoId: "hotel" });
  });
});

describe("chronology and memory link (lot 10, call 6e7526f7)", () => {
  const chalet = extract({ id: "chalet", title: "homme inconnu devant le chalet", description: "Un homme court sur la pelouse devant le chalet.", memory_refs: ["max:J-3.07", "max:J-3.08"] });
  const hotel = extract({ id: "hotel", title: "Max tue un protogyne à l'hôtel", description: "Dans la cuisine de l'hôtel, un homme tombe au sol.", memory_refs: ["max:J-2.08"] });
  const abri = extract({ id: "abri", title: "Max découvre l'homme inconnu sous l'abri effondré", description: "Un homme sous l'abri effondré.", memory_refs: ["max:J-3.16", "max:J-3.19"] });
  const undated = extract({ id: "undated", title: "Gouttes sur assiette", description: "Des gouttes tombent sur une assiette.", memory_refs: [] });

  it("reads the day of a souvenir reference and nothing else", () => {
    expect(memoryRefDay("max:J-2.08")).toBe("J-2");
    expect(memoryRefDay("emma:j-3.20")).toBe("J-3");
    for (const ref of ["max:M-3.01", "max:permanent.01", "max:aujourd'hui.01", "J-2.08", ""]) expect(memoryRefDay(ref)).toBeNull();
    expect([...memoryRefsDays(["max:J-2.05", "max:J-2.09", "max:M-3.01"])]).toEqual(["J-2"]);
  });

  it("an extract of another day than the souvenirs in play is out of order", () => {
    const hotelDay = ["max:J-2.08", "max:J-2.06", "max:J-2.07"];
    expect(extractOutOfChronology(chalet, hotelDay)).toBe(true);
    expect(extractOutOfChronology(hotel, hotelDay)).toBe(false);
    // The reply spans several days: each of them is in order.
    expect(extractOutOfChronology(abri, ["max:J-1.08", "max:J-2.05", "max:J-3.19"])).toBe(false);
    // Nothing judged without a dated souvenir or a dated extract.
    expect(extractOutOfChronology(chalet, ["max:M-3.01", "max:permanent.01"])).toBe(false);
    expect(extractOutOfChronology(chalet, [])).toBe(false);
    expect(extractOutOfChronology(undated, hotelDay)).toBe(false);
    // The player named it: his question wins.
    expect(extractOutOfChronology(chalet, hotelDay, true)).toBe(false);
  });

  it("does not offer the chalet extract on a reply about the hotel, nor the shelter on the hotel question", () => {
    const gate = selectExtractCandidates([chalet, hotel, abri, undated], { ...base, userTurn: 9,
      memoryRefs: ["max:J-2.08", "max:J-2.06", "max:J-2.07"], userMessage: "Ouais, et puis après", extraNames: ["Max"] });
    expect(gate).toMatchObject({ ok: true, skippedByReason: { out_of_chronology: 2 }, outOfChronologyIds: ["chalet", "abri"] });
    expect(gate.ok && gate.candidates.map((video) => video.id)).toEqual(["hotel", "undated"]);
  });

  it("keeps an out-of-day extract the question itself names", () => {
    const gate = selectExtractCandidates([chalet, hotel], { ...base, userTurn: 9,
      memoryRefs: ["max:J-2.08"], userMessage: "C'est quoi cette histoire devant le chalet", extraNames: ["Max"] });
    expect(gate.ok && gate.candidates.map((video) => video.id)).toEqual(["chalet", "hotel"]);
  });

  it("fails visibly when every extract is out of order", () => {
    expect(selectExtractCandidates([chalet], { ...base, userTurn: 9, memoryRefs: ["max:J-2.08"], userMessage: "Et puis", extraNames: [] }))
      .toMatchObject({ ok: false, reason: "extract_no_candidate_in_order", outOfChronologyIds: ["chalet"] });
    expect(reasonLabel("extract_no_candidate_in_order")).toBe("aucun extrait du bon jour");
    expect(reasonLabel("out_of_chronology")).toMatch(/hors chronologie/);
    expect(reasonLabel("overlay_past_recount")).toMatch(/faits passés/);
  });

  it("an extract linked to a souvenir sent for the reply needs no shared word (turn 7, « Et alors, il s'est passé quoi »)", () => {
    const ctx = { userMessage: "Et alors, il s'est passé quoi", replyText: "L'homme roux s'est mis à parler. Puis Anne a saisi une poêle et lui a fracassé la tête. Il est tombé." };
    const raw = JSON.stringify({ videoId: "hotel", confidence: 0.9, replyCue: "Anne a saisi une poêle", videoCue: "un homme tombe au sol", complement: "on voit la chute dans la cuisine" });
    const specific = (word: string) => word !== "homme";
    expect(parseExtractSelection(raw, [hotel], ctx, ["Max"], specific)).toMatchObject({ status: "weak_link", detail: "no_shared_word" });
    expect(parseExtractSelection(raw, [hotel], ctx, ["Max"], specific, new Set(["hotel"]))).toMatchObject({ status: "selected", videoId: "hotel" });
    // The cues are still checked for a linked extract.
    const wrongCue = JSON.stringify({ videoId: "hotel", confidence: 0.9, replyCue: "la neige tombait", videoCue: "un homme tombe au sol", complement: "on voit la chute dans la cuisine" });
    expect(parseExtractSelection(wrongCue, [hotel], ctx, ["Max"], () => true, new Set(["hotel"]))).toMatchObject({ status: "weak_link", detail: "cue_not_in_reply" });
  });

  it("selectExtract passes the souvenirs in play to the link check", async () => {
    const ctx = { replyText: "L'homme roux s'est mis à parler. Puis Anne a saisi une poêle et lui a fracassé la tête. Il est tombé.", userMessage: "Et alors, il s'est passé quoi",
      characterName: "Max", candidates: [hotel, abri, chalet] };
    const llm = async () => JSON.stringify({ videoId: "v1", confidence: 0.9, replyCue: "Anne a saisi une poêle", videoCue: "un homme tombe au sol", complement: "on voit la chute dans la cuisine" });
    expect(await selectExtract({ ...ctx, memoryRefs: ["max:J-2.08"] }, llm)).toMatchObject({ status: "selected", videoId: "hotel" });
  });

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
