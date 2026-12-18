import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CINEMATIC_IDLE,
  cinematicTransitionStep,
  type CinematicTransitionState,
} from "./cinematicTransition";
import {
  buildLiveRating,
  createLiveRatingRecorder,
  feedbackExcerpts,
  latestLiveRatings,
  liveRatingLine,
  liveRatingTarget,
  turnExcerpts,
  type CinematicFeedbackInsert,
  type CinematicFeedbackRow,
} from "./cinematicLiveRating";

type Video = { id: string; nature?: string | null };
const cinematic: Video = { id: "vid-1", nature: "transformed" };
const extract: Video = { id: "ext-1", nature: "extract" };
const meta = { turnIndex: 4, turnId: "turn-4" };

function run(events: Parameters<typeof cinematicTransitionStep<Video>>[1][]): CinematicTransitionState<Video> {
  return events.reduce<CinematicTransitionState<Video>>((state, event) => cinematicTransitionStep(state, event), CINEMATIC_IDLE);
}

const overlayShowing = (video: Video = cinematic) => run([
  { type: "decided", video, at: 0, conversationBusy: true, playerSpeaking: false, presentation: "overlay", replySpeaking: true, playsToEnd: true },
  { type: "media_started", at: 10 },
]);
const interruptPlaying = () => run([
  { type: "decided", video: cinematic, at: 0, conversationBusy: false, playerSpeaking: false },
  { type: "fade_out_done", at: 5 },
]);

const log = Object.freeze([
  Object.freeze({ role: "user", content: "Tu as eu peur ce soir-là ?" }),
  Object.freeze({ role: "max", content: "Il y avait déjà eu les coups de feu. On était figés." }),
]);

describe("liveRatingTarget", () => {
  it("never offers a rating when the test mode is off", () => {
    expect(overlayShowing().phase).toBe("overlay_showing");
    expect(liveRatingTarget({ testMode: false, sessionId: "s1", cinematic: overlayShowing(), meta })).toBeNull();
    expect(liveRatingTarget({ testMode: false, sessionId: "s1", cinematic: interruptPlaying(), meta })).toBeNull();
  });

  it("offers a rating while an overlay cinematic is on screen and while an interrupt cinematic plays", () => {
    expect(liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: overlayShowing(), meta })).toEqual({
      showingKey: "s1:4:vid-1", videoId: "vid-1", nature: "cinematic", presentation: "overlay", turnIndex: 4, turnId: "turn-4",
    });
    expect(interruptPlaying().phase).toBe("playing");
    expect(liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: interruptPlaying(), meta })?.presentation).toBe("interrupt");
  });

  it("offers a rating for a film extract too, marked as such in the row it writes", () => {
    const target = liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: overlayShowing(extract), meta })!;
    expect(target).toMatchObject({ videoId: "ext-1", nature: "extract", presentation: "overlay" });
    expect(buildLiveRating({ sessionId: "s1", target, score: 4, positionMs: 900, log }).structured).toEqual({ presentation: "overlay", nature: "extract" });
    const other = liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: overlayShowing(), meta })!;
    expect(buildLiveRating({ sessionId: "s1", target: other, score: 4, positionMs: 900, log }).structured).toEqual({ presentation: "overlay" });
    expect(liveRatingTarget({ testMode: false, sessionId: "s1", cinematic: overlayShowing(extract), meta })).toBeNull();
  });

  it("offers nothing before the video shows, while it fades out, or without a session", () => {
    const waiting = run([{ type: "decided", video: cinematic, at: 0, conversationBusy: true, playerSpeaking: false, presentation: "overlay", replySpeaking: true, playsToEnd: true }]);
    expect(waiting.phase).toBe("overlay_waiting");
    expect(liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: waiting, meta })).toBeNull();
    const closing = cinematicTransitionStep(overlayShowing(), { type: "video_ended", outcome: "completed" });
    expect(closing.phase).toBe("overlay_closing");
    expect(liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: closing, meta })).toBeNull();
    expect(liveRatingTarget({ testMode: true, sessionId: null, cinematic: overlayShowing(), meta })).toBeNull();
    expect(liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: CINEMATIC_IDLE, meta })).toBeNull();
  });

  it("leaves the cinematic state machine untouched: reading the target changes nothing", () => {
    const state = overlayShowing();
    const before = JSON.stringify(state);
    liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: state, meta });
    expect(JSON.stringify(state)).toBe(before);
    // A reply ending still keeps the cinematic on screen (lot 1), so the rating stays open.
    const afterReply = cinematicTransitionStep(state, { type: "reply_ended" });
    expect(liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: afterReply, meta })).not.toBeNull();
  });
});

