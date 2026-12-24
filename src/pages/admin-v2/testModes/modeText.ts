import type { TestMode } from "@/components/admin/testModes/testModes";
import type { FieldOption } from "@/components/adminV2/SettingField";
import { showValue } from "@/components/adminV2/settingForm";
import { SMARTPHONE_VIDEO_MODE_LABELS, SMARTPHONE_VIDEO_MODES, smartphonePanStartFrom } from "@/services/videoFraming";

/** Choices of the test modes that are not a switch or a number. */
export const MODE_OPTIONS: Partial<Record<TestMode["id"], readonly FieldOption[]>> = {
  "modes-test-detection-interruption": [
    { value: "text", label: "Paroles reconnues" },
    { value: "acoustic_confirmed", label: "Voix entendue puis confirmée" },
  ],
  "modes-test-silence-depuis": [
    { value: "words", label: "Le dernier mot reconnu" },
    { value: "voice", label: "La fin réelle de la voix" },
  ],
  "modes-test-smartphone-video-mode": SMARTPHONE_VIDEO_MODES.map((value) => ({ value, label: SMARTPHONE_VIDEO_MODE_LABELS[value] })),
};

export const panPercent = (value: unknown) => Math.round(smartphonePanStartFrom(value) * 100);

/** A value of a test mode, in words. */
export function modeText(id: TestMode["id"], value: unknown): string {
  if (id === "modes-test-smartphone-pan-start") return `${panPercent(value)} %`;
  if (id === "modes-test-interruption-douce") return Number(value) > 0 ? `${showValue(value)} ms au plus` : "0 ms (arrêt net)";
  if (typeof value === "boolean") return value ? "Allumé" : "Éteint";
  return MODE_OPTIONS[id]?.find((option) => option.value === value)?.label ?? showValue(value);
}
