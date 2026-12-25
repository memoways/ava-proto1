import { examplesBlock, type ReferenceRow } from "@/agents/referenceLines";
import { supabase } from "@/integrations/supabase/client";
import { getActiveEnvironment, loadEnvironmentSetting, readEnvironmentStorage, saveEnvironmentSetting } from "@/services/environmentContext";
import { authenticatedFunctionFetch } from "@/services/gameAuth";
import { DEFAULT_LOCALE, type Locale } from "@/services/locale/locales";
import { trackEvent } from "@/services/posthogService";

/**
 * Reference lines, lot 4 — the examples shown to the character, off by default everywhere. Read once while the call
 * is prepared, never awaited. Off, another language, no line or a failed read: the character gets today's prompt.
 */
export const REFERENCE_LINES_KEY = "ava_reference_lines";

export interface ReferenceLinesSettings {
  /** Si true, les répliques de référence de cet environnement sont montrées au personnage (français seulement). */
  enabled: boolean;
}

export const referenceLinesDefaults: ReferenceLinesSettings = { enabled: false };

export const normalizeReferenceLinesSettings = (value: unknown): ReferenceLinesSettings =>
  ({ enabled: (value as Partial<ReferenceLinesSettings> | null | undefined)?.enabled === true });

/** Last copy loaded in this browser for the active environment (synchronous, for the call). */
export function getReferenceLinesSettings(): ReferenceLinesSettings {
  try {
    return normalizeReferenceLinesSettings(JSON.parse(readEnvironmentStorage(REFERENCE_LINES_KEY) ?? "null"));
  } catch {
    return referenceLinesDefaults;
  }
}

export const loadReferenceLinesSettings = async (): Promise<ReferenceLinesSettings> =>
  normalizeReferenceLinesSettings(await loadEnvironmentSetting(REFERENCE_LINES_KEY, referenceLinesDefaults));

export const saveReferenceLinesSettings = (value: ReferenceLinesSettings): Promise<void> =>
  saveEnvironmentSetting(REFERENCE_LINES_KEY, normalizeReferenceLinesSettings(value));

type CharacterKey = "max" | "emma";
const CHARACTERS: ReadonlyArray<[CharacterKey, ReferenceRow["character"]]> = [["max", "Max"], ["emma", "Emma"]];
/** The section of the prompt, per character. */
export type ReferenceBlocks = Partial<Record<CharacterKey, string>>;

interface StoredLine { character_key: string; question: string; reply: string; synced_at: string }

/** Lines of this environment only: a sandbox never borrows those of production. */
async function readLines(): Promise<StoredLine[]> {
  const { data, error } = await supabase.from("character_reference_lines")
    .select("character_key, question, reply, synced_at")
    .eq("environment_id", getActiveEnvironment())
    .order("sort_order").order("notion_page_id");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function referenceBlocks(lines: ReadonlyArray<Pick<StoredLine, "character_key" | "question" | "reply">>): ReferenceBlocks {
  return Object.fromEntries(CHARACTERS.flatMap(([key, character]) => {
    const rows = lines.filter((line) => line.character_key === key && line.reply.trim()).map(({ question, reply }) => ({ character, question, reply }));
    const block = rows.length ? examplesBlock(rows, character, "fixed", null) : null;
    return block ? [[key, block]] : [];
  }));
}

export async function loadReferenceBlocks(): Promise<ReferenceBlocks> {
  return referenceBlocks(await readLines());
}

/** Starts the reading for one call. The returned object is filled when the lines arrive; the call never waits for it. */
export function startReferenceBlocks(locale: Locale): ReferenceBlocks {
  const blocks: ReferenceBlocks = {};
  if (locale !== DEFAULT_LOCALE || !getReferenceLinesSettings().enabled) return blocks;
  const report = (reason: "empty" | "error", detail: string) => {
    console.warn(`[ReferenceLines] ${reason}: ${detail} — the character keeps the usual prompt`);
    trackEvent("reference_lines_unavailable", { reason, detail });
  };
  loadReferenceBlocks().then((found) => {
    Object.assign(blocks, found);
    const without = CHARACTERS.map(([key]) => key).filter((key) => !found[key]);
    if (without.length) report("empty", without.join(", "));
  }).catch((error) => report("error", error instanceof Error ? error.message : String(error)));
  return blocks;
}

export interface ReferenceLinesStatus { max: number; emma: number; syncedAt: string | null }

/** What the admin shows: how many lines are in place here, and since when. */
export async function loadReferenceLinesStatus(): Promise<ReferenceLinesStatus> {
  const lines = await readLines();
  const count = (key: CharacterKey) => lines.filter((line) => line.character_key === key).length;
  return { max: count("max"), emma: count("emma"), syncedAt: lines.map((line) => line.synced_at).sort().at(-1) ?? null };
}

export interface ReferenceSyncReport {
  lines: { max: number; emma: number };
  removed: number;
  held: Array<{ character: string; question: string }>;
  unticked: number;
  empty: number;
}

/** Notion → table, for the environment shown in the admin. */
export async function syncReferenceLines(): Promise<ReferenceSyncReport> {
  const response = await authenticatedFunctionFetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sync-reference-lines`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ environment_id: getActiveEnvironment() }),
  });
  const payload = await response.json().catch(() => ({})) as Partial<ReferenceSyncReport> & { error?: string };
  if (!response.ok || !payload.lines) throw new Error(payload.error || `synchronisation refusée (${response.status})`);
  return { lines: payload.lines, removed: payload.removed ?? 0, held: payload.held ?? [], unticked: payload.unticked ?? 0, empty: payload.empty ?? 0 };
}
