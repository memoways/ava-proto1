/**
 * Frozen reference check (structural work S2, lot 3) — pure, read-only.
 *
 * Compares every `ava_*` setting, character profile, character sheet and published orchestration of each
 * environment with the SHA-256 reference of sandbox-ulrich frozen on 2026-12-08. The reference holds
 * fingerprints only (public repository): a difference is detected, the former value is not known here.
 *
 * Format and sources: docs/plan_configuration_commune.md (§ Lot 3).
 */
import { ENVIRONMENT_IDS, resolveSettingRows, type EnvironmentId } from "@/services/environmentContext";

export interface FrozenReference {
  environment: string;
  taken_at: string;
  admin_settings: Record<string, { source: string; fields: Record<string, string> }>;
  character_runtime_profiles: Record<string, Record<string, string>>;
  character_prompts: Record<string, Record<string, string>>;
  orchestration: { version_number: number; config: Record<string, string>; prompt: string };
}

export interface ReferenceInput {
  settings: ReadonlyArray<{ key: string; environment_id: string; value: unknown }>;
  profiles: ReadonlyArray<Record<string, unknown>>;
  prompts: ReadonlyArray<Record<string, unknown>>;
  versions: ReadonlyArray<{ environment_id: string; version_number: number; config: unknown; prompt?: unknown }>;
  characters: ReadonlyArray<{ id: string; name: string }>;
}

/**
 * same: matches the reference (absent on both sides included); differs: another value; missing: the
 * reference has the field, the environment does not; extra: the environment has a field the reference lacks.
 */
export type ReferenceStatus = "same" | "differs" | "missing" | "extra";

export interface ReferenceCell {
  environmentId: EnvironmentId;
  status: ReferenceStatus;
  display: string;
  /** Sheets only: the environment has no copy and plays the production one. */
  inherited: boolean;
}

export interface ReferenceRow {
  path: string;
  /** Decided by Ulrich (2026-12-08): each environment keeps its own value. Never an anomaly. */
  exception: boolean;
  cells: ReferenceCell[];
}

export interface ReferenceGroup {
  id: string;
  title: string;
  rows: ReferenceRow[];
}

export interface ReferenceReport {
  takenAt: string;
  groups: ReferenceGroup[];
  fieldCount: number;
  environments: Array<{ environmentId: EnvironmentId; anomalies: number; exceptions: number }>;
}

/** Bookkeeping `ava_*` rows that are histories, not settings. */
export const EXCLUDED_SETTING_KEYS = ["ava_video_sync_history"] as const;

const BOOKKEEPING_COLUMNS = new Set(["id", "environment_id", "created_at", "updated_at", "character_id", "characters"]);

