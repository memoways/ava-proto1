import { afterEach, describe, expect, it, vi } from "vitest";

const rows: Array<{ entity_id: string; field: string; value: string }> = [];
const select = vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(async () => ({ data: rows, error: null })) })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(() => ({ select })) } }));

import { checkOverlayLink, cueWords, isVagueLinkWord, VAGUE_LINK_WORDS } from "@/services/overlayVideoSelector";
import type { VideoTriggerRow } from "@/services/videoTriggerService";
import { DEFAULT_LOCALE, LOCALES } from "./locales";
import { resetSessionLocaleForTests, setSessionLocale } from "./runtime";
import { buildVideoTextDraftMessages } from "./translationDrafts";
import {
  loadVideoTexts, localizeVideoTexts, resetVideoTextsForTests, VIDEO_TEXT_SCOPE, videoTextEntity, videoTextField,
  videoTextRow, videoTextSources,
} from "./videoTexts";

const english = LOCALES[1];

function video(overrides: Partial<VideoTriggerRow> = {}): VideoTriggerRow {
  return {
    id: "row-1", notion_id: "notion-1", title: "La lanterne", type: "mid_conversation", themes: ["nuit"], video_url: "https://v/1.m3u8",
    context: "Max pose la lanterne près du pneu crevé.", description: "Une lanterne posée au sol, à côté d'un pneu.", priority: 2,
    transition_style: null, post_video_context: "Contexte pour Max", updated_at: null, ai_description: null,
    transcription: "Tiens, prends la lanterne.", dialogue: "silent", nature: "extract",
    ...overrides,
  };
}

function seed(target: VideoTriggerRow, translations: Partial<Record<"title" | "context" | "description" | "ai_description" | "transcription", string>>) {
  for (const [field, value] of Object.entries(translations)) {
    const french = String(target[field as keyof VideoTriggerRow] ?? "");
    rows.push({ entity_id: videoTextEntity(target), field: videoTextField(field as never, french), value });
  }
}

afterEach(() => {
  rows.splice(0);
  select.mockClear();
  resetVideoTextsForTests();
  resetSessionLocaleForTests();
  vi.restoreAllMocks();
});

describe("video texts in the session language (lot M6)", () => {
  it("reads nothing and returns the same videos in French", async () => {
    const videos = [video()];
    await loadVideoTexts(DEFAULT_LOCALE);
    expect(select).not.toHaveBeenCalled();
    expect(localizeVideoTexts(videos, DEFAULT_LOCALE)).toBe(videos);
  });

  it("replaces each translated text, keeps French elsewhere and every other field", async () => {
    const source = video();
    seed(source, { title: "The lantern", context: "Max puts the lantern next to the flat tyre." });
    setSessionLocale(english);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await loadVideoTexts();
    const [localized] = localizeVideoTexts([source]);
    expect(localized.title).toBe("The lantern");
    expect(localized.context).toBe("Max puts the lantern next to the flat tyre.");
    expect(localized.description).toBe(source.description);
    expect({ ...localized, title: source.title, context: source.context }).toEqual(source);
    expect(source.title).toBe("La lanterne");
  });

  it("ignores a translation whose French was rewritten since, and a silent extract's transcription", async () => {
    const before = video();
    seed(before, { description: "A lantern on the ground.", transcription: "Here, take the lantern." });
    setSessionLocale(english);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await loadVideoTexts();
    const rewritten = { ...before, description: "Une lanterne et une corde." };
    const [localized] = localizeVideoTexts([rewritten]);
    expect(localized.description).toBe("Une lanterne et une corde.");
    expect(localized.transcription).toBe(before.transcription);
    expect(videoTextSources(before).map((entry) => entry.field)).toEqual(["title", "context", "description"]);
    // Reported once: an alert in a sandbox, an error in production.
    const reports = [...warn.mock.calls, ...error.mock.calls].flat() as string[];
    expect(reports).toHaveLength(3); // title and Contexte never translated, description rewritten
    expect(reports.every((message) => message.includes("sans traduction en en"))).toBe(true);
    localizeVideoTexts([rewritten]);
    expect([...warn.mock.calls, ...error.mock.calls]).toHaveLength(3);
    const [spoken] = localizeVideoTexts([{ ...before, dialogue: "spoken" }]);
    expect(spoken.transcription).toBe("Here, take the lantern.");
  });

  it("keys a translation by the Notion id, else the row id, and saves it as a draft", () => {
    expect(videoTextEntity(video())).toBe("notion-1");
    expect(videoTextEntity(video({ notion_id: null }))).toBe("row-1");
    const row = videoTextRow({ video: video(), field: "context", french: " Max pose la lanterne. ", locale: english, value: " Max sets the lantern down. ", origin: "llm" });
    expect(row).toMatchObject({ scope: VIDEO_TEXT_SCOPE, entity_id: "notion-1", field: videoTextField("context", "Max pose la lanterne."),
      value: "Max sets the lantern down.", source_text: "Max pose la lanterne.", status: "draft", origin: "llm", stale: false });
    expect(row.field.startsWith("context.")).toBe(true);
  });

  it("asks drafts that keep every concrete element, in the target language", () => {
    const [system, user] = buildVideoTextDraftMessages(["Max pose la lanterne."], "", english);
    expect(system.content).toContain("English");
    expect(system.content).toContain("concrete element");
    expect(JSON.parse(user.content)).toEqual({ 1: "Max pose la lanterne." });
  });
});

describe("concrete link in an English session (lot M6)", () => {
  // « lantern » / « lanterne » share their first five letters (lot M5); « tyre » / « pneu » share nothing.
  const heard = "I remember the flat tyre. I left it by the road that night.";
  const cue = { replyCue: "the flat tyre", videoCue: "tyre", confidence: 0.9 };

  it("finds no shared word in the French texts, and finds it in their translation", async () => {
    const source = video();
    setSessionLocale(english);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(checkOverlayLink({ ...cue, videoCue: "pneu" }, heard, source, [], { requireSharedWord: true })).toEqual({ ok: false, detail: "no_shared_word" });
    seed(source, { context: "Max puts the lantern next to the flat tyre.", description: "A lantern on the ground, next to a tyre." });
    await loadVideoTexts();
    const [localized] = localizeVideoTexts([source]);
    expect(checkOverlayLink(cue, heard, localized, [], { requireSharedWord: true })).toEqual({ ok: true });
  });

  it("never links on English function words or vague words", () => {
    setSessionLocale(english);
    expect(cueWords("The house was there and they would have come", []).content).toEqual(["house", "come"]);
    expect(isVagueLinkWord("time")).toBe(true);
    expect(isVagueLinkWord("temps")).toBe(true);
    const target = video({ title: "There", context: "They would have been there.", description: "Something about the time." });
    expect(checkOverlayLink({ replyCue: "they were there", videoCue: "there", confidence: 0.9 }, "They were there at the time.", target, [],
      { requireSharedWord: true })).toMatchObject({ ok: false });
  });

  it("keeps the French link words exactly as before", () => {
    expect(cueWords("Le pneu était là, à côté de la lanterne", []).content).toEqual(["pneu", "cote", "lanterne"]);
    expect(isVagueLinkWord("time")).toBe(false);
    expect([...VAGUE_LINK_WORDS].sort()).toEqual(("temps chose choses moment moments fois jour jours vie vies gens monde "
      + "moi toi eux deux trois comment pourquoi celui celle ceux quelqu quelque autre autres chaque plutot passe passes arrive trouve").split(" ").sort());
  });
});
