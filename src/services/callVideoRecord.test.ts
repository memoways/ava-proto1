import { describe, expect, it, vi } from "vitest";
import { CALL_VIDEO_EVENT, parseCallVideoEvent, startCallVideoRecord } from "./callVideoRecord";

describe("one record per call", () => {
  it("keeps the first outcome and gives each call its own event", () => {
    const append = vi.fn(async () => {});
    const emma = startCallVideoRecord({ sessionId: "s1", character: "emma", provider: "tavus" }, append);
    emma.settle("shown", { firstFrameMs: 5200 });
    emma.settle("failed", { reason: "late" });
    startCallVideoRecord({ sessionId: "s1", character: "max", provider: "tavus" }, append)
      .settle("failed", { reason: "Rate limit exceeded" });

    expect(append).toHaveBeenCalledTimes(2);
    const events = (append.mock.calls as unknown as Array<[{ eventKey: string; eventType: string; character: string; payload: unknown }]>).map(([event]) => event);
    expect(events[0]).toMatchObject({ eventType: CALL_VIDEO_EVENT, payload: { status: "shown", firstFrameMs: 5200 } });
    expect(events[0].eventKey).not.toBe(events[1].eventKey);
    expect(events.map((event) => parseCallVideoEvent({ character_key: event.character, payload: event.payload }))).toEqual([
      { character: "emma", status: "shown", provider: "tavus", firstFrameMs: 5200, reason: null },
      { character: "max", status: "failed", provider: "tavus", firstFrameMs: null, reason: "Rate limit exceeded" },
    ]);
  });

  it("ignores an unreadable row", () => {
    expect(parseCallVideoEvent({ payload: null })).toBeNull();
    expect(parseCallVideoEvent({ payload: { status: "other" } })).toBeNull();
  });
});
