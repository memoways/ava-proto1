// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBenchRateGate, withAdvanceBooking } from "../../scripts/eval-judge/rateGate";

let dir: string;
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "ava-gate-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function clock() {
  let time = 1_000_000;
  const waits: number[] = [];
  return { now: () => time, waits, wait: async (ms: number) => { waits.push(ms); time += ms; } };
}

describe("bench rate gate", () => {
  it("holds the call above the budget until the oldest one is a minute old", async () => {
    const time = clock();
    const gate = createBenchRateGate({ limit: 2, file: path.join(dir, "calls.json"), ...time });
    await gate();
    await gate();
    expect(time.waits).toEqual([]);
    await gate();
    expect(time.waits).toEqual([61_000]);
  });

  it("shares one budget between two bench processes", async () => {
    const time = clock();
    const file = path.join(dir, "calls.json");
    await createBenchRateGate({ limit: 1, file, ...time })();
    await createBenchRateGate({ limit: 1, file, ...time })();
    expect(time.waits).toEqual([61_000]);
  });

  it("removes the lock a killed bench left behind", async () => {
    const file = path.join(dir, "calls.json");
    mkdirSync(`${file}.lock`);
    utimesSync(`${file}.lock`, new Date(0), new Date(0));
    await expect(createBenchRateGate({ limit: 1, file, ...clock() })()).resolves.toBeUndefined();
  });

  it("takes the slots of a character turn beforehand, so the call itself never waits", async () => {
    const time = clock();
    const booking = withAdvanceBooking(createBenchRateGate({ limit: 2, file: path.join(dir, "calls.json"), ...time }));
    await booking.book(2);
    await booking.gate();
    await booking.gate();
    expect(time.waits).toEqual([]);
    await booking.gate();
    expect(time.waits).toEqual([61_000]);
  });
});
