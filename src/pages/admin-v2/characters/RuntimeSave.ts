import { toast } from "sonner";
import type { CharacterWriters } from "@/components/admin/characters/runtime/useCharacterRuntime";
import { profilePatch } from "@/components/admin/characters/runtime/characterProfile";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { changedFields } from "@/components/adminV2/settingForm";
import { supabase } from "@/integrations/supabase/client";
import { applySettingChanges, saveAdminSettingChanges, type SettingChange } from "@/services/adminSettingsRow";
import { SHEET_COMPRESSION_KEY } from "@/services/characterSheetCompression";
import { normalizeStateProfile } from "@/services/characterState";
import { getActiveEnvironment } from "@/services/environmentContext";
import {
  fetchCharacterAutoReadiness, listCharacterRuntimeProfiles, updateCharacterRuntimeProfile, type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";
import { VIDEO_ID_FIELDS } from "@/services/streamingAvatar/characterIds";
import { STREAMING_AVATAR_SETTINGS_KEY, type CharacterVideoChoice } from "@/services/streamingAvatar/settings";
import { loadCharacterVoicesFromDB, seedFromProfiles } from "@/services/tts/characterVoices";
import { readSavedSpeechPerformance, resolveCharacterPacing, SPEECH_PERFORMANCE_KEY, type SpeechPerformanceSettings } from "@/services/tts/speechPerformanceSettings";
import { checkSettingsReadable } from "../cockpit/cockpitReads";

/** The sheets and the memories: their loader counts zero when one of them is refused. */
export async function checkContentReadable(): Promise<true> {
  const answers = await Promise.all([
    supabase.from("character_prompts").select("character_id").limit(1),
    supabase.from("embeddings").select("id").limit(1),
  ]);
  const failed = answers.find(({ error }) => error)?.error;
  if (failed) throw new Error(failed.message);
  return true;
}

/** Everything the publication checks read: their own loader counts a refused table as something missing. */
export const checkGapsReadable = (profiles: readonly CharacterRuntimeProfile[]) => Promise.all([
  checkSettingsReadable(), checkContentReadable(), fetchCharacterAutoReadiness(profiles.map((profile) => profile.display_name)),
]);

/** The fields changed here, laid on what the database holds now: a colleague's other changes stay. */
const rebase = <T,>(fresh: T, next: T, saved: T): T => applySettingChanges(fresh, changedFields(saved, next));

const withState = (profile: CharacterRuntimeProfile): CharacterRuntimeProfile =>
  "state_profile" in profile ? { ...profile, state_profile: normalizeStateProfile(profile.state_profile) } : profile;

/** The IDs are kept in « Identifiants » and laid on the link at each read: they are never written from here. */
function withoutIds(link: CharacterVideoChoice["link"]): Record<string, unknown> | undefined {
  if (!link) return undefined;
  const ids: readonly string[] = link.provider === "none" ? [] : VIDEO_ID_FIELDS[link.provider];
  return Object.fromEntries(Object.entries(link).filter(([name]) => !ids.includes(name)));
}

function videoChanges(key: string, next: CharacterVideoChoice, saved: CharacterVideoChoice): SettingChange[] {
  const { faceId: _next, ...tavus } = next.tavus;
  const { faceId: _saved, ...savedTavus } = saved.tavus;
  const link = next.link?.provider === saved.link?.provider
    ? changedFields(withoutIds(saved.link), withoutIds(next.link), ["characterLinks", key])
    : [{ path: ["characterLinks", key], value: withoutIds(next.link) }];
  return [...link, ...changedFields(savedTavus, tavus, ["tavus", "characters", key])];
}

export const runtimeWriters: CharacterWriters = {
  profile: async (next, saved) => {
    await checkSettingsReadable();
    const rows = await listCharacterRuntimeProfiles();
    const fresh = rows.find((row) => row.id === next.id);
    if (!fresh) throw new Error("Profil introuvable dans cet environnement. Utilisez « Actualiser ».");
    const auto = await checkContentReadable()
      .then(() => fetchCharacterAutoReadiness([next.display_name]))
      .then((all) => all[next.display_name], () => null);
    const voices = seedFromProfiles(await loadCharacterVoicesFromDB(), rows);
    const patch = profilePatch(rebase(withState(fresh), withState(next), withState(saved)), auto ?? undefined, voices);
    // Checks that could not be read keep their saved answer: they are not « absent ».
    const written = auto ? patch : { ...patch, prompt_validated: fresh.prompt_validated, rag_validated: fresh.rag_validated };
    await updateCharacterRuntimeProfile(next.id, written);
    return { ...fresh, ...written } as CharacterRuntimeProfile;
  },
  video: async (key, next, saved) => {
    const changes = videoChanges(key, next, saved);
    if (changes.length > 0) await saveAdminSettingChanges(STREAMING_AVATAR_SETTINGS_KEY, changes);
  },
  sheet: async (key, level) => {
    await saveAdminSettingChanges(SHEET_COMPRESSION_KEY, [{ path: ["byCharacter", key], value: level }]);
  },
  temper: async (key, next, saved) => {
    const fresh = resolveCharacterPacing(await readSavedSpeechPerformance(getActiveEnvironment()), key);
    // The four rules together, as the current panel saves them.
    return (await saveAdminSettingChanges<SpeechPerformanceSettings>(SPEECH_PERFORMANCE_KEY, [{ path: ["pacing", key], value: rebase(fresh, next, saved) }])).value;
  },
};

/** The profile and its settings are separate writes: says which ones are already done. */
export function runtimeSaveFailed(error: unknown, done: readonly string[]): false {
  if (done.length === 0) return toastSaveError(error);
  const message = error instanceof Error ? error.message : (error as { message?: string } | null)?.message ?? String(error);
  toast.error(`Enregistrement incomplet. Déjà enregistré : ${done.join(", ")}. Le reste ne l’est pas : ${message}`, { duration: 12_000 });
  return false;
}
