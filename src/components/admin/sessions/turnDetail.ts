import type { VideoSessionReading } from "@/services/avatarVideoReading";
import { foldCharacterName } from "@/services/characterRegistry";
import { tracesForTurn, type TurnTraceView } from "@/services/sessionTurnReading";
import type { VoiceTurnReading } from "@/services/turnDetailReading";
import type { PromptSectionsDigest } from "@/types";

export type TraceStatus = "idle" | "untraced" | "loading" | "ready" | "error";

export interface TurnGmView {
  status?: string | null;
  reason?: string | null;
  latencyMs?: number | null;
  model?: string | null;
  toCharacter?: string | null;
  guidance?: string | null;
  topics?: string[];
}

export function promptSummary(digest: PromptSectionsDigest | null | undefined): string | null {
  if (!digest?.sections?.length) return null;
  const dropped = digest.sections.filter((section) => !section.included).length;
  const souvenirs = digest.souvenirs?.length ?? 0;
  return [
    `${digest.systemChars} / ${digest.limitChars} car.`,
    `${souvenirs} souvenir${souvenirs > 1 ? "s" : ""} entier${souvenirs > 1 ? "s" : ""}`,
    dropped ? `${dropped} section${dropped > 1 ? "s" : ""} retirée${dropped > 1 ? "s" : ""}` : "aucune section retirée",
  ].join(" · ");
}

export function gmRunText(gm: TurnGmView | null): string | null {
  return gm?.status
    ? [gm.status, gm.reason && gm.reason !== gm.status ? gm.reason : null, typeof gm.latencyMs === "number" ? `${gm.latencyMs} ms` : null, gm.model]
      .filter(Boolean).join(" · ")
    : null;
}

export const ragFoundText = (voice: VoiceTurnReading | undefined): string | null => (
  typeof voice?.ragMatches === "number" ? `${voice.ragMatches} trouvé${voice.ragMatches > 1 ? "s" : ""}` : null
);

/** Lot 3: in a turn answered by two characters, each detail shows its own trace. */
export function tracesOfReply(traces: TurnTraceView[], turn: number, character?: string | null): TurnTraceView[] {
  const all = tracesForTurn(traces, turn);
  return character && all.length > 1
    ? all.filter((row) => foldCharacterName(row.characterName ?? "") === foldCharacterName(character))
    : all;
}

export function videoOfTurn(reading: VideoSessionReading | null, turn: number) {
  return {
    lines: reading?.lines.filter((line) => line.turnIndex === turn) ?? [],
    events: reading?.events.filter((event) => event.turnIndex === turn) ?? [],
  };
}
