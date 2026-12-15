/**
 * Why a character's video does or does not come out, per environment — pure, read-only.
 *
 * Two readings, both shown in « Comparer les environnements »:
 * - `videoWarnings`: what the stored settings will do to the next call, through the call's own rule
 *   (`resolveCallVideo`), so the screen cannot disagree with the game;
 * - `describeVideoOutcome`: what really happened in a recorded call, in plain French.
 */
import type { CallVideoEvent } from "@/services/callVideoRecord";
import { resolveCallVideo } from "@/services/callVideoRouting";
import { AVA_CHARACTER_KEYS, displayNameForCharacter } from "@/services/characterRegistry";
import { normalizeConcurrencyLimits } from "@/services/conversationSeats";
import { DEVICE_SERVICES_KEY, normalizeDeviceServices } from "@/services/deviceServices";
import { ENVIRONMENT_IDS, resolveSettingRows, type EnvironmentId } from "@/services/environmentContext";
import { characterIdentifierStatus } from "@/services/characterIdentifiers";
import { extractAvatarIdentity, applyAvatarIdentity, withSharedAvatarIdentity } from "@/services/streamingAvatar/avatarIdentity";
import {
  normalizeStreamingAvatarSettings,
  OUTPUT_SETTINGS_KEY,
  outputDefaults,
  STREAMING_AVATAR_SETTINGS_KEY,
} from "@/services/streamingAvatar/settings";
import type { OutputSettings, StreamingAvatarSettings } from "@/services/streamingAvatar/types";
import { CHARACTER_VOICES_KEY, type CharacterVoiceCatalogue } from "@/services/tts/characterVoices";

/** Keys outside `ava_*` that can send a call to voice. */
export const VIDEO_GUARD_KEYS = ["concurrency_limits", "festival_budget"] as const;

/** Same numbers as `consume_game_rate_limit` (bucket `streaming-avatar-start`): a player, a named member of the team. */
export const VIDEO_STARTS_LIMIT = 3;
export const VIDEO_STARTS_TEAM_LIMIT = 30;
export const VIDEO_STARTS_WINDOW_MINUTES = 10;

interface Row { key: string; environment_id: string; value: unknown }

export interface VideoHealthInput {
  settings: readonly Row[];
  profiles: ReadonlyArray<Record<string, unknown>>;
  versions: ReadonlyArray<{ environment_id: string; version_number: number; config: unknown }>;
}

/** blocking: no video or no call; check: something is missing but the call opens; info: chosen voice. */
export type WarningLevel = "blocking" | "check" | "info";

export interface VideoWarning {
  level: WarningLevel;
  character: string | null;
  message: string;
  /** Admin tab where it is corrected (`adminNavigation`). */
  where: string;
}

const rec = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const own = (rows: readonly Row[], key: string, environmentId: string) =>
  rows.find((row) => row.key === key && row.environment_id === environmentId)?.value;

const merged = (rows: readonly Row[], key: string, environmentId: EnvironmentId) =>
  resolveSettingRows(
    rows.filter((row) => row.key === key) as Array<{ environment_id: EnvironmentId; value: Record<string, unknown> }>,
    environmentId,
    {} as Record<string, unknown>,
  );

/** Avatar settings as the call reads them: the environment's behaviour, the shared IDs of production. */
export function effectiveAvatar(rows: readonly Row[], environmentId: EnvironmentId): StreamingAvatarSettings {
  const prod = own(rows, STREAMING_AVATAR_SETTINGS_KEY, "prod") ?? {};
  const value = merged(rows, STREAMING_AVATAR_SETTINGS_KEY, environmentId);
  return normalizeStreamingAvatarSettings((environmentId === "prod"
    ? applyAvatarIdentity(value, extractAvatarIdentity(prod))
    : withSharedAvatarIdentity(value, prod)) as Partial<StreamingAvatarSettings>);
}

/** The stored avatar rows replaced by what the call reads: ignored copies of IDs are no longer differences. */
export function withEffectiveAvatarRows<T extends Row>(rows: readonly T[]): T[] {
  return rows.map((row) => (row.key === STREAMING_AVATAR_SETTINGS_KEY
    ? { ...row, value: effectiveAvatar(rows, row.environment_id as EnvironmentId) }
    : row));
}

