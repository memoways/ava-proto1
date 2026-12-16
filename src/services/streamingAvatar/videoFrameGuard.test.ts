import { describe, expect, it } from "vitest";
import { isBlackHoleFrame } from "./videoFrameGuard";

const W = 32, H = 18;
function frame(pixel: (u: number, v: number) => number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    data.fill(pixel((x + 0.5) / W, (y + 0.5) / H), i, i + 3);
  }
  return data;
}
const hole = (u: number) => (u > 0.17 && u < 0.8 ? 4 : 90);

describe("isBlackHoleFrame", () => {
  it("rejects a room with a black block over the character", () => {
    expect(isBlackHoleFrame(frame(hole), W, H)).toBe(true);
  });
  it("rejects an entirely black frame", () => {
    expect(isBlackHoleFrame(frame(() => 0), W, H)).toBe(true);
  });
  it("keeps a normal picture, dark clothes included", () => {
    expect(isBlackHoleFrame(frame((u, v) => (v > 0.55 && u > 0.2 && u < 0.8 ? 3 : 110)), W, H)).toBe(false);
  });
  it("keeps a dim night scene", () => {
    expect(isBlackHoleFrame(frame((u) => (u > 0.25 && u < 0.75 ? 8 : 20)), W, H)).toBe(false);
  });
});
