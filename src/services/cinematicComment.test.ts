import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

import {
  attachLiveComments,
  buildCommentRow,
  commentContext,
  conversationMicHold,
  defaultCommentChoice,
  liveCommentLine,
  replyBusy,
  saveComment,
  type CommentContext,
} from "./cinematicComment";

const log = [
  { role: "assistant", content: "Bonjour." },
  { role: "user", content: "Tu te souviens du lac ?" },
  { role: "assistant", content: "Oui, on y allait l'été." },
];

const context: CommentContext = {
  sessionId: "s1", turnIndex: 1, turnId: "s1:1", videoId: "v1", videoPositionMs: 3200,
  replyExcerpt: "Oui, on y allait l'été.", userExcerpt: "Tu te souviens du lac ?",
};

describe("conversationMicHold", () => {
  it("a comment cuts the microphone without abandoning the reply being spoken", () => {
    expect(conversationMicHold({ videoPlaying: false, inConversation: true, commentOpen: true })).toEqual({ blocked: true, abandonTurn: false });
  });
  it("a video or another screen still abandons the turn", () => {
    expect(conversationMicHold({ videoPlaying: true, inConversation: true, commentOpen: true })).toEqual({ blocked: true, abandonTurn: true });
    expect(conversationMicHold({ videoPlaying: false, inConversation: false, commentOpen: false })).toEqual({ blocked: true, abandonTurn: true });
  });
  it("nothing open: the microphone is free", () => {
    expect(conversationMicHold({ videoPlaying: false, inConversation: true, commentOpen: false })).toEqual({ blocked: false, abandonTurn: false });
  });
});

describe("comment on a film extract (told moment lot 4)", () => {
  it("attaches it to the extract on screen and reads it back as such", () => {
    const onExtract = commentContext({ sessionId: "s1", log, turnCinematic: null,
      onScreen: { videoId: "x1", extract: true, turnIndex: 1, turnId: "s1:1", positionMs: 900 } });
    expect(onExtract).toMatchObject({ videoId: "x1", extract: true });
    const row = buildCommentRow({ context: onExtract, choice: "this_cinematic", text: "Pas le bon moment" });
    expect(row).toMatchObject({ video_id: "x1", kind: "comment", structured: { nature: "extract" } });
    expect(buildCommentRow({ context, choice: "this_cinematic", text: "Bien" }).structured).not.toHaveProperty("nature");
  });
});

describe("replyBusy", () => {
  it("waits while a sentence is finalized or the character thinks or speaks", () => {
    expect(replyBusy("user_finalizing")).toBe(true);
    expect(replyBusy("max_thinking")).toBe(true);
    expect(replyBusy("max_speaking")).toBe(true);
  });
  it("opens once the reply has ended, even if the player was speaking when the microphone was cut", () => {
    expect(replyBusy("idle")).toBe(false);
    expect(replyBusy("user_speaking")).toBe(false);
  });
});

describe("commentContext", () => {
  it("a turn without video: the last player sentence numbers the turn, no video", () => {
    const result = commentContext({ sessionId: "s1", log, onScreen: null, turnCinematic: null });
    expect(result).toMatchObject({ turnIndex: 1, turnId: "s1:1", videoId: null, videoPositionMs: null });
    expect(result.userExcerpt).toBe("Tu te souviens du lac ?");
    expect(result.replyExcerpt).toBe("Oui, on y allait l'été.");
    expect(defaultCommentChoice(result)).toBe("missed_here");
  });
  it("a cinematic on screen wins, with its position", () => {
    const result = commentContext({ sessionId: "s1", log,
      onScreen: { videoId: "v9", positionMs: 4210.6, turnIndex: 1, turnId: "s1:1" }, turnCinematic: null });
    expect(result).toMatchObject({ videoId: "v9", videoPositionMs: 4211 });
    expect(defaultCommentChoice(result)).toBe("this_cinematic");
  });
  it("the cinematic shown earlier in the same turn is kept, not one from another turn", () => {
    expect(commentContext({ sessionId: "s1", log, onScreen: null, turnCinematic: { turnIndex: 1, videoId: "v2", positionMs: null } }).videoId).toBe("v2");
    expect(commentContext({ sessionId: "s1", log, onScreen: null, turnCinematic: { turnIndex: 0, videoId: "v2", positionMs: null } }).videoId).toBeNull();
  });
});

