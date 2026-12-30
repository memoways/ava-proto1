import type { AvatarCueObservation } from "@/services/voiceTurnTelemetryV2";
import type { TurnTimings } from "@/services/turnDetailReading";
import type { GmInjectedToCharacter, GmMode, PRD4PostTurnEvaluation, PromptSectionsDigest, QuestionnaireData } from "@/types";
import type { StateAxis, StateLevels } from "@/services/characterState";
import type { RuntimeCharacter } from "@/types";

export interface SessionRow {
  id: string;
  started_at: string | null;
  ended_at: string | null;
  trust_level: number | null;
  game_over_reason: string | null;
  duration_seconds: number | null;
  branch: string | null;
  triggers_activated: string[] | null;
  conversation_log: AdminConversationMessage[] | null;
  questionnaire_responses: (Partial<QuestionnaireData> & { suggestions?: string }) | null;
  name: string | null;
  admin_note: string | null;
  player_role?: { summary_for_user?: string; summary_for_max?: string } | null;
  gm_post_turn_log?: GmPostTurnEntry[] | null;
  personnage_appele?: string | null;
  modalite_voix?: string | null;
  diagnostic_trace_enabled?: boolean;
  environment_id: string;
  context_type: "public" | "user_test" | "sandbox" | "internal";
  campaign_id: string | null;
  tester_label: string | null;
  test_invitation_id: string | null;
  started_by_user_id: string | null;
  /** Absent or null on sessions recorded before the device class existed. */
  device_class?: string | null;
  /** Device snapshot; since the per-device settings lot 1 it carries `effective_settings`. */
  device_info?: unknown;
  /** Session language (multilingual lot M1); absent until the migration is applied. */
  locale?: string | null;
  account_display_name?: string;
}

export interface AdminConversationMessage {
  role: "user" | RuntimeCharacter;
  spokenWith?: string;
  content: string;
  gmFallback?: {
    kind?: string;
    elapsed_ms?: number;
    timeout_ms?: number;
    reason?: string;
    model?: string;
    error_excerpt?: string;
  };
  pipeline?: TurnTimings & { prompt?: PromptSectionsDigest };
  labels?: { themes?: string[]; topics?: string[]; intentions?: string[] };
}

export type FaceCueRow = { turn_index: number | null; character: string | null; cue: AvatarCueObservation | null };

export interface GmPostTurnEntry {
  execution_status?: PRD4PostTurnEvaluation["execution_status"];
  execution_reason?: PRD4PostTurnEvaluation["execution_reason"];
  validation_issues?: PRD4PostTurnEvaluation["validation_issues"];
  turn_index?: number;
  engagement_delta?: number;
  role_usage_quality?: string;
  confusion_detected?: boolean;
  end_recommended?: boolean;
  moderation_flag?: boolean;
  latency_ms?: number;
  next_turn_guidance?: string;
  topics_covered?: string[];
  speech_guidance?: "on" | "off";
  gm_mode?: GmMode;
  injected?: GmInjectedToCharacter;
  model?: string;
  labels?: { themes?: string[]; topics?: string[]; intentions?: string[] };
  character_state_used?: StateLevels | null;
  character_state_applied?: Partial<Record<StateAxis, number>> | null;
  character_key?: string;
}
