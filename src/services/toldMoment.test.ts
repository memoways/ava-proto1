import { describe, expect, it, vi } from "vitest";
import type { ExtractVideo } from "./extractSelection";
import type { MemoryLinkVideo } from "./cinematicMemoryLink";
import {
  buildToldMomentMessages, generalImageAllowed, generalImageReason, identifyToldMoment, parseToldMoment, quotedPassage, storyMoments, toldAmbianceCandidates, toldAmbianceLevel, toldCinematic,
  toldExtractSelection, toldMomentDay, toldMomentJournal, type MomentVideo, type ToldMoment,
} from "./toldMoment";
import { planCinematicTurn, toldMomentActive } from "./cinematicSelectionRules";
import { toldMomentLine } from "./videoDecisionLog";

const video = (id: string, extra: Partial<MomentVideo & ExtractVideo & MemoryLinkVideo> = {}) => ({
  id, title: id, nature: "transformed", characters: ["max"], video_url: `https://v/${id}`, memory_refs: [], priority: 5, context: null, description: null,
  ai_description: null, themes: [], transcription: null, dialogue: "silent", transcription_verified: true, after_reply: false, ...extra,
}) as unknown as MomentVideo & ExtractVideo & MemoryLinkVideo;

const rifleExtract = video("rifle-extract", { nature: "extract", memory_refs: ["max:J-1.13"] });
const rifleExtractSpoken = video("rifle-spoken", { nature: "extract", dialogue: "spoken", memory_refs: ["max:J-1.13"], priority: 9 });
const collapse = video("collapse", { memory_refs: ["max:J-1.14", "max:J-1.15"], description: "Max s'effondre dans la neige" });
const hotel = video("hotel", { memory_refs: ["max:J-3.16"], ambiance: true });
const fog = video("fog", { characters: ["all"] });
const reply = "Je suis sorti de l'abri avec le fusil, et il était là, devant moi.";
const told = (refs: string[][], cue = "sorti de l'abri avec le fusil"): ToldMoment =>
  ({ status: "told", moments: refs.map((entry) => ({ refs: entry, text: "", illustrated: true })), confidence: 0.9, replyCue: cue, latencyMs: 900 });

describe("moments offered to the model", () => {
  it("lists every moment of the character that has a video, once per set of videos, and the souvenirs sent without any", () => {
    const moments = storyMoments([rifleExtract, collapse, fog, video("emma", { characters: ["emma"], memory_refs: ["emma:J-1.14"] })], "Max",
      [{ ref: "max:J-1.13", text: "Le fusil dans l'abri." }, { ref: "max:J-2.01", text: "Le petit déjeuner." }, { ref: "emma:J-1.14", text: "Emma." }]);
    expect(moments.map((moment) => moment.refs)).toEqual([["max:J-1.13"], ["max:J-1.14", "max:J-1.15"], ["max:J-2.01"]]);
    expect(moments.map((moment) => moment.illustrated)).toEqual([true, true, false]);
    expect(moments[0].text).toContain("souvenir : Le fusil dans l'abri.");
    expect(moments[1].text).toContain("s'effondre");
  });

  it("never shows a reference to the model", () => {
    const content = buildToldMomentMessages({ replyText: reply, userMessage: "Et après ?", characterName: "Max", moments: storyMoments([rifleExtract, collapse], "max") })
      .map((message) => message.content).join("\n");
    expect(content).not.toContain("J-1");
    expect(content).toContain("[m2]");
  });
});