describe("live rating recorder", () => {
  it("writes each tap, keeps the last score per showing, and ignores a tap once the video has ended", async () => {
    const written: CinematicFeedbackInsert[] = [];
    const recorder = createLiveRatingRecorder(async (row) => { written.push(row); });
    const target = liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: overlayShowing(), meta })!;
    recorder.rate({ sessionId: "s1", target, current: target, score: 2, positionMs: 1200.4, log });
    recorder.rate({ sessionId: "s1", target, current: target, score: 5, positionMs: 3400, log });
    expect(recorder.scoreFor(target.showingKey)).toBe(5);
    expect(recorder.rate({ sessionId: "s1", target, current: null, score: 0, positionMs: 9000, log })).toBeNull();
    expect(recorder.scoreFor(target.showingKey)).toBe(5);
    await Promise.resolve();
    expect(written.map((row) => row.score)).toEqual([2, 5]);
    expect(written[0]).toMatchObject({ session_id: "s1", video_id: "vid-1", turn_index: 4, turn_id: "turn-4",
      source: "live", kind: "rating", video_position_ms: 1200, comment_text: null });
  });

  it("refuses a score outside 0 to 5", () => {
    const writer = vi.fn(async () => {});
    const recorder = createLiveRatingRecorder(writer);
    const target = liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: overlayShowing(), meta })!;
    expect(recorder.rate({ sessionId: "s1", target, current: target, score: 6 as never, positionMs: 0, log })).toBeNull();
    expect(writer).not.toHaveBeenCalled();
  });

  it("copies the context without touching the conversation log", () => {
    const target = liveRatingTarget({ testMode: true, sessionId: "s1", cinematic: overlayShowing(), meta })!;
    const row = buildLiveRating({ sessionId: "s1", target, score: 4, positionMs: null, log });
    expect(log).toHaveLength(2);
    expect(row.reply_excerpt).toBe("Il y avait déjà eu les coups de feu. On était figés.");
    expect(row.user_excerpt).toBe("Tu as eu peur ce soir-là ?");
    expect(feedbackExcerpts([])).toEqual({ reply: null, user: null });
  });

  it("is never read by the character input, the Game Master or the conversation log builders", () => {
    const sources = [
      "src/services/characterPromptService.ts",
      "src/services/characterPromptLayers.ts",
      "src/services/gameMasterPromptBuilder.ts",
      "src/hooks/useExperienceState.ts",
    ].map((path) => readFileSync(resolve(process.cwd(), path), "utf8"));
    for (const source of sources) expect(source).not.toMatch(/cinematicLiveRating|cinematic_feedback/);
    const page = readFileSync(resolve(process.cwd(), "src/pages/IndexPRD4.tsx"), "utf8");
    // In the page, the rating only goes to the recorder, never to the turn pipeline.
    expect(page.match(/liveRatingRef\.current\.rate\(/g)).toHaveLength(1);
    expect(page).not.toMatch(/addMessage\([^)]*rating/i);
  });
});

