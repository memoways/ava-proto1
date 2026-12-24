import {
  getDefaultGameplaySettings,
  loadGameplaySettingsFromDB,
  loadVideoTriggerSettingsFromDB,
  videoTriggerDefaults,
} from "@/services/settingsService";

/** Switches kept for the team; `id` as in docs/inventaire_reglages_admin.json. One counts as « on » when it is not at its default. */
export const TEST_MODES = [
  { id: "modes-test-voix-gradium-directe", source: "gameplay", path: ["VOICE_INCREMENTAL_OUTPUT"] },
  { id: "modes-test-voix-premiere-phrase", source: "gameplay", path: ["VOICE_STREAMED_LLM"] },
  { id: "modes-test-detection-interruption", source: "gameplay", path: ["VOICE_HANDS_FREE", "interruptionStrategy"] },
  { id: "modes-test-silence-depuis", source: "gameplay", path: ["VOICE_HANDS_FREE", "endOfSpeechFrom"] },
  { id: "modes-test-interruption-douce", source: "gameplay", path: ["VOICE_HANDS_FREE", "softInterruptMs"] },
  { id: "modes-test-live-test-mode", source: "video", path: ["LIVE_TEST_MODE"] },
  { id: "modes-test-smartphone-video-mode", source: "video", path: ["SMARTPHONE_VIDEO_MODE"] },
  { id: "modes-test-smartphone-pan-start", source: "video", path: ["SMARTPHONE_PAN_START"] },
] as const;
export type TestMode = (typeof TEST_MODES)[number];

const at = (value: unknown, path: readonly string[]): unknown =>
  path.reduce<unknown>((part, key) => (part as Record<string, unknown> | undefined)?.[key], value);

export const testModeValue = (settings: { gameplay: unknown; video: unknown }, { source, path }: TestMode): unknown => at(settings[source], path);
export const usualTestMode = (mode: TestMode): unknown => testModeValue({ gameplay: getDefaultGameplaySettings(), video: videoTriggerDefaults }, mode);

export function activeTestModes(settings: { gameplay: unknown; video: unknown }): TestMode[] {
  return TEST_MODES.filter((mode) => {
    const value = testModeValue(settings, mode);
    // The start of the vertical framing only acts with the vertical format, itself in the list.
    if (mode.path[0] === "SMARTPHONE_PAN_START" && at(settings.video, ["SMARTPHONE_VIDEO_MODE"]) !== "portrait") return false;
    return value !== undefined && value !== usualTestMode(mode);
  });
}

export async function loadActiveTestModes(): Promise<TestMode[]> {
  const [gameplay, video] = await Promise.all([loadGameplaySettingsFromDB(), loadVideoTriggerSettingsFromDB()]);
  return activeTestModes({ gameplay, video });
}
