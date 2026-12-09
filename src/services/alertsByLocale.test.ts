import { describe, expect, it } from "vitest";
import { ALL_ALERT_LOCALES, alertRowLocale, filterRowsByLocale, sessionLocaleMap, summarizeAlertsByLocale } from "./alertsByLocale";

const sessions = [
  { id: "s-fr", locale: "fr" },
  { id: "s-en", locale: "en" },
  { id: "s-en-2", locale: "en" },
  { id: "s-old" }, // column not readable: unknown, never French by default
];
const locales = sessionLocaleMap(sessions);

describe("alertRowLocale", () => {
  it("prefers the locale recorded in the row's metadata, then the session's", () => {
    expect(alertRowLocale({ session_id: "s-fr", metadata_json: { locale: "en" } }, locales)).toBe("en");
    expect(alertRowLocale({ session_id: "s-en", metadata_json: {} }, locales)).toBe("en");
    expect(alertRowLocale({ session_id: "s-en", metadata_json: { locale: "xx" } }, locales)).toBe("en");
  });

  it("is unknown without metadata nor a session of the window", () => {
    expect(alertRowLocale({ session_id: null, metadata_json: null }, locales)).toBe("unknown");
    expect(alertRowLocale({ session_id: "s-outside-window" }, locales)).toBe("unknown");
    expect(alertRowLocale({ session_id: "s-old" }, locales)).toBe("unknown");
  });
});

describe("filterRowsByLocale", () => {
  const rows = [
    { id: 1, session_id: "s-fr" },
    { id: 2, session_id: "s-en" },
    { id: 3, session_id: null, metadata_json: { locale: "en" } },
    { id: 4, session_id: null },
  ];

  it("keeps every row for « all », in order", () => {
    expect(filterRowsByLocale(rows, ALL_ALERT_LOCALES, locales).map((row) => row.id)).toEqual([1, 2, 3, 4]);
  });

  it("keeps only the rows of one language", () => {
    expect(filterRowsByLocale(rows, "en", locales).map((row) => row.id)).toEqual([2, 3]);
    expect(filterRowsByLocale(rows, "fr", locales).map((row) => row.id)).toEqual([1]);
    expect(filterRowsByLocale(rows, "unknown", locales).map((row) => row.id)).toEqual([4]);
  });
});

describe("summarizeAlertsByLocale", () => {
  it("splits sessions, voice errors by provider, fallbacks, critical turns, p95 and model failures by language", () => {
    const summary = summarizeAlertsByLocale({
      sessions,
      voiceErrors: [
        { session_id: "s-en", error_type: "tts_failed", provider: "elevenlabs" },
        { session_id: "s-en-2", error_type: "stt_closed", provider: "deepgram" },
        { session_id: null, metadata_json: { locale: "en" }, error_type: "tts_failed", provider: "elevenlabs" },
        { session_id: "s-fr", error_type: "tts_failed", provider: "" },
        { session_id: "s-en", error_type: "questionnaire_score:timeout", provider: null },
      ],
      turns: [
        { session_id: "s-en", severity: "critical", metadata_json: { locale: "en", had_fallback: true } },
        { session_id: "s-fr", severity: "ok", metadata_json: { had_fallback: true } },
        { session_id: "s-fr", severity: "failed", metadata_json: {} },
      ],
      latencies: [
        { session_id: "s-fr", t_turn_total_ms: 1_000 },
        { session_id: "s-fr", t_turn_total_ms: 3_000 },
        { session_id: "s-en", t_turn_total_ms: 2_500 },
        { session_id: "s-en", t_turn_total_ms: null },
      ],
      llmFailures: [{ session_id: "s-en" }, { session_id: "s-old" }],
    }, "questionnaire_score:");

    expect(summary.map((line) => line.locale)).toEqual(["fr", "en", "unknown"]);
    const [french, english, unknown] = summary;
    expect(french).toEqual({ locale: "fr", sessions: 1, voiceErrors: 1, providers: [{ provider: "sans fournisseur", count: 1 }],
      fallbacks: 1, criticalTurns: 1, p95Ms: 3_000, llmFailures: 0 });
    expect(english).toEqual({ locale: "en", sessions: 2, voiceErrors: 3,
      providers: [{ provider: "elevenlabs", count: 2 }, { provider: "deepgram", count: 1 }],
      fallbacks: 1, criticalTurns: 1, p95Ms: 2_500, llmFailures: 1 });
    expect(unknown).toMatchObject({ locale: "unknown", sessions: 1, voiceErrors: 0, llmFailures: 1, p95Ms: null });
  });

  it("returns nothing for an empty window", () => {
    expect(summarizeAlertsByLocale({ sessions: [], voiceErrors: [], turns: [], latencies: [], llmFailures: [] })).toEqual([]);
  });
});
