import { describe, expect, it } from "vitest";
import { eventText, lineSummary, readAvatarVideo, sessionVideoRows } from "./avatarVideoReading";

const line = (turn: number, data: Record<string, unknown>) => ({ event_name: "avatar_video_line", turn_index: turn, metadata_json: { provider: "tavus", line_index: turn, ...data } });

describe("avatar video reading", () => {
  it("is empty for a session without video rows", () => {
    expect(readAvatarVideo([{ event_name: "voice_turn_finished", metadata_json: {} }])).toBeNull();
  });

  it("falls back on the lines when the call ended without its summary, and says what is unavailable", () => {
    const reading = readAvatarVideo([
      line(1, { width_min: 640, height_min: 360, width_max: 640, height_max: 360, bitrate_kbps_avg: 400, freezes: null }),
      line(2, { width_min: 1280, height_min: 720, width_max: 1280, height_max: 720, bitrate_kbps_avg: 600, freezes: null }),
    ])!;
    const rows = Object.fromEntries(sessionVideoRows(reading));
    expect(rows["Résolution reçue"]).toBe("variable, de 640×360 à 1280×720");
    expect(rows["Débit vidéo"]).toContain("500 kbit/s");
    expect(rows["Gels"]).toBe("non disponible");
    expect(rows["Codec"]).toBe("non disponible");
    expect(lineSummary(reading.lines[0])).toContain("gels non disponible");
  });

  it("words the events in French", () => {
    const reading = readAvatarVideo([
      { event_name: "avatar_video_event", turn_index: 2, metadata_json: { provider: "anam", kind: "disconnect", at_ms: 12_300, reason: "connection_closed_code_webrtc_failure" } },
    ])!;
    expect(eventText(reading.events[0])).toMatch(/^12[.,]3 s · tour 2 · coupure : connection_closed_code_webrtc_failure$/);
  });
});
