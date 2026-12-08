import { describe, expect, it } from "vitest";
import { closedCallHistory, freshCallState } from "@/services/callCycle";
import { HandoffConflictError, type HandoffSnapshot } from "@/services/sessionHandoff";
import { frenchUiText } from "./catalog";
import { playerErrorText } from "./playerErrors";

const thrown = (run: () => unknown): unknown => {
  try { run(); } catch (error) { return error; }
  throw new Error("expected a throw");
};

describe("thrown messages shown to the player (lot M5)", () => {
  // The keys are matched on the French text: these fail if a source message changes without the catalogue.
  it.each([
    ["error.versionUnavailable", () => thrown(() => freshCallState({ conversation_log: [] } as unknown as HandoffSnapshot, "max", "call"))],
    ["error.callIdentityMissing", () => thrown(() => closedCallHistory([], {} as never))],
    ["error.offerChanged", () => new HandoffConflictError()],
  ] as const)("reads %s in the session language", (key, error) => {
    expect(playerErrorText(error(), (found) => `translated:${found}`)).toBe(`translated:${key}`);
  });

  it("shows any other message as it came, and a retry for what is not an error", () => {
    expect(playerErrorText(new Error("Failed to fetch"), frenchUiText)).toBe("Failed to fetch");
    expect(playerErrorText("boom", frenchUiText)).toBe("Réessaie dans un instant.");
  });
});
