import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCallRoomGate, PREVIOUS_ROOM_CLOSE_MS } from "./callRoomGate";

describe("one video room at a time", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is free at once when nothing is open", async () => {
    await expect(createCallRoomGate().settled()).resolves.toBe(true);
  });

  it("waits for the previous room to close, then lets the next one open", async () => {
    const gate = createCallRoomGate();
    let close!: () => void;
    gate.track(new Promise<void>((resolve) => { close = resolve; }));
    const order: string[] = [];
    const next = gate.settled().then((free) => order.push(`next:${free}`));
    await vi.advanceTimersByTimeAsync(2_000);
    expect(order).toEqual([]);
    close();
    await next;
    expect(order).toEqual(["next:true"]);
  });

  it("answers false when the previous room takes too long, and counts a failure as over", async () => {
    const stuck = createCallRoomGate();
    stuck.track(new Promise(() => {}));
    const answer = stuck.settled();
    await vi.advanceTimersByTimeAsync(PREVIOUS_ROOM_CLOSE_MS);
    await expect(answer).resolves.toBe(false);

    const failed = createCallRoomGate();
    failed.track(Promise.reject(new Error("leave failed")));
    await expect(failed.settled()).resolves.toBe(true);
  });

  it("never waits for work tracked after the question", async () => {
    const gate = createCallRoomGate();
    const answer = gate.settled();
    gate.track(new Promise(() => {}));
    await expect(answer).resolves.toBe(true);
  });
});
