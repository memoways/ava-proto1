/**
 * Why the microphone could not start, for the player (toast) and for the turn
 * telemetry (`capture_error`). iPad recette, 8 Nov 2026: hands-free failed with
 * a generic « Micro indisponible » and no error recorded, so the cause (refused
 * permission, mic busy, browser without capture…) could not be told apart.
 */
import { frenchUiText, type UiTextKey } from "./locale/catalog";

export type MicStartErrorKind = "permission" | "no_device" | "busy" | "unsupported" | "unknown";

export interface MicStartErrorInfo {
  kind: MicStartErrorKind;
  name: string;
  message: string;
  /** French, as logged; the screens read the keys in the session language. */
  title: string;
  description: string;
  titleKey: UiTextKey;
  descriptionKey: UiTextKey;
}

export function describeMicStartError(err: unknown, hasMediaDevices = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)): MicStartErrorInfo {
  const name = err instanceof Error || err instanceof DOMException ? err.name : "UnknownError";
  const message = (err instanceof Error || err instanceof DOMException ? err.message : String(err)).slice(0, 300);
  const base = { name, message };
  if (!hasMediaDevices) {
    return { ...base, kind: "unsupported", title: frenchUiText("mic.unsupportedTitle"), titleKey: "mic.unsupportedTitle",
      description: frenchUiText("mic.unsupportedText"), descriptionKey: "mic.unsupportedText" };
  }
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
    return { ...base, kind: "permission", title: frenchUiText("mic.refusedTitle"), titleKey: "mic.refusedTitle",
      description: frenchUiText("mic.refusedText"), descriptionKey: "mic.refusedText" };
  }
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError") {
    return { ...base, kind: "no_device", title: frenchUiText("mic.noDeviceTitle"), titleKey: "mic.noDeviceTitle", description: frenchUiText("mic.noDeviceText"), descriptionKey: "mic.noDeviceText" };
  }
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
    return { ...base, kind: "busy", title: frenchUiText("mic.busyTitle"), titleKey: "mic.busyTitle",
      description: frenchUiText("mic.busyText"), descriptionKey: "mic.busyText" };
  }
  return { ...base, kind: "unknown", title: frenchUiText("mic.unknownTitle"), titleKey: "mic.unknownTitle", description: frenchUiText("mic.unknownText"), descriptionKey: "mic.unknownText" };
}