export function videoWarnings(input: VideoHealthInput, environmentId: EnvironmentId): VideoWarning[] {
  const { settings } = input;
  const warnings: VideoWarning[] = [];
  const output = { ...outputDefaults, ...merged(settings, OUTPUT_SETTINGS_KEY, environmentId) } as OutputSettings;
  const avatar = effectiveAvatar(settings, environmentId);
  const desktop = normalizeDeviceServices(merged(settings, DEVICE_SERVICES_KEY, environmentId)).desktop;
  const voices = rec(own(settings, CHARACTER_VOICES_KEY, "prod")) as CharacterVoiceCatalogue;

  const version = input.versions
    .filter((candidate) => candidate.environment_id === environmentId)
    .sort((a, b) => b.version_number - a.version_number)[0];
  const active = version ? rec(version.config).activeCharacters : undefined;
  if (!version) {
    warnings.push({ level: "blocking", character: null, message: "Aucune orchestration publiée.", where: "gamemaster" });
  }

  if (output.mode === "tts") {
    warnings.push({ level: "blocking", character: null, message: "Le réglage général est sur « Voix » : aucun personnage n'a de vidéo.", where: "streaming-avatar" });
  }
  if (desktop.output === "voice") {
    warnings.push({ level: "blocking", character: null, message: "L'ordinateur est réglé sur « Voix » : pas de vidéo sur cet appareil.", where: "devices" });
  }
  // The server reads the environment's whole row, else the production one (`private.conversation_limits`).
  const limits = normalizeConcurrencyLimits(own(settings, "concurrency_limits", environmentId) ?? own(settings, "concurrency_limits", "prod"));
  if (limits.enabled) {
    warnings.push({
      level: "check", character: null,
      message: `Les limites de places sont allumées : la vidéo ne s'ouvre que sur une station déclarée (${limits.stations.length}), ${limits.videoMax} à la fois. Ailleurs, l'appel part en voix.`,
      where: "gamemaster",
    });
  }
  // Never inherited from production.
  const festival = rec(own(settings, "festival_budget", environmentId));
  if (festival.voiceEverywhere === true) {
    warnings.push({ level: "blocking", character: null, message: "« Voix partout » est allumé : aucun appel n'a de vidéo.", where: "festival" });
  } else if (typeof festival.videoMinutesPerDay === "number") {
    warnings.push({ level: "check", character: null, message: `Plafond de ${festival.videoMinutesPerDay} minutes vidéo par jour : au-delà, les appels partent en voix.`, where: "festival" });
  }

  for (const character of AVA_CHARACTER_KEYS) {
    const name = displayNameForCharacter(character);
    const profile = input.profiles.find((row) => row.environment_id === environmentId && row.character_key === character);
    const offered = Array.isArray(active) && active.includes(character);
    if (!offered) continue;
    if (!profile || profile.enabled !== true) {
      warnings.push({ level: "blocking", character, message: `${name} est proposé au joueur mais son profil est inactif : l'appel est refusé.`, where: "character-runtime" });
      continue;
    }
    const provider = avatar.characterLinks[character]?.provider;
    const status = characterIdentifierStatus({
      character,
      videoProvider: provider,
      characterIds: avatar.characterIds,
      ttsProvider: typeof profile.tts_provider === "string" ? profile.tts_provider : null,
      voices,
    });
    const call = resolveCallVideo({
      character, configuredMode: output.mode, deviceClass: "desktop", deviceServices: desktop, avatar,
    });
    if (provider === "none") {
      warnings.push({ level: "info", character, message: `${name} est réglé sur « Pas de vidéo » : voix seule.`, where: "character-runtime" });
    } else if (call.reason === "character_voice_only") {
      warnings.push({ level: "check", character, message: `Aucun service vidéo choisi pour ${name} : voix seule.`, where: "character-runtime" });
    } else if (provider && !status.video.ok) {
      warnings.push({ level: "blocking", character, message: `${name}, vidéo : ${status.video.hint}. Elle ne s'ouvre pas, ou montre le visage général.`, where: "character-ids" });
    }
    if (!status.voice.ok) {
      warnings.push({ level: "check", character, message: `${name}, voix : ${status.voice.hint}.`, where: "character-ids" });
    }
  }
  return warnings;
}

export function allVideoWarnings(input: VideoHealthInput): Array<{ environmentId: EnvironmentId; warnings: VideoWarning[] }> {
  return ENVIRONMENT_IDS.map((environmentId) => ({ environmentId, warnings: videoWarnings(input, environmentId) }));
}

// ---------------------------------------------------------------------------
// Recorded calls
// ---------------------------------------------------------------------------

export interface RecordedCall {
  id: string;
  environment_id: string;
  started_at: string | null;
  active_character: string | null;
  output_mode: string | null;
  streaming_avatar_provider: string | null;
  streaming_avatar_session_id: string | null;
  streaming_avatar_first_frame_ms: number | null;
  streaming_avatar_fallback_reason: string | null;
  /** One entry per call, in order. Empty or absent before 15 December 2026: only the columns above remain. */
  calls?: CallVideoEvent[];
}

export interface VideoOutcome {
  /** Last call of the experience. shown: it had its video; voice: expected by a rule or a setting; failed: it should have come out. */
  status: "shown" | "voice" | "failed";
  text: string;
  todo: string | null;
}

