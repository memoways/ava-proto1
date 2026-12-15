/**
 * Read-only loader for the environment comparison (S2): SELECTs on admin_settings (every `ava_*` key of the
 * five environments), the published orchestration versions, the character profiles and sheets, the two guards that can
 * send a call to voice, and the latest calls. Never writes.
 * Admin members read every environment (RLS « Members read all settings » / « Named members full access »);
 * anyone else gets zero rows without an error, which the screen reports through `unreadableEnvironments`.
 */
import { supabase } from "@/integrations/supabase/client";
import { CALL_VIDEO_EVENT, parseCallVideoEvent, type CallVideoEvent } from "@/services/callVideoRecord";
import { ENVIRONMENT_IDS, type EnvironmentId } from "@/services/environmentContext";
import {
  compareEnvironments,
  comparedFields,
  type EnvironmentComparison,
  type PublishedVersionInput,
  type SettingRowInput,
} from "@/services/environmentComparison";
import {
  compareWithReference,
  EXCLUDED_SETTING_KEYS,
  REFERENCE_ENVIRONMENT,
  referenceFromEnvironment,
  type ReferenceInput,
  type ReferenceReport,
} from "@/services/environmentReference";
import {
  allVideoWarnings,
  VIDEO_GUARD_KEYS,
  withEffectiveAvatarRows,
  type RecordedCall,
  type VideoWarning,
} from "@/services/environmentVideoHealth";

const CALLS_PER_ENVIRONMENT = 8;

export interface EnvironmentComparisonRead {
  comparison: EnvironmentComparison;
  /** Every field against sandbox-ulrich as it is now. */
  reference: ReferenceReport;
  videoWarnings: Array<{ environmentId: EnvironmentId; warnings: VideoWarning[] }>;
  /** Latest calls of each environment, newest first. */
  recentCalls: Array<{ environmentId: EnvironmentId; calls: RecordedCall[] }>;
  /** Tables read as empty: either nothing is stored, or the read is blocked. */
  emptyTables: string[];
  readAt: string;
  /** Latest settings change among the rows read. */
  latestUpdate: string | null;
}

async function readRecentCalls(environmentId: EnvironmentId): Promise<{ environmentId: EnvironmentId; calls: RecordedCall[] }> {
  const { data, error } = await supabase
    .from("sessions")
    .select("id, environment_id, started_at, active_character, output_mode, streaming_avatar_provider, streaming_avatar_session_id, streaming_avatar_first_frame_ms, streaming_avatar_fallback_reason")
    .eq("environment_id", environmentId)
    .order("started_at", { ascending: false })
    .limit(CALLS_PER_ENVIRONMENT);
  if (error) throw new Error(`sessions: ${error.message}`);
  const calls = (data ?? []) as unknown as RecordedCall[];
  if (calls.length === 0) return { environmentId, calls };
  const events = await supabase
    .from("experience_events" as never)
    .select("session_id, character_key, payload, created_at")
    .eq("event_type", CALL_VIDEO_EVENT)
    .in("session_id", calls.map((call) => call.id))
    .order("created_at", { ascending: true });
  if (events.error) throw new Error(`experience_events: ${events.error.message}`);
  const bySession = new Map<string, CallVideoEvent[]>();
  for (const row of (events.data ?? []) as unknown as Array<{ session_id: string; character_key: unknown; payload: unknown }>) {
    const event = parseCallVideoEvent(row);
    if (event) bySession.set(row.session_id, [...(bySession.get(row.session_id) ?? []), event]);
  }
  return { environmentId, calls: calls.map((call) => ({ ...call, calls: bySession.get(call.id) ?? [] })) };
}

export async function readEnvironmentComparison(): Promise<EnvironmentComparisonRead> {
  const fields = comparedFields();
  const environments = [...ENVIRONMENT_IDS];
  const [settings, versions, profiles, prompts, characters, guards, recentCalls] = await Promise.all([
    supabase
      .from("admin_settings" as never)
      .select("key,environment_id,value,updated_at")
      // `_` is a LIKE wildcard: escaped so only `ava_` keys match (backups and billing are never read).
      .like("key", "ava\\_%")
      .not("key", "in", `(${EXCLUDED_SETTING_KEYS.join(",")})`)
      .in("environment_id", environments),
    supabase
      .from("experience_orchestration_versions" as never)
      .select("environment_id,version_number,config,prompt,published_at")
      .eq("status", "published")
      .in("environment_id", environments),
    supabase.from("character_runtime_profiles" as never).select("*").in("environment_id", environments),
    supabase.from("character_prompts" as never).select("*").in("environment_id", environments),
    supabase.from("characters" as never).select("id,name"),
    supabase
      .from("admin_settings" as never)
      .select("key,environment_id,value")
      .in("key", [...VIDEO_GUARD_KEYS])
      .in("environment_id", environments),
    Promise.all(environments.map(readRecentCalls)),
  ]);
  if (settings.error) throw new Error(`admin_settings: ${settings.error.message}`);
  if (versions.error) throw new Error(`experience_orchestration_versions: ${versions.error.message}`);
  if (profiles.error) throw new Error(`character_runtime_profiles: ${profiles.error.message}`);
  if (prompts.error) throw new Error(`character_prompts: ${prompts.error.message}`);
  if (characters.error) throw new Error(`characters: ${characters.error.message}`);
  if (guards.error) throw new Error(`admin_settings: ${guards.error.message}`);
  const stored = (settings.data ?? []) as unknown as SettingRowInput[];
  const rows = withEffectiveAvatarRows(stored);
  const published = (versions.data ?? []) as unknown as Array<PublishedVersionInput & { prompt?: string }>;
  const input: ReferenceInput = {
    settings: rows,
    versions: published,
    profiles: (profiles.data ?? []) as unknown as ReferenceInput["profiles"],
    prompts: (prompts.data ?? []) as unknown as ReferenceInput["prompts"],
    characters: (characters.data ?? []) as unknown as ReferenceInput["characters"],
  };
  const latestUpdate = rows.reduce<string | null>(
    (latest, row) => (row.updated_at && (!latest || row.updated_at > latest) ? row.updated_at : latest),
    null,
  );
  const readAt = new Date().toISOString();
  return {
    comparison: compareEnvironments(rows, published, { fields, environments }),
    reference: await compareWithReference(input, await referenceFromEnvironment(input, REFERENCE_ENVIRONMENT, readAt)),
    videoWarnings: allVideoWarnings({
      settings: [...stored, ...((guards.data ?? []) as unknown as SettingRowInput[])],
      profiles: input.profiles,
      versions: published,
    }),
    recentCalls,
    emptyTables: [
      ...(input.profiles.length === 0 ? ["profils des personnages"] : []),
      ...(input.prompts.length === 0 ? ["fiches des personnages"] : []),
    ],
    readAt,
    latestUpdate,
  };
}
