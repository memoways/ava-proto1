import { describe, expect, it } from "vitest";
import { situationSummaryWrite } from "../../supabase/functions/_shared/situationSummaryWrite";

describe("situationSummaryWrite", () => {
  it("writes a generated summary", () => {
    expect(situationSummaryWrite("Max", { text: " Max est dans le salon. ", failure: null }))
      .toEqual({ columns: { situation_summary: "Max est dans le salon." }, error: null });
  });

  it("never writes an empty summary over the stored one, and says why", () => {
    const failed = situationSummaryWrite("Max", { text: "", failure: "modèle x, HTTP 404" });
    expect(failed.columns).toEqual({});
    expect(failed.error).toContain("modèle x, HTTP 404");
    expect(situationSummaryWrite("Emma", { text: "  \n", failure: null }).columns).toEqual({});
  });
});
