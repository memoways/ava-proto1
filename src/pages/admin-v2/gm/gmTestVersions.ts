/** Versions of the Game Master for the tests of its three pages. */
import { normalizeDirectorConfig, type ExperienceOrchestrationVersion } from "@/services/experienceOrchestration";
import { TEST_ENVIRONMENT } from "@/test/adminPage";
import { applyFakeWrites, fakeTable, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { getDefaultGameplaySettings } from "@/services/settingsService";
import type { ExperienceDirectorConfig } from "@/types";

export const VERSIONS = "experience_orchestration_versions";
export const base = normalizeDirectorConfig(undefined);
export const withEditor = (patch: Partial<ExperienceDirectorConfig["editor"]>): ExperienceDirectorConfig => ({ ...base, editor: { ...base.editor, ...patch } });

export const version = (patch: Partial<ExperienceOrchestrationVersion> = {}): ExperienceOrchestrationVersion => ({
  id: "v15", version_number: 15, name: "Essai", status: "draft", prompt: "builtin://x", config: base, source_version_id: null,
  created_at: "2026-12-20T09:00:00Z", updated_at: "2026-12-20T10:00:00Z", published_at: null, archived_at: null, ...patch,
} as ExperienceOrchestrationVersion);
export const online = version({ id: "v14", version_number: 14, name: "Voix", status: "published", published_at: "2026-12-10T10:00:00Z" });

export function resetVersions(versions: ExperienceOrchestrationVersion[] = [version(), online]): void {
  localStorage.clear();
  resetFakeAdminClient([{ key: "ava_gameplay_settings", environment_id: TEST_ENVIRONMENT, value: getDefaultGameplaySettings() }]);
  setFakeTable(VERSIONS, versions.map((row) => ({ ...row, environment_id: TEST_ENVIRONMENT })));
  setFakeTable("sessions", [{ id: "s1", orchestration_version_id: "v14" }, { id: "s2", orchestration_version_id: "v14" }]);
  setFakeTable("character_runtime_profiles", [
    { character_key: "max", display_name: "Max", enabled: true, environment_id: TEST_ENVIRONMENT },
    { character_key: "emma", display_name: "Emma", enabled: true, environment_id: TEST_ENVIRONMENT },
    { character_key: "leo", display_name: "Léo", enabled: false, environment_id: TEST_ENVIRONMENT },
  ]);
  applyFakeWrites(VERSIONS, { id: "v16", version_number: 16, prompt: "", published_at: null, archived_at: null, created_at: "2026-12-24T09:00:00Z", updated_at: "2026-12-24T09:00:00Z" });
}
export const row = (id = "v15") => fakeTable(VERSIONS).find((item) => item.id === id) as unknown as ExperienceOrchestrationVersion;
/** Somebody else writes in the base while the page is open. */
export const elsewhere = (patch: Partial<ExperienceOrchestrationVersion>, id = "v15"): void =>
  setFakeTable(VERSIONS, fakeTable(VERSIONS).map((item) => (item.id === id ? { ...item, updated_at: "2026-12-24T11:00:00Z", ...patch } : item)));
