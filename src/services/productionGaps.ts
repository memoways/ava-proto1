/**
 * « Différent de la production », page by page of the new admin: every stored field of the settings of
 * a page, in this sandbox and in production. Reads only, on demand.
 *
 * The comparison screen (environmentComparison) follows a chosen list of fields; here nothing is
 * chosen: a field without a name on screen is shown under its technical name, never left out.
 */
import { supabase } from "@/integrations/supabase/client";
import { resolveSettingRows, type EnvironmentId } from "./environmentContext";
import { formatValue, stableStringify } from "./environmentComparison";
import { withEffectiveAvatarRows } from "./environmentVideoHealth";
import { defaultQuestionnaireQuestionsSettings, mergeQuestionnaireQuestionsSettings, type QuestionnaireQuestionsSettings } from "./settingsService";

/** One setting of the inventory: name on screen, stored object, field (`{…}` and `<…>` stand for any name). */
export type SettingSource = readonly [label: string, key: string, field: string];

export interface ProductionGap {
  /** Name on screen; null when no screen names this field. */
  label: string | null;
  /** Character, device, language or service the field belongs to. */
  of: string | null;
  key: string;
  path: string;
  here: string;
  production: string;
  /** Stored on one side only: the other follows the default of the game, maybe the same value. */
  stored: "both" | "here" | "production";
}

export interface GapRows {
  settings: ReadonlyArray<{ key: string; environment_id: string; value: unknown }>;
  profiles: ReadonlyArray<Record<string, unknown>>;
  prompts: ReadonlyArray<Record<string, unknown>>;
  versions: ReadonlyArray<{ environment_id: string; version_number: number; name?: unknown; config: unknown; prompt?: unknown }>;
  characters: ReadonlyArray<{ id: string; name: string }>;
}

export const PROFILES = "character_runtime_profiles";
export const PROMPTS = "character_prompts";
export const VERSIONS = "experience_orchestration_versions";
const TABLES: readonly string[] = [PROFILES, PROMPTS, VERSIONS];

/** Dates, identifiers and versions written by the application itself. */
const BOOKKEEPING = new Set(["id", "environment_id", "created_at", "updated_at", "updated_by", "character_id", "character_key", "characters"]);
const OWN_BOOKKEEPING: Record<string, string> = { ava_speech_performance: "version" };

/** A sandbox row is taken whole (or not at all) for these keys, as their readers do. */
const WHOLE_ROW = new Set(["concurrency_limits", "ava_character_sheet_compression"]);
/** Nothing comes from production for these keys: without a row of its own, the default of the game applies. */
const OWN_ROW_ONLY = new Set(["festival_budget", "incident_alerts", "ava_speech_performance"]);

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

type Leaves = Map<string, { path: readonly string[]; value: unknown }>;
function leavesOf(value: unknown, path: readonly string[] = [], out: Leaves = new Map()): Leaves {
  if (isRecord(value) && Object.keys(value).length > 0) for (const [name, field] of Object.entries(value)) leavesOf(field, [...path, name], out);
  else if (value !== undefined && !(isRecord(value) && path.length === 0)) out.set(JSON.stringify(path), { path, value });
  return out;
}

function settingValue(rows: GapRows["settings"], key: string, environment: EnvironmentId): unknown {
  const mine = rows.filter((row) => row.key === key);
  const own = mine.find((row) => row.environment_id === environment)?.value;
  const shared = mine.find((row) => row.environment_id === "prod")?.value;
  if (OWN_ROW_ONLY.has(key)) return own;
  if (WHOLE_ROW.has(key)) return own ?? shared;
  if (key === "ava_questionnaire_questions") {
    const base = mergeQuestionnaireQuestionsSettings(defaultQuestionnaireQuestionsSettings(), (shared ?? {}) as Partial<QuestionnaireQuestionsSettings>);
    return environment === "prod" ? base : mergeQuestionnaireQuestionsSettings(base, (own ?? {}) as Partial<QuestionnaireQuestionsSettings>);
  }
  if ((own ?? shared) !== undefined && !isRecord(own ?? shared)) return own ?? shared;
  return resolveSettingRows(mine as Array<{ environment_id: EnvironmentId; value: Record<string, unknown> }>, environment, {});
}

const columns = (row: Record<string, unknown> | undefined) => row && Object.fromEntries(Object.entries(row)
  .filter(([column]) => !BOOKKEEPING.has(column))
  // The portrait link carries a signed token that changes at every upload.
  .map(([column, value]) => [column, column === "portrait_url" && typeof value === "string" ? value.split("?")[0] : value]));

/** The objects stored under a key, one per character when the table has one row each. */
function stored(rows: GapRows, key: string, environment: EnvironmentId): Map<string | null, unknown> {
  if (key === PROFILES) {
    return new Map([...new Set(rows.profiles.map((row) => String(row.character_key)))].map((character) => [character,
      columns(rows.profiles.find((row) => row.character_key === character && row.environment_id === environment))]));
  }
  if (key === PROMPTS) {
    return new Map([...new Set(rows.prompts.map((row) => String(row.character_id)))].map((id) => {
      const of = (wanted: string) => rows.prompts.find((row) => row.character_id === id && row.environment_id === wanted);
      // Same rule as the call: the whole copy of the environment, otherwise the production one.
      return [rows.characters.find((character) => character.id === id)?.name ?? id.slice(0, 8), columns(of(environment) ?? of("prod"))];
    }));
  }
  if (key === VERSIONS) {
    const version = rows.versions.filter((row) => row.environment_id === environment).sort((a, b) => b.version_number - a.version_number)[0];
    return new Map([[null, version && { name: version.name, prompt: version.prompt, config: version.config }]]);
  }
  return new Map([[null, settingValue(rows.settings, key, environment)]]);
}

