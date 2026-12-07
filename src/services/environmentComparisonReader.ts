/**
 * Read-only loader for the environment comparison (S2 lot 1): one SELECT on admin_settings for the compared
 * keys of the five environments, one SELECT on the published orchestration versions. Never writes.
 * Admin members read every environment (RLS « Members read all settings » / « Named members full access »);
 * anyone else gets zero rows without an error, which the screen reports through `unreadableEnvironments`.
 */
import { supabase } from "@/integrations/supabase/client";
import { ENVIRONMENT_IDS } from "@/services/environmentContext";
import {
  compareEnvironments,
  comparedFields,
  comparedSettingKeys,
  type EnvironmentComparison,
  type PublishedVersionInput,
  type SettingRowInput,
} from "@/services/environmentComparison";

export interface EnvironmentComparisonRead {
  comparison: EnvironmentComparison;
  readAt: string;
  /** Latest settings change among the rows read. */
  latestUpdate: string | null;
}

export async function readEnvironmentComparison(): Promise<EnvironmentComparisonRead> {
  const fields = comparedFields();
  const environments = [...ENVIRONMENT_IDS];
  const [settings, versions] = await Promise.all([
    supabase
      .from("admin_settings" as never)
      .select("key,environment_id,value,updated_at")
      .in("key", comparedSettingKeys(fields))
      .in("environment_id", environments),
    supabase
      .from("experience_orchestration_versions" as never)
      .select("environment_id,version_number,config,published_at")
      .eq("status", "published")
      .in("environment_id", environments),
  ]);
  if (settings.error) throw new Error(`admin_settings: ${settings.error.message}`);
  if (versions.error) throw new Error(`experience_orchestration_versions: ${versions.error.message}`);
  const rows = (settings.data ?? []) as unknown as SettingRowInput[];
  const published = (versions.data ?? []) as unknown as PublishedVersionInput[];
  const latestUpdate = rows.reduce<string | null>(
    (latest, row) => (row.updated_at && (!latest || row.updated_at > latest) ? row.updated_at : latest),
    null,
  );
  return {
    comparison: compareEnvironments(rows, published, { fields, environments }),
    readAt: new Date().toISOString(),
    latestUpdate,
  };
}