describe("late rating (told moment lot 4)", () => {
  const at = (video: Video, turnIndex: number, sessionId = "s1") =>
    liveRatingTarget({ testMode: true, sessionId, cinematic: overlayShowing(video), meta: { turnIndex, turnId: `turn-${turnIndex}` } })!;

  it("keeps the videos without a score, the last shown first, for this call only", () => {
    const recorder = createLiveRatingRecorder(async () => {});
    const [first, second, third] = [at(cinematic, 2), at(extract, 4), at({ id: "vid-3" }, 6)];
    recorder.noteShowing(first, "Première");
    recorder.noteShowing(second, "Extrait");
    recorder.noteShowing(second, "Extrait");
    recorder.noteShowing(third, "Troisième");
    recorder.noteShowing(at(cinematic, 1, "s2"), "Autre appel");
    recorder.rate({ sessionId: "s1", target: third, current: third, score: 3, positionMs: 0, log });
    expect(recorder.pending("s1").map((entry) => entry.title)).toEqual(["Extrait", "Première"]);
    recorder.dismiss(second.showingKey);
    expect(recorder.pending("s1").map((entry) => entry.title)).toEqual(["Première"]);
    expect(recorder.pending(null)).toEqual([]);
  });

  it("writes the score with the sentences of the video's turn, marked as late", () => {
    const written: CinematicFeedbackInsert[] = [];
    const recorder = createLiveRatingRecorder(async (row) => { written.push(row); });
    const target = at(extract, 1);
    const longer = [{ role: "max", content: "Bonsoir." }, ...log, { role: "user", content: "Et après ?" }, { role: "max", content: "Plus rien." }];
    expect(recorder.rateLate({ sessionId: "s1", target, score: 4, log: longer })).toBeNull();
    recorder.noteShowing(target, "Extrait");
    recorder.rateLate({ sessionId: "s1", target, score: 4, log: longer });
    expect(written).toEqual([expect.objectContaining({ video_id: "ext-1", turn_index: 1, score: 4, source: "live", kind: "rating", video_position_ms: null,
      user_excerpt: "Tu as eu peur ce soir-là ?", reply_excerpt: "Il y avait déjà eu les coups de feu. On était figés.",
      structured: { presentation: "overlay", nature: "extract", late: true } })]);
    expect(recorder.pending("s1")).toEqual([]);
    expect(turnExcerpts(longer, 2)).toEqual({ user: "Et après ?", reply: "Plus rien." });
    expect(turnExcerpts(longer, null).user).toBe("Et après ?");
  });
});

describe("latestLiveRatings", () => {
  const row = (over: Partial<CinematicFeedbackRow>): CinematicFeedbackRow => ({
    id: "r", session_id: "s1", turn_index: 4, video_id: "vid-1", source: "live", kind: "rating", score: 3,
    video_position_ms: 1000, created_at: "2026-12-10T19:51:30Z", ...over,
  });

  it("keeps one rating per cinematic, the last tap winning", () => {
    const ratings = latestLiveRatings([
      row({ id: "b", score: 5, created_at: "2026-12-10T19:51:33Z", video_position_ms: 4200 }),
      row({ id: "a", score: 1, created_at: "2026-12-10T19:51:31Z" }),
      row({ id: "c", video_id: "vid-2", score: 0 }),
      row({ id: "d", kind: "comment", score: null }),
      row({ id: "e", source: "admin", score: 2, created_at: "2026-12-10T20:00:00Z" }),
    ]);
    expect(ratings.size).toBe(2);
    expect(ratings.get("s1:vid-1")).toMatchObject({ score: 5, positionMs: 4200, taps: 2 });
    expect(ratings.get("s1:vid-2")?.score).toBe(0);
    expect(liveRatingLine(ratings.get("s1:vid-1"))).toBe("Note en direct : 5/5 · renforce vraiment le moment · à 4,2 s · 2 touchers, le dernier compte");
    expect(liveRatingLine(ratings.get("s1:vid-2"))).toBe("Note en direct : 0/5 · contresens · à 1,0 s");
    expect(liveRatingLine(undefined)).toBeNull();
  });
});
