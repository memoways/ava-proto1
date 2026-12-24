import { characterIdentifierStatus } from "@/services/characterIdentifiers";
import { describeNextCall } from "@/services/callVideoRouting";
import { getDeviceServices } from "@/services/deviceServices";
import { AVATAR_LABELS } from "@/services/effectiveVoice";
import { idsOf } from "@/services/streamingAvatar/characterIds";
import { withCharacterVideoChoice, type CharacterVideoChoice } from "@/services/streamingAvatar/settings";
import type { CharacterVideoLink, OutputMode, StreamingAvatarSettings } from "@/services/streamingAvatar/types";
import type { NuanceDriveMode } from "../../../../../supabase/functions/_shared/streamingAvatarRequest";

export const DRIVE_LABELS: Record<NuanceDriveMode, string> = {
  verbatim: "Texte d’Ava",
  native: "Conversation Nuance",
};

/** One line for the folded « Vidéo » block. */
export function characterVideoSummary({ link, tavus }: CharacterVideoChoice): string {
  if (!link) return "Suit le réglage global";
  if (link.provider === "none") return "Pas de vidéo";
  const label = AVATAR_LABELS[link.provider];
  switch (link.provider) {
    case "tavus":
      return tavus.faceId ? `${label} · Face ${tavus.faceId}` : label;
    case "nuance":
      return link.personaId ? `${label} · ${link.personaId}` : label;
    case "heygen":
    case "anam":
      return link.avatarId ? `${label} · avatar ${link.avatarId}` : label;
    case "lemonslice":
      return link.agentId ? `${label} · agent ${link.agentId}` : label;
  }
}

/** A new service comes with the central IDs of this character; they are never typed here. */
export function linkWithIds(settings: StreamingAvatarSettings, characterKey: string, next: CharacterVideoLink | null): CharacterVideoLink | null {
  return next && next.provider !== "none"
    ? { ...next, ...idsOf(settings.characterIds, characterKey, next.provider) } as CharacterVideoLink
    : next;
}

/** Desktop following the global switch: the reference case of the admin screens. */
export function nextDesktopCall(settings: StreamingAvatarSettings, characterKey: string, choice: CharacterVideoChoice, configuredMode: OutputMode): string {
  return describeNextCall({
    character: characterKey,
    configuredMode,
    deviceClass: "desktop",
    deviceServices: getDeviceServices().desktop,
    avatar: withCharacterVideoChoice(settings, characterKey, choice),
  });
}

/** Whether the chosen service has all its central IDs. */
export function videoIdsStatus(settings: StreamingAvatarSettings, characterKey: string, link: CharacterVideoLink | null) {
  return characterIdentifierStatus({
    character: characterKey,
    videoProvider: link?.provider,
    characterIds: settings.characterIds,
    ttsProvider: "none",
    voices: {},
  }).video;
}
