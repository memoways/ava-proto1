// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isGameGuardDisabled, unguardedRequestWarning } from "../../../supabase/functions/_shared/gameGuardMode";

/** Audit lot A3b (I5): the paid-function guard is on unless explicitly turned off. */
describe("game guard mode (audit lot A3b, I5)", () => {
  it("stays on when the secret is missing, empty or unknown", () => {
    for (const value of [undefined, null, "", "true", "TRUE", " true ", "0", "no", "off", "fals", "flase", "disabled"]) {
      expect(isGameGuardDisabled(value)).toBe(false);
    }
  });

  it("turns off only for an explicit false", () => {
    for (const value of ["false", "FALSE", " False ", "false\n"]) expect(isGameGuardDisabled(value)).toBe(true);
  });

  it("names the function in the log of every unguarded request", () => {
    expect(unguardedRequestWarning("llm")).toContain("llm");
    expect(unguardedRequestWarning("llm")).toContain("WITHOUT");
  });
});
