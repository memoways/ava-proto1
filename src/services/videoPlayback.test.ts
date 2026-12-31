import { describe, expect, it } from "vitest";
import { START_BUFFER_MAX_WAIT_MS, START_BUFFER_S, bufferedAheadSeconds, startBufferWaitOver, startVariantIndex } from "./videoPlayback";
import { CINEMATIC_OVERLAY_START_DEADLINE_MS, overlayStartBufferDeadline } from "./cinematicTransition";

describe("bufferedAheadSeconds", () => {
  const media = (ranges: [number, number][], currentTime: number) => ({
    currentTime,
    buffered: { length: ranges.length, start: (i: number) => ranges[i][0], end: (i: number) => ranges[i][1] } as TimeRanges,
  });

  it("measures the buffer after the playhead", () => {
    expect(bufferedAheadSeconds(media([[0, 6]], 0))).toBe(6);
    expect(bufferedAheadSeconds(media([[0, 2], [10, 14]], 11))).toBe(3);
  });

  it("is zero before the first fragment or outside every range", () => {
    expect(bufferedAheadSeconds(media([], 0))).toBe(0);
    expect(bufferedAheadSeconds(media([[0, 2]], 5))).toBe(0);
  });

  it("asks for more than a single short fragment before a cinematic starts", () => {
    expect(START_BUFFER_S).toBeGreaterThanOrEqual(3);
    expect(START_BUFFER_MAX_WAIT_MS).toBeLessThanOrEqual(5_000);
  });
});

describe("startBufferWaitOver (cinematics-souvenirs lot 5)", () => {
  it("keeps the usual 4 s cap without a deadline", () => {
    expect(startBufferWaitOver(1_000 + START_BUFFER_MAX_WAIT_MS - 1, 1_000, null)).toBe(false);
    expect(startBufferWaitOver(1_000 + START_BUFFER_MAX_WAIT_MS, 1_000, null)).toBe(true);
  });

  it("an overlay cinematic plays before its start deadline instead of waiting for 4 s of buffer", () => {
    const decidedAt = 10_000;
    const deadline = overlayStartBufferDeadline(decidedAt, CINEMATIC_OVERLAY_START_DEADLINE_MS);
    expect(deadline).toBeLessThan(decidedAt + CINEMATIC_OVERLAY_START_DEADLINE_MS);
    // The longer drop deadline does not delay a playable video: still 1.8 s after the decision; extracts keep 3.3 s.
    expect(deadline - decidedAt).toBe(1_800);
    expect(overlayStartBufferDeadline(decidedAt, 4_000) - decidedAt).toBe(3_300);
    // The wait started when the manifest was parsed, 400 ms after the decision.
    expect(startBufferWaitOver(deadline - 1, decidedAt + 400, deadline)).toBe(false);
    expect(startBufferWaitOver(deadline, decidedAt + 400, deadline)).toBe(true);
  });
});

describe("startVariantIndex", () => {
  it("takes the tallest stream up to 720p", () => {
    expect(startVariantIndex([360, 480, 540, 720, 1080])).toBe(3);
    expect(startVariantIndex([540, 720, 1080, 360, 480])).toBe(1);
    expect(startVariantIndex([480, 540, 240])).toBe(1);
  });
  it("takes the smallest stream when all are taller, and none when heights are unknown", () => {
    expect(startVariantIndex([2160, 1080])).toBe(1);
    expect(startVariantIndex([1080, 2160])).toBe(0);
    expect(startVariantIndex([0, 0])).toBe(-1);
    expect(startVariantIndex([])).toBe(-1);
  });
});
