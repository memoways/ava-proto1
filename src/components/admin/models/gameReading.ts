import { supabase } from "@/integrations/supabase/client";
import {
  getActiveEnvironment, readEnvironmentStorage, removeEnvironmentStorage, resolveSettingRows, writeEnvironmentStorage, type EnvironmentId,
} from "@/services/environmentContext";

export interface StoredRow { key: string; environment_id: EnvironmentId; value: Record<string, unknown> }

/** The rows of these keys as the database holds them. A refusal is thrown, never replaced by the copy of this browser. */
export async function readStoredRows(keys: readonly string[], requested: EnvironmentId = getActiveEnvironment()): Promise<StoredRow[]> {
  const { data, error } = await supabase.from("admin_settings" as never).select("key,environment_id,value").in("key", [...keys])
    .in("environment_id", requested === "prod" ? ["prod"] : [requested, "prod"]);
  if (error || !Array.isArray(data)) throw new Error(error?.message ?? "lecture incomplète");
  return (data as StoredRow[]).filter(({ key }) => keys.includes(key));
}

/** Own row laid on the one of production, without the defaults of the code. */
export const storedObject = (rows: readonly StoredRow[], key: string, requested: EnvironmentId = getActiveEnvironment()): Record<string, unknown> =>
  resolveSettingRows<Record<string, unknown>>(rows.filter((row) => row.key === key), requested, {});

/**
 * What the game understands of a stored object: missing fields, limits and replaced values included. Its readers work on
 * the copy of this browser, so the object takes its place for the time of the reading. Nothing else runs in between.
 */
export function readAsGame<T>(key: string, stored: Record<string, unknown>, read: () => T): T {
  const kept = readEnvironmentStorage(key);
  writeEnvironmentStorage(key, JSON.stringify(stored));
  try {
    return structuredClone(read());
  } finally {
    if (kept === null) removeEnvironmentStorage(key);
    else writeEnvironmentStorage(key, kept);
  }
}