describe("reading the answer", () => {
  const moments = storyMoments([rifleExtract, collapse, hotel], "max");
  const answer = (value: unknown) => parseToldMoment(JSON.stringify(value), moments, reply);

  it("keeps two moments at most, in the order given", () => {
    const parsed = answer({ moments: ["m2", "[m1]", "m3"], confidence: 0.9, replyCue: "sorti de l'abri avec le fusil" });
    expect(parsed.status === "told" && parsed.moments.map((moment) => moment.refs[0])).toEqual(["max:J-1.14", "max:J-1.13"]);
  });

  it("refuses doubt, an unknown moment, a quote that is not in the reply and an unreadable answer", () => {
    expect(answer({ moments: [], confidence: 1 }).status).toBe("none");
    expect(answer({ moments: ["m1"], confidence: 0.4, replyCue: "sorti de l'abri" }).status).toBe("low_confidence");
    expect(answer({ moments: ["m9"], confidence: 0.9, replyCue: "sorti de l'abri" }).status).toBe("invalid");
    expect(answer({ moments: ["m1"], confidence: 0.9, replyCue: "la voiture bleue" }).status).toBe("weak_link");
    expect(parseToldMoment("rien", moments, reply).status).toBe("invalid");
  });

  it("accepts a quote shortened in the middle and keeps only a passage said in one go", () => {
    const long = "Il y a deux jours, à l’hôtel, un homme parlait de la nature. Anne a saisi une poêle. L'autre a levé son arme ; je ne l'ai pas poussé tout de suite.";
    expect(quotedPassage("Il y a deux jours, à l'hôtel, Anne a saisi une poêle", long)).toBe("Il y a deux jours, à l'hôtel");
    expect(quotedPassage("À l'hôtel, un homme parlait de la nature", long)).toBe("À l'hôtel, un homme parlait de la nature");
    expect(quotedPassage("à l'hôtel… Anne a saisi une poêle", long)).toBe("Anne a saisi une poêle");
    expect(quotedPassage("Léo a su quoi faire et il a posé la main", "Léo, lui, a su quoi faire, et il a posé la main sur le fusil.")).toBe("a su quoi faire et il a posé la main");
    const parsed = parseToldMoment(JSON.stringify({ moments: ["m1"], confidence: 1, replyCue: "Je suis sorti avec le fusil, et il était là" }), moments, reply);
    expect(parsed).toMatchObject({ status: "told", replyCue: "avec le fusil, et il était là" });
  });

  it("still refuses an invented, changed, reordered or twice shortened quote, and reports it", () => {
    const long = "Il y a deux jours, à l'hôtel, un homme parlait de la nature. Anne a saisi une poêle. L'autre a levé son arme ; je ne l'ai pas poussé tout de suite.";
    expect(quotedPassage("Ava venait de sortir de la forêt", "Elle venait de sortir de la forêt, et personne ne savait.")).toBeNull();
    for (const cue of ["Il y a deux jours, à l'hôtel, Anne a pris un couteau", "Anne a saisi une poêle à l'hôtel, un homme parlait", "je l'ai poussé tout de suite",
      "Il y a deux jours, un homme parlait, l'autre a levé son arme", "Anne a saisi son arme", "poêle"]) expect(quotedPassage(cue, long), cue).toBeNull();
    expect(answer({ moments: ["m1"], confidence: 0.9, replyCue: "la voiture bleue" })).toEqual({ status: "weak_link", detail: "cue_not_in_reply", rejectedCue: "la voiture bleue" });
  });

  it("is one bounded call: a slow or failing model means no moment, and nothing is asked without any video", async () => {
    vi.useFakeTimers();
    const input = { replyText: reply, userMessage: "", characterName: "Max", moments, timeoutMs: 1_000 };
    const slow = identifyToldMoment(input, () => new Promise(() => undefined), () => 0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await slow).status).toBe("timeout");
    vi.useRealTimers();
    expect((await identifyToldMoment(input, async () => { throw new Error("429"); })).status).toBe("error");
    const llm = vi.fn();
    expect((await identifyToldMoment({ ...input, moments: storyMoments([fog], "max") }, llm)).status).toBe("no_candidates");
    expect(llm).not.toHaveBeenCalled();
  });
});

describe("the video of the moment told", () => {
  it("takes the extract of the moment, by priority, then says when there is none", () => {
    const selection = toldExtractSelection(told([["max:J-1.13"]]), [rifleExtractSpoken, rifleExtract]);
    expect(selection).toMatchObject({ status: "selected", videoId: "rifle-extract", memoryRef: "max:J-1.13", presentation: "overlay" });
    expect(toldExtractSelection(told([["max:J-1.13"]]), [rifleExtractSpoken])).toMatchObject({ presentation: "interrupt" });
    expect(toldExtractSelection(told([["max:J-1.14"]]), [rifleExtract])).toMatchObject({ status: "no_extract_for_memory", memoryRef: "max:J-1.14" });
    expect(toldExtractSelection({ status: "timeout", latencyMs: 5 }, [rifleExtract]).status).toBe("timeout");
  });

  it("takes the cinematic of the moment, never another one sharing a word, never an extract", () => {
    expect(toldCinematic(told([["max:J-1.13"], ["max:J-1.14", "max:J-1.15"]]), [hotel, collapse, rifleExtract])).toEqual({ video: collapse, ref: "max:J-1.14" });
    expect(toldCinematic(told([["max:J-1.13"]]), [hotel, collapse, rifleExtract])).toBeNull();
    expect(toldCinematic({ status: "none", latencyMs: 5 }, [collapse])).toBeNull();
  });

  it("reads the day of the story from the moment told", () => {
    expect(toldMomentDay(told([["max:permanent.06"], ["max:J-3.16"]]))).toBe("J-3");
    expect(toldMomentDay({ status: "none", latencyMs: 5 })).toBeNull();
  });
});

describe("no general image over a story", () => {
  it("lets a general image come only when nothing is told", () => {
    expect(generalImageAllowed({ status: "none", latencyMs: 5 })).toBe(true);
    expect(generalImageAllowed({ status: "no_candidates", latencyMs: 0 })).toBe(true);
    expect(generalImageAllowed(told([["max:J-1.13"]]))).toBe(false);
    for (const status of ["low_confidence", "weak_link", "invalid", "timeout", "error"] as const) expect(generalImageAllowed({ status, latencyMs: 5 }), status).toBe(false);
  });
});

