import { describe, expect, it } from "vitest";
import { isVoiceFrame, meterLevel, MicLevelTracker } from "./micLevel";

const tone = (amplitude: number, hz = 200) => Float32Array.from({ length: 320 }, (_, i) => Math.sin(i * 2 * Math.PI * hz / 16000) * amplitude);

function hear(...frames: Float32Array[]) {
  const tracker = new MicLevelTracker();
  for (const frame of frames) { const { rms, voiced } = isVoiceFrame(frame, 16000); tracker.push(rms, voiced); }
  return tracker.verdict;
}

describe("microphone level", () => {
  it("never calls an unmeasured microphone silent", () => expect(new MicLevelTracker().verdict).toBe("untested"));
  it("hears a voice", () => expect(hear(...Array(5).fill(tone(0.06)))).toBe("ok"));
  it("does not take a short knock for a voice", () => expect(hear(tone(0.06), tone(0), tone(0.06))).toBe("faint"));
  it("accepts a clear, sustained sound that does not look like a voice", () => {
    const hiss = Float32Array.from({ length: 320 }, (_, i) => (i % 2 ? 0.05 : -0.05));
    expect(isVoiceFrame(hiss, 16000).voiced).toBe(false);
    expect(hear(...Array(30).fill(hiss))).toBe("ok");
  });
  it("calls faint a quiet room or a distant voice", () => {
    expect(hear(...Array(50).fill(tone(0.0001)))).toBe("faint");
    expect(hear(...Array(50).fill(tone(0.004)))).toBe("faint");
  });
  it("calls silent an input without any signal", () => expect(hear(...Array(50).fill(tone(0)))).toBe("silent"));
  it("moves the bar between 0 and 1", () => {
    expect(meterLevel(0)).toBe(0);
    expect(meterLevel(0.05)).toBeGreaterThan(0.6);
    expect(meterLevel(1)).toBe(1);
  });
});