const SEAT_REASONS: Record<string, string> = {
  seat_not_station: "Limites de places allumées, et cet appareil n'est pas une station vidéo déclarée.",
  seat_video_full: "Limites de places allumées à ce moment-là, et toutes les places vidéo étaient prises.",
  seat_voice_everywhere: "« Voix partout » était allumé (Diffusion › Festival).",
  seat_video_daily_cap: "Le plafond de minutes vidéo du jour était atteint (Diffusion › Festival).",
  seat_budget_reached: "L'enveloppe du festival était atteinte (Diffusion › Festival).",
};

/** « 1. Emma : vidéo en 5,2 s · 2. Max : voix », or null when the experience had a single recorded call. */
export function describeCallList(call: RecordedCall): string | null {
  const calls = call.calls ?? [];
  if (calls.length < 2) return null;
  return calls.map((entry, index) => {
    const name = entry.character ? displayNameForCharacter(entry.character) : "Personnage";
    return `${index + 1}. ${name} : ${describeCallEvent(entry)}`;
  }).join(" · ");
}

const seconds = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",");

function describeCallEvent({ status, firstFrameMs, reason }: CallVideoEvent): string {
  if (status === "shown") return firstFrameMs === null ? "vidéo" : `vidéo en ${seconds(firstFrameMs)} s`;
  if (status === "failed") return `échec vidéo (${reason ?? "sans motif"})`;
  return status === "voice" ? "voix" : "raccroché avant l'image";
}

/** The last call of the experience. The session columns describe its latest video call only. */
export function describeVideoOutcome(call: RecordedCall): VideoOutcome {
  const last = call.calls?.at(-1);
  if (last?.status === "voice") {
    return {
      status: "voice",
      text: (last.reason && SEAT_REASONS[last.reason]) ?? "Appel en voix, comme le demandent les réglages.",
      todo: null,
    };
  }
  const reason = last?.status === "failed" ? last.reason : call.streaming_avatar_fallback_reason;
  const name = call.active_character ? displayNameForCharacter(call.active_character) : "Le personnage";
  const firstFrame = last ? last.firstFrameMs : call.streaming_avatar_first_frame_ms;

  if (reason === "grid_call") {
    // The second call overwrites the reason of the first: its image time or its missing video session remain.
    const first = firstFrame !== null
      ? " Le premier appel, lui, avait sa vidéo."
      : call.output_mode === "streaming_avatar" && !call.streaming_avatar_session_id
        ? " Le premier appel n'a pas ouvert de vidéo non plus (refusé, ou raccroché avant l'image)."
        : "";
    return {
      status: "voice",
      text: `2e appel d'une partie jouée avant la vidéo à chaque appel : il partait toujours en voix.${first}`,
      todo: `Refaire l'essai avec la version actuelle : ${name} a maintenant sa vidéo aussi au 2e appel.`,
    };
  }
  if (reason && /rate limit exceeded/i.test(reason)) {
    return {
      status: "failed",
      text: `Trop de démarrages vidéo : ${VIDEO_STARTS_LIMIT} au maximum par ${VIDEO_STARTS_WINDOW_MINUTES} minutes pour un joueur, ${VIDEO_STARTS_TEAM_LIMIT} pour un membre de l'équipe, toutes sandbox confondues.`,
      todo: `Attendre ${VIDEO_STARTS_WINDOW_MINUTES} minutes, puis rappeler. Les réglages ne sont pas en cause.`,
    };
  }
  if (reason && /previous[_ ](room|avatar)|already bound/i.test(reason)) {
    return {
      status: "failed",
      text: "La salle vidéo de l'appel précédent n'était pas encore fermée : une seule à la fois, cet appel est parti en voix.",
      todo: "Rappeler après quelques secondes ; si le message revient, le service vidéo est en cause.",
    };
  }
  if (reason?.startsWith("seat_")) {
    return { status: "voice", text: SEAT_REASONS[reason] ?? `Pas de place vidéo (${reason}).`, todo: null };
  }
  if (reason && /\b(is|are) required\b/i.test(reason)) {
    return { status: "failed", text: `Identifiant vidéo manquant (${reason}).`, todo: "Compléter Personnages › Identifiants." };
  }
  if (reason?.includes("handoff")) {
    return { status: "voice", text: "Changement de personnage pendant l'appel : la suite est en voix.", todo: null };
  }
  if (reason) {
    return {
      status: "failed",
      text: firstFrame !== null
        ? `La vidéo s'est affichée, puis s'est coupée en cours d'appel (${reason}).`
        : `La vidéo n'a pas démarré (${reason}).`,
      todo: firstFrame !== null ? null : "Réessayer une fois ; si le message revient, le service vidéo est en cause.",
    };
  }
  if (call.output_mode !== "streaming_avatar") {
    return { status: "voice", text: "Appel en voix, comme le demandent les réglages.", todo: null };
  }
  if (firstFrame !== null) {
    return { status: "shown", text: `Vidéo affichée en ${seconds(firstFrame)} s.`, todo: null };
  }
  return { status: "voice", text: "Raccroché avant la première image, aucun refus enregistré.", todo: null };
}