const ANY = /^[<{].*[>}]$/;
interface Pattern { label: string; steps: string[] }
const patterns = (sources: readonly SettingSource[], key: string): Pattern[] => sources.filter((source) => source[1] === key)
  .flatMap(([label, , field]) => field.split(", ").map((one) => ({ label, steps: one.replace(/\[\].*$/, "").split(".") })));

/** The setting a field belongs to: the closest one above it, else one it contains. */
function settingOf(path: readonly string[], known: readonly Pattern[]): Pattern | null {
  const along = ({ steps }: Pattern) => steps.slice(0, path.length).every((step, index) => ANY.test(step) || step === path[index]);
  const matching = known.filter(along);
  const above = matching.filter(({ steps }) => steps.length <= path.length).sort((a, b) => b.steps.length - a.steps.length);
  return above[0] ?? matching[0] ?? null;
}

const LONG = 90;
/** Two long texts are shown around their first difference, else they would look the same. */
function sides(here: unknown, production: unknown): [string, string] {
  const texts = [here, production].map(formatValue);
  if (texts.every((text) => text.length <= LONG)) return texts as [string, string];
  let at = 0;
  while (at < texts[0].length && texts[0][at] === texts[1][at]) at += 1;
  const from = Math.max(0, at - 30);
  return texts.map((text) => (text.length <= LONG ? text
    : `${from ? "… " : ""}${text.slice(from, from + LONG)}${from + LONG < text.length ? " …" : ""} (${text.length} signes)`)) as [string, string];
}

export const NOTHING_STORED = "rien d’enregistré";

/** Every stored field of these settings whose value is not the one of production. */
export function productionGaps(rows: GapRows, sources: readonly SettingSource[], environment: EnvironmentId): ProductionGap[] {
  const settings = withEffectiveAvatarRows(rows.settings as Parameters<typeof withEffectiveAvatarRows>[0]) as GapRows["settings"];
  const effective = { ...rows, settings };
  return [...new Set(sources.map((source) => source[1]))].flatMap((key) => {
    const known = patterns(sources, key);
    const [mine, theirs] = [stored(effective, key, environment), stored(effective, key, "prod")];
    return [...new Set([...mine.keys(), ...theirs.keys()])].flatMap((character) => {
      const [here, production] = [leavesOf(mine.get(character)), leavesOf(theirs.get(character))];
      return [...new Set([...here.keys(), ...production.keys()])].flatMap((id): ProductionGap[] => {
        const [a, b] = [here.get(id), production.get(id)];
        if (a && b && stableStringify(a.value) === stableStringify(b.value)) return [];
        const { path } = (a ?? b)!;
        if (path[0] === OWN_BOOKKEEPING[key]) return [];
        const setting = settingOf(path, known);
        const named = setting?.steps.flatMap((step, index) => (ANY.test(step) && path[index] ? [path[index]] : [])) ?? [];
        const [hereText, productionText] = a && b ? sides(a.value, b.value) : [a, b].map((side) => (side ? sides(side.value, "")[0] : NOTHING_STORED));
        return [{
          label: setting?.label ?? null,
          of: [...(character ? [character] : []), ...named].join(" · ") || null,
          key, path: path.join("."), here: hereText, production: productionText,
          stored: a && b ? "both" : a ? "here" : "production",
        }];
      });
    });
  });
}

/** Rows of the two environments. A refused or empty reading throws: it must never look like « no gap ». */
export async function readGapRows(keys: readonly string[], environment: EnvironmentId): Promise<GapRows> {
  const both = [environment, "prod"];
  const read = async <T,>(table: string, columnsRead: string, wanted: boolean, narrow?: (query: any) => any): Promise<T[]> => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!wanted) return [];
    const query = supabase.from(table as never).select(columnsRead);
    const { data, error } = await (narrow ? narrow(query) : query);
    if (error || !Array.isArray(data)) throw new Error(`Lecture impossible (${table}) : ${error?.message ?? "réponse incomplète"}`);
    if (data.length === 0) throw new Error(`Aucune ligne lue (${table}) : lecture bloquée par les droits, ou rien d’enregistré en production.`);
    return data as T[];
  };
  const settingKeys = keys.filter((key) => !TABLES.includes(key));
  const here = (query: any) => query.in("environment_id", both); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [settings, profiles, prompts, versions, characters] = await Promise.all([
    read<GapRows["settings"][number]>("admin_settings", "key,environment_id,value", settingKeys.length > 0, (query) => here(query).in("key", settingKeys)),
    read<Record<string, unknown>>(PROFILES, "*", keys.includes(PROFILES), here),
    read<Record<string, unknown>>(PROMPTS, "*", keys.includes(PROMPTS), here),
    read<GapRows["versions"][number]>(VERSIONS, "environment_id,version_number,name,config,prompt", keys.includes(VERSIONS), (query) => here(query).eq("status", "published")),
    read<GapRows["characters"][number]>("characters", "id,name", keys.includes(PROMPTS)),
  ]);
  return { settings, profiles, prompts, versions, characters };
}
