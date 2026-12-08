/**
 * Read-only loader for the environment comparison (S2): SELECTs on admin_settings (every `ava_*` key of the
 * five environments), the published orchestration versions, the character profiles and sheets. Never writes.
 * Admin members read every environment (RLS « Members read all settings » / « Named members full access »);
 * anyone else gets zero rows without an error, which the screen reports through `unreadableEnvironments`.
 */
import { supabase } from "@/integrations/supabase/client";
import { ENVIRONMENT_IDS } from "@/services/environmentContext";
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
  type FrozenReference,
  type ReferenceInput,
  type ReferenceReport,
} from "@/services/environmentReference";
import frozenReference from "../../docs/reference_environnements/sandbox_ulrich_20261208.json";

export interface EnvironmentComparisonRead {
  comparison: EnvironmentComparison;
  reference: ReferenceReport;
  /** Tables read as empty: either nothing is stored, or the read is blocked. */
  emptyTables: string[];
  readAt: string;
  /** Latest settings change among the rows read. */
  latestUpdate: string | null;
}

export async function readEnvironmentComparison(): Promise<EnvironmentComparisonRead> {
  const fields = comparedFields();
  const environments = [...ENVIRONMENT_IDS];
  const [settings, versions, profiles, prompts, characters] = await Promise.all([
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
  ]);
  if (settings.error) throw new Error(`admin_settings: ${settings.error.message}`);
  if (versions.error) throw new Error(`experience_orchestration_versions: ${versions.error.message}`);
  if (profiles.error) throw new Error(`character_runtime_profiles: ${profiles.error.message}`);
  if (prompts.error) throw new Error(`character_prompts: ${prompts.error.message}`);
  if (characters.error) throw new Error(`characters: ${characters.error.message}`);
  const rows = (settings.data ?? []) as unknown as SettingRowInput[];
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
  return {
    comparison: compareEnvironments(rows, published, { fields, environments }),
    reference: await compareWithReference(input, frozenReference as FrozenReference),
    emptyTables: [
      ...(input.profiles.length === 0 ? ["profils des personnages"] : []),
      ...(input.prompts.length === 0 ? ["fiches des personnages"] : []),
    ],
    readAt: new Date().toISOString(),
    latestUpdate,
  };
}
