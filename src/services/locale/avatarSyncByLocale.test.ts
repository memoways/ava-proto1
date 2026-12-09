import { describe, expect, it } from "vitest";
import { summarizeAvatarSyncByLocale } from "./avatarSyncByLocale";

const line = (locale: unknown, offset: number | null, extra: Record<string, unknown> = {}) => ({
  locale,
  session_id: `s-${String(locale)}`,
  device_class: "tablet",
  voiced_samples: offset === null ? 0 : 12,
  offset_median_ms: offset,
  offset_spread_ms: offset === null ? null : 40,
  corrections: 1,
  ...extra,
});

describe("lip sync per session language (lot M7)", () => {
  it("groups the rows per language, French first and rows without language last", () => {
    const summary = summarizeAvatarSyncByLocale([
      line(undefined, 10),
      line("en", 120, { device_class: "desktop" }),
      line("fr", 20),
      line("en", -30),
      line("fr", 60),
      line("en", null),
    ]);
    expect(summary.map((row) => row.locale)).toEqual(["fr", "en", "unknown"]);
    const en = summary[1];
    expect(en).toMatchObject({ lines: 3, measuredLines: 2, sessions: 1, offsetMedianMs: 45, corrections: 3 });
    expect(en.withinTolerance).toBe(0.5);
    expect(en.devices).toEqual({ desktop: 1, tablet: 2 });
    expect(summary[0]).toMatchObject({ offsetMedianMs: 40, withinTolerance: 1, spreadMedianMs: 40 });
  });

  it("reports nothing measured as null, never as zero", () => {
    const [only] = summarizeAvatarSyncByLocale([line("de", null)]);
    expect(only).toMatchObject({ locale: "de", measuredLines: 0, offsetMedianMs: null, withinTolerance: null });
  });
});
