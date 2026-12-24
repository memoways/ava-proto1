import { EXPERIENCE_DIRECTOR_SYSTEM_PROMPT } from "@/agents/gameMasterPRD4";
import { supabase } from "@/integrations/supabase/client";
import { applySettingChanges, type SettingChange } from "@/services/adminSettingsRow";
import {
  listOrchestrationVersions, normalizeDirectorConfig, updateOrchestrationDraft, type ExperienceOrchestrationVersion,
} from "@/services/experienceOrchestration";
import { normalizeExperienceFrameConfig } from "@/services/experienceFrame";
import { buildExperienceDirectorPrompt } from "@/services/gameMasterPromptBuilder";
import type { ExperienceDirectorConfig } from "@/types";

/** What a draft version lets the admin change. */
export interface GmDraft {
  name: string;
  config: ExperienceDirectorConfig;
}

export const gmDraftOf = (version: Pick<ExperienceOrchestrationVersion, "name" | "config">): GmDraft =>
  ({ name: version.name, config: normalizeDirectorConfig(version.config) });

export const draftPrompt = (config: ExperienceDirectorConfig): string => buildExperienceDirectorPrompt(EXPERIENCE_DIRECTOR_SYSTEM_PROMPT, config);

/** Characters of all the texts of a version. */
export function gmTextLength({ editor, ...config }: ExperienceDirectorConfig): number {
  const frame = normalizeExperienceFrameConfig(config.frame);
  return [frame.frameText, frame.callPresentText, frame.exposureSeen, frame.exposureUnseen, frame.postureNotes,
    editor.projectContext, editor.openQuestions.join("\n"), editor.customInstructions]
    .reduce((total, text) => total + text.length, 0);
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const stable = (value: unknown): string => JSON.stringify(value ?? null, (_key, item) => (isRecord(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))) : item));
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
const at = (value: unknown, path: readonly string[]) => path.reduce<unknown>((current, step) => (isRecord(current) ? current[step] : undefined), value);

/** Fields of a draft that differ; a list counts as one field. */
export function gmDraftChanges(before: unknown, after: unknown, path: readonly string[] = []): SettingChange[] {
  if (isRecord(before) && isRecord(after)) {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((name) => gmDraftChanges(before[name], after[name], [...path, name]));
  }
  return same(before, after) ? [] : [{ path, value: after }];
}

export const gmDay = (iso: string | null | undefined): string => (iso
  ? new Date(iso).toLocaleString("fr-CH", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "date inconnue");

/** Somebody else changed the same field: nothing was written, `version` is what the base holds now. */
export class GmDraftConflict extends Error {
  constructor(message: string, readonly version: ExperienceOrchestrationVersion, readonly changes: SettingChange[]) { super(message); }
}

/** Sent, but what the base holds could not be checked. */
export class GmSaveUnconfirmed extends Error {}

export async function readGmVersion(id: string): Promise<ExperienceOrchestrationVersion> {
  const found = (await listOrchestrationVersions()).find((version) => version.id === id);
  if (!found) throw new Error("cette version n’existe plus dans cet environnement. Actualisez la page.");
  return found;
}

/** Throws when the version is no longer the draft the person was looking at. */
export function assertGmDraft(version: ExperienceOrchestrationVersion): void {
  if (version.status === "draft") return;
  const [word, date] = version.status === "published" ? ["publiée", version.published_at] : ["archivée", version.archived_at];
  throw new Error(`la version ${version.version_number} a été ${word} entre-temps (${gmDay(date ?? version.updated_at)}) et ne se modifie plus. Gardez une copie de vos textes, actualisez, puis créez un nouveau brouillon.`);
}

/**
 * Saves the fields changed here onto the version as it is now in the base: what another page or a
 * colleague saved meanwhile stays. Returns the version read back.
 */
export async function saveGmDraftChanges(id: string, saved: GmDraft, next: GmDraft, nameOf: (path: readonly string[]) => string): Promise<ExperienceOrchestrationVersion> {
  const changes = gmDraftChanges(saved, gmDraftOf(next));
  const fresh = await readGmVersion(id);
  assertGmDraft(fresh);
  if (changes.length === 0) return fresh;
  const base = gmDraftOf(fresh);
  const theirs = changes.filter(({ path, value }) => !same(at(base, path), at(saved, path)) && !same(at(base, path), value));
  if (theirs.length > 0) {
    throw new GmDraftConflict(
      `quelqu’un d’autre a changé entre-temps (${gmDay(fresh.updated_at)}) : ${theirs.map(({ path }) => `« ${nameOf(path)} »`).join(", ")}. Votre saisie est gardée : comparez dans la barre du bas, puis enregistrez de nouveau pour la garder.`,
      fresh, changes,
    );
  }
  const { name, config } = applySettingChanges(base, changes);
  await updateOrchestrationDraft(id, { name, prompt: draftPrompt(config), config });
  const after = await readGmVersion(id).catch(() => { throw new GmSaveUnconfirmed("Enregistrement envoyé, mais la relecture a échoué. Actualisez avant de continuer."); });
  // The service filters on the draft status and says nothing when no row matched.
  if (changes.some(({ path, value }) => !same(at(gmDraftOf(after), path), value))) {
    assertGmDraft(after);
    throw new Error("la base n’a pas gardé ces changements. Actualisez avant de continuer.");
  }
  return after;
}

/** Games pinned to each version. Counted by the base: a list of rows stops at its page size. */
export async function countGmSessions(ids: readonly string[]): Promise<Record<string, number>> {
  const counts = await Promise.all(ids.map(async (id) => {
    const { count, error } = await supabase.from("sessions").select("id", { count: "exact", head: true }).eq("orchestration_version_id", id);
    if (error || count === null) throw new Error(error?.message ?? "nombre de parties non lu");
    return [id, count] as const;
  }));
  return Object.fromEntries(counts);
}