describe("a present state is not a scene", () => {
  const today = "max:aujourd'hui.01";

  it("lets a general image come over references « aujourd'hui » or « permanent » only, S- and M- staying moments", () => {
    expect(generalImageReason(told([[today]]))).toBe("standing_only");
    expect(generalImageReason(told([["max:permanent.06"], [today]]))).toBe("standing_only");
    for (const ref of ["max:J-1.13", "max:S-2.01", "max:M-3.02"]) expect(generalImageReason(told([[ref]])), ref).toBeNull();
    expect(generalImageReason(told([["max:permanent.06", "max:J-3.16"]]))).toBeNull();
    expect(generalImageReason(told([["max:permanent.06"], ["max:J-3.16"]]))).toBeNull();
    expect(generalImageReason(told([]))).toBeNull();
  });

  it("fallback: off by default, then only after three exchanges without a cinematic, and only for a moment told", () => {
    const moment = told([["max:J-1.13"]]);
    const fallback = (turnIndex: number, lastCinematicTurn: number | null, enabled = true) => ({ enabled, turnIndex, lastCinematicTurn });
    expect(generalImageReason(moment, fallback(20, 2, false))).toBeNull();
    expect(generalImageReason(moment, fallback(5, 2))).toBeNull();
    expect(generalImageReason(moment, fallback(6, 2))).toBe("fallback");
    expect(generalImageReason(moment, fallback(3, null))).toBeNull();
    expect(generalImageReason(moment, fallback(4, null))).toBe("fallback");
    for (const status of ["low_confidence", "weak_link", "invalid", "timeout", "error"] as const) {
      expect(generalImageReason({ status, latencyMs: 5 }, fallback(20, null)), status).toBeNull();
    }
  });

  it("says in the decision journal why a general image was allowed over a moment", () => {
    const fields = toldMomentJournal(told([["max:J-1.13"]]));
    expect(toldMomentLine({ ...fields, generalOverMoment: "fallback" })).toContain("repli après 3 échanges sans cinématique");
    expect(toldMomentLine({ ...fields, generalOverMoment: "standing_only" })).toContain("état présent");
  });
});

describe("ambiance keeps its rules", () => {
  it("offers the videos of no precise moment, and the ticked ones only on a present emotion", () => {
    expect(toldAmbianceCandidates([collapse, hotel, fog, rifleExtract], "max", false).map((entry) => entry.id)).toEqual(["fog"]);
    expect(toldAmbianceCandidates([collapse, hotel, fog, rifleExtract], "max", true).map((entry) => entry.id)).toEqual(["hotel", "fog"]);
  });

  it("refuses the video of a moment chosen by a concrete link", () => {
    expect(toldAmbianceLevel(hotel, "max", undefined)).toEqual({ ok: false, reason: "moment_not_told" });
    expect(toldAmbianceLevel(hotel, "max", "ambiance")).toEqual({ ok: true, level: "ambiance" });
    expect(toldAmbianceLevel(fog, "max", "ambiance")).toEqual({ ok: false, reason: "ambiance_not_allowed" });
    expect(toldAmbianceLevel(fog, "max", undefined)).toEqual({ ok: true, level: "illustration" });
  });
});

describe("switch and journal", () => {
  const turn = { userText: "Raconte", replyText: "Le fusil était posé là.", path: "unseen" as const };

  it("only acts where the video is laid over the reply, and replaces the souvenir link while on", () => {
    expect(toldMomentActive({ TOLD_MOMENT: true, PRESENTATION: "interrupt" })).toBe(false);
    expect(toldMomentActive({ PRESENTATION: "overlay" })).toBe(false);
    expect(planCinematicTurn({ ...turn, switches: { MEMORY_LINK: true, PRESENTATION: "overlay" } })).toEqual({ ambiance: false, memoryLink: true });
    expect(planCinematicTurn({ ...turn, switches: { MEMORY_LINK: true, TOLD_MOMENT: true, PRESENTATION: "overlay" } })).toMatchObject({ memoryLink: false, toldMoment: true });
  });

  it("writes references only, and one readable line", () => {
    const fields = toldMomentJournal(told([["max:J-1.13"]]), "max:J-1.13");
    expect(JSON.stringify(fields)).not.toContain("fusil");
    expect(toldMomentLine({ ...fields, waitedForScreenMs: 3_200 })).toBe("Moment raconté : max:J-1.13 · 0,9 s · a attendu la fin de la cinématique 3,2 s");
    expect(toldMomentLine(toldMomentJournal({ status: "none", latencyMs: 1_000 }))).toBe("Moment raconté : aucun moment raconté · 1,0 s");
    expect(toldMomentLine({})).toBeNull();
    const refused = toldMomentJournal({ status: "weak_link", detail: "cue_not_in_reply", rejectedCue: "la voiture bleue", latencyMs: 1_000 });
    expect(toldMomentLine(refused)).toBe("Moment raconté : citation introuvable dans la réplique (« la voiture bleue ») · 1,0 s");
  });
});
