import { describe, expect, it } from "vitest";
import { createExtractTurnClaim } from "./videoTurnPriority";

describe("extract priority on a turn", () => {
  it("never makes the transformed video wait when extracts are off", async () => {
    await expect(createExtractTurnClaim(false).claimed).resolves.toBe(false);
  });

  it("holds the transformed video until a later extract answer, which wins", async () => {
    const claim = createExtractTurnClaim(true);
    let seen: boolean | null = null;
    void claim.claimed.then((taken) => { seen = taken; });
    await Promise.resolve();
    expect(seen).toBeNull();
    claim.settle(true);
    claim.settle(false);
    await expect(claim.claimed).resolves.toBe(true);
  });

  it("releases the transformed video when no extract is shown", async () => {
    const claim = createExtractTurnClaim(true);
    claim.settle(false);
    await expect(claim.claimed).resolves.toBe(false);
  });
});