export function isReferenceException(groupId: string, path: string): boolean {
  if (groupId.startsWith("profile:")) return path === "state_profile";
  if (groupId === "setting:ava_questionnaire_questions") return path === "complementary" || path.startsWith("complementary.");
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** JSON with sorted keys and no spaces — the format the reference fingerprints were taken from. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().filter((key) => value[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

export async function fingerprint(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalJson(value)));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Leaf fields by dotted path. Arrays and empty objects are leaves. */
export function flattenLeaves(value: unknown, prefix = "", out: Map<string, unknown> = new Map()): Map<string, unknown> {
  if (isRecord(value) && Object.keys(value).length > 0) {
    for (const [key, child] of Object.entries(value)) flattenLeaves(child, prefix ? `${prefix}.${key}` : key, out);
  } else if (prefix) {
    out.set(prefix, value);
  }
  return out;
}

/** The portrait link carries a signed token that changes at every upload: the file path is compared. */
function comparable(column: string, value: unknown): unknown {
  return column === "portrait_url" && typeof value === "string" ? value.split("?")[0] : value;
}

const MAX_DISPLAY = 60;

function displayValue(value: unknown, hash: string): string {
  if (value === null) return "(nul)";
  if (typeof value === "boolean") return value ? "oui" : "non";
  const text = typeof value === "string" ? value : canonicalJson(value);
  if (text === "") return "(vide)";
  if (text.length <= MAX_DISPLAY) return text;
  // The short fingerprint tells two long texts with the same beginning apart.
  return `${text.slice(0, 40)}… (${text.length} signes, #${hash.slice(0, 8)})`;
}

interface EnvironmentLeaves {
  leaves: Map<string, unknown>;
  inherited?: boolean;
}

async function buildGroup(
  id: string,
  title: string,
  expected: Record<string, string>,
  byEnvironment: Map<EnvironmentId, EnvironmentLeaves>,
): Promise<ReferenceGroup> {
  const paths = new Set(Object.keys(expected));
  for (const { leaves } of byEnvironment.values()) for (const path of leaves.keys()) paths.add(path);

  const rows = await Promise.all([...paths].sort().map(async (path): Promise<ReferenceRow> => ({
    path,
    exception: isReferenceException(id, path),
    cells: await Promise.all(ENVIRONMENT_IDS.map(async (environmentId): Promise<ReferenceCell> => {
      const entry = byEnvironment.get(environmentId);
      const present = entry?.leaves.has(path) ?? false;
      const wanted = Object.prototype.hasOwnProperty.call(expected, path) ? expected[path] : undefined;
      const value = present ? entry!.leaves.get(path) : undefined;
      const hash = present ? await fingerprint(value) : undefined;
      const status: ReferenceStatus = hash === wanted ? "same" : !present ? "missing" : wanted === undefined ? "extra" : "differs";
      return { environmentId, status, display: present ? displayValue(value, hash!) : "absent", inherited: !!entry?.inherited };
    })),
  })));

  return { id, title, rows };
}

function perEnvironment(read: (environmentId: EnvironmentId) => EnvironmentLeaves): Map<EnvironmentId, EnvironmentLeaves> {
  return new Map(ENVIRONMENT_IDS.map((environmentId) => [environmentId, read(environmentId)]));
}

function columns(row: Record<string, unknown> | undefined): Map<string, unknown> {
  return new Map(
    Object.entries(row ?? {})
      .filter(([column]) => !BOOKKEEPING_COLUMNS.has(column))
      .map(([column, value]) => [column, comparable(column, value)]),
  );
}

function settingGroups(input: ReferenceInput, reference: FrozenReference): Promise<ReferenceGroup>[] {
  const excluded = new Set<string>(EXCLUDED_SETTING_KEYS);
  const rows = input.settings.filter((row) => row.key.startsWith("ava_") && !excluded.has(row.key));
  const keys = [...new Set([...Object.keys(reference.admin_settings), ...rows.map((row) => row.key)])].sort();
  return keys.map((key) => {
    const keyRows = rows.filter((row) => row.key === key);
    return buildGroup(`setting:${key}`, key, reference.admin_settings[key]?.fields ?? {}, perEnvironment((environmentId) => {
      // Same rule as the app: production ← sandbox, top-level field by field, no code default here.
      const objects = keyRows.filter((row) => isRecord(row.value)) as unknown as Array<{ environment_id: EnvironmentId; value: Record<string, unknown> }>;
      const resolved = resolveSettingRows(objects, environmentId, {} as Record<string, unknown>);
      const leaves = flattenLeaves(resolved);
      if (leaves.size === 0) {
        const scalar = keyRows.find((row) => row.environment_id === environmentId) ?? keyRows.find((row) => row.environment_id === "prod");
        if (scalar && !isRecord(scalar.value)) leaves.set("(valeur)", scalar.value);
      }
      return { leaves };
    }));
  });
}

function profileGroups(input: ReferenceInput, reference: FrozenReference): Promise<ReferenceGroup>[] {
  const keys = [...new Set([
    ...Object.keys(reference.character_runtime_profiles),
    ...input.profiles.map((row) => String(row.character_key)),
  ])].sort();
  return keys.map((key) => buildGroup(
    `profile:${key}`,
    `Personnage ${key}`,
    reference.character_runtime_profiles[key] ?? {},
    perEnvironment((environmentId) => ({
      leaves: columns(input.profiles.find((row) => row.environment_id === environmentId && row.character_key === key)),
    })),
  ));
}

function promptGroups(input: ReferenceInput, reference: FrozenReference): Promise<ReferenceGroup>[] {
  const ids = [...new Set([
    ...Object.keys(reference.character_prompts),
    ...input.prompts.map((row) => String(row.character_id)),
  ])].sort();
  const name = (id: string) => input.characters.find((character) => character.id === id)?.name ?? id.slice(0, 8);
  return ids.map((id) => buildGroup(
    `prompt:${id}`,
    `Fiche ${name(id)}`,
    reference.character_prompts[id] ?? {},
    perEnvironment((environmentId) => {
      const rows = input.prompts.filter((row) => row.character_id === id);
      const own = rows.find((row) => row.environment_id === environmentId);
      // Same rule as the call: the environment's whole copy, otherwise the production one.
      const row = own ?? rows.find((candidate) => candidate.environment_id === "prod");
      return { leaves: columns(row), inherited: !own && !!row };
    }),
  ));
}

function orchestrationGroup(input: ReferenceInput, reference: FrozenReference): Promise<ReferenceGroup> {
  const expected: Record<string, string> = { prompt: reference.orchestration.prompt };
  for (const [path, hash] of Object.entries(reference.orchestration.config)) expected[`config.${path}`] = hash;
  return buildGroup("orchestration", "Orchestration publiée", expected, perEnvironment((environmentId) => {
    const version = input.versions
      .filter((candidate) => candidate.environment_id === environmentId)
      .sort((a, b) => b.version_number - a.version_number)[0];
    if (!version) return { leaves: new Map() };
    const leaves = flattenLeaves(version.config, "config");
    leaves.set("prompt", version.prompt);
    return { leaves };
  }));
}

export async function compareWithReference(input: ReferenceInput, reference: FrozenReference): Promise<ReferenceReport> {
  const groups = await Promise.all([
    ...settingGroups(input, reference),
    ...profileGroups(input, reference),
    ...promptGroups(input, reference),
    orchestrationGroup(input, reference),
  ]);
  const environments = ENVIRONMENT_IDS.map((environmentId) => {
    let anomalies = 0;
    let exceptions = 0;
    for (const group of groups) {
      for (const row of group.rows) {
        if (!row.cells.some((cell) => cell.environmentId === environmentId && cell.status !== "same")) continue;
        if (row.exception) exceptions += 1;
        else anomalies += 1;
      }
    }
    return { environmentId, anomalies, exceptions };
  });
  return {
    takenAt: reference.taken_at,
    groups,
    fieldCount: groups.reduce((total, group) => total + group.rows.length, 0),
    environments,
  };
}

/** True when an environment's field (or any field under it) is off the reference, exceptions excluded. */
export function isOffReference(report: ReferenceReport, groupId: string, path: string, environmentId: EnvironmentId): boolean {
  const group = report.groups.find((candidate) => candidate.id === groupId);
  return !!group?.rows.some((row) =>
    !row.exception
    && (row.path === path || row.path.startsWith(`${path}.`))
    && row.cells.some((cell) => cell.environmentId === environmentId && cell.status !== "same"));
}