describe("buildCommentRow", () => {
  it("« Cette cinématique »: a comment on the video", () => {
    expect(buildCommentRow({ context, choice: "this_cinematic", text: "  trop longue,\n mais juste " })).toMatchObject({
      session_id: "s1", turn_index: 1, turn_id: "s1:1", video_id: "v1", source: "live", kind: "comment", score: null,
      video_position_ms: 3200, comment_text: "trop longue, mais juste", structured: { kind: "this_cinematic" },
    });
  });
  it("« Il en manquait une ici »: kind missed, never a video", () => {
    expect(buildCommentRow({ context, choice: "missed_here", text: "Le lac au coucher du soleil" })).toMatchObject({
      kind: "missed", video_id: null, video_position_ms: null, structured: { kind: "missed_here" },
    });
  });
  it("« Hors sujet ici »: a comment with its structured kind", () => {
    expect(buildCommentRow({ context, choice: "off_topic", text: "rien à voir" })).toMatchObject({
      kind: "comment", video_id: "v1", structured: { kind: "off_topic" },
    });
  });
  it("« Cette cinématique » on a turn without video is marked as such", () => {
    expect(buildCommentRow({ context: { ...context, videoId: null }, choice: "this_cinematic", text: "x" })?.structured)
      .toEqual({ kind: "this_cinematic", no_video: true });
  });
  it("nothing said, nothing saved", () => {
    expect(buildCommentRow({ context, choice: "this_cinematic", text: "  " })).toBeNull();
  });
  it("a hang-up keeps what was already dictated", async () => {
    const row = buildCommentRow({ context, choice: "missed_here", text: "il fallait le lac", interruptedBy: "hangup" });
    expect(row?.structured).toEqual({ kind: "missed_here", interrupted_by: "hangup" });
    const writer = vi.fn().mockResolvedValue(undefined);
    await expect(saveComment(row, writer)).resolves.toBe(true);
    expect(writer).toHaveBeenCalledWith(row);
    await expect(saveComment(null, writer)).resolves.toBe(false);
  });
  it("a failed write never throws into the call", async () => {
    await expect(saveComment(buildCommentRow({ context, choice: "off_topic", text: "x" }), vi.fn().mockRejectedValue(new Error("down")))).resolves.toBe(false);
  });
  it("the row is the only output: no conversation, character or Game Master field", () => {
    const row = buildCommentRow({ context, choice: "this_cinematic", text: "x" })!;
    expect(Object.keys(row).sort()).toEqual([
      "comment_text", "kind", "reply_excerpt", "score", "session_id", "source", "structured", "turn_id", "turn_index", "user_excerpt", "video_id", "video_position_ms",
    ]);
  });
});

describe("admin read-back", () => {
  const base = { source: "live", structured: null, created_at: "2026-12-10T20:00:00Z" };
  it("labels each kind", () => {
    expect(liveCommentLine({ ...base, id: "1", session_id: "s1", turn_index: 2, video_id: null, kind: "missed", comment_text: "le lac" }))
      .toBe("Il en manquait une ici : « le lac »");
    expect(liveCommentLine({ ...base, id: "2", session_id: "s1", turn_index: 2, video_id: "v1", kind: "comment", comment_text: "trop long" }))
      .toBe("Commentaire sur la cinématique : « trop long »");
    expect(liveCommentLine({ ...base, id: "3", session_id: "s1", turn_index: 2, video_id: "v1", kind: "comment", comment_text: "x", structured: { kind: "off_topic" } }))
      .toBe("Hors sujet ici : « x »");
    expect(liveCommentLine({ ...base, id: "4", session_id: "s1", turn_index: 2, video_id: null, kind: "rating", comment_text: null })).toBeNull();
  });
  it("attaches to the turn that played the video, else to the turn index, else to the session", () => {
    const played = { sessionId: "s1", turnIndex: 3, outcome: "played", videoId: "v1" };
    const skipped = { sessionId: "s1", turnIndex: 5, outcome: "skipped", videoId: null };
    const { byTurn, unmatched } = attachLiveComments([played, skipped], [
      { ...base, id: "a", session_id: "s1", turn_index: 4, video_id: "v1", kind: "comment", comment_text: "beau" },
      { ...base, id: "b", session_id: "s1", turn_index: 5, video_id: null, kind: "missed", comment_text: "le lac" },
      { ...base, id: "c", session_id: "s1", turn_index: 9, video_id: null, kind: "missed", comment_text: "la gare" },
      { ...base, id: "d", session_id: "s1", turn_index: 5, video_id: null, kind: "missed", comment_text: "admin", source: "admin" },
    ]);
    expect(byTurn.get(played)).toEqual(["Commentaire sur la cinématique : « beau »"]);
    expect(byTurn.get(skipped)).toEqual(["Il en manquait une ici : « le lac »"]);
    expect(unmatched.get("s1")).toEqual(["Tour 9 · Il en manquait une ici : « la gare »"]);
  });
  it("attaches after-call comments separately and skips validated versions (lot 4)", () => {
    const played = { sessionId: "s1", turnIndex: 3, outcome: "played", videoId: "v1" };
    const skipped = { sessionId: "s1", turnIndex: 5, outcome: "skipped", videoId: null };
    const rows = [
      { ...base, id: "a", session_id: "s1", turn_index: 3, video_id: "v1", kind: "comment", comment_text: "beau", source: "admin" },
      { ...base, id: "b", session_id: "s1", turn_index: 5, video_id: null, kind: "missed", comment_text: null, source: "admin" },
      { ...base, id: "c", session_id: "s1", turn_index: 3, video_id: "v1", kind: "comment", comment_text: "beau", source: "admin", structured: { source_id: "a" } },
      { ...base, id: "d", session_id: "s1", turn_index: 5, video_id: null, kind: "missed", comment_text: "le lac" },
    ];
    const admin = attachLiveComments([played, skipped], rows, { source: "admin" });
    expect(admin.byTurn.get(played)).toEqual(["Après coup · Commentaire sur la cinématique : « beau »"]);
    expect(admin.byTurn.get(skipped)).toEqual(["Après coup · Il en fallait une ici"]);
    expect(attachLiveComments([played, skipped], rows).byTurn.get(skipped)).toEqual(["Il en manquait une ici : « le lac »"]);
  });
});
