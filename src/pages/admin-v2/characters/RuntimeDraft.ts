import { linkWithIds } from "@/components/admin/characters/runtime/characterVideo";
import { clampWindow } from "@/components/admin/characters/runtime/temperChoices";
import type { useCharacterActivation } from "@/components/admin/characters/runtime/useCharacterActivation";
import type { CharacterRuntime, CharacterView } from "@/components/admin/characters/runtime/useCharacterRuntime";
import type { SheetCompressionLevel } from "@/agents/sheetCompression";
import { normalizeStateProfile, STATE_AXES, type CharacterStateProfile } from "@/services/characterState";
import { stableStringify } from "@/services/environmentComparison";
import type { CharacterRuntimeProfile } from "@/services/experienceOrchestration";
import type { CharacterVideoChoice } from "@/services/streamingAvatar/settings";
import type { CharacterPacing } from "@/services/tts/speechPerformanceSettings";

export type Activation = ReturnType<typeof useCharacterActivation>;

const PROFILE_FIELDS = ["opening_line", "portrait_url", "rugosite", "qualitative_tests_validated", "knowledge_isolation_validated"] as const;

/** What the page edits of one character, wherever each part is saved. */
export interface CharacterDraft extends Pick<CharacterRuntimeProfile, typeof PROFILE_FIELDS[number] | "tts_provider"> {
  enabled: boolean;
  state: CharacterStateProfile | null;
  video: CharacterVideoChoice;
  temper: CharacterPacing | null;
  sheet: SheetCompressionLevel;
}
export type RuntimeDraft = Record<string, CharacterDraft>;
export interface CharacterEntry { profile: CharacterRuntimeProfile; view: CharacterView }

const same = (a: unknown, b: unknown) => stableStringify(a ?? null) === stableStringify(b ?? null);
const filled = <T extends object>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, field]) => field !== null && field !== undefined && field !== "")) as T;

/** Every field present, « vide » included, so that each change has its own line; the names stay as typed until they are saved. */
export function shownState(raw: unknown): CharacterStateProfile | null {
  const state = normalizeStateProfile(raw);
  const typed = (raw as Partial<CharacterStateProfile> | null)?.labels;
  return state && {
    ...state, livedTexts: state.livedTexts === true,
    labels: Object.fromEntries(STATE_AXES.map((axis) => [axis, typeof typed?.[axis] === "string" ? typed[axis].slice(0, 24) : ""])),
  };
}

const fromProfile = (profile: CharacterRuntimeProfile) => ({
  opening_line: profile.opening_line, portrait_url: profile.portrait_url, tts_provider: profile.tts_provider, rugosite: profile.rugosite ?? 0,
  qualitative_tests_validated: profile.qualitative_tests_validated, knowledge_isolation_validated: profile.knowledge_isolation_validated,
  state: shownState(profile.state_profile),
});

/** What the players get now: neither the switch on screen, nor the row of the profile, read before the last save. */
export const isLive = (activation: Activation, profile: CharacterRuntimeProfile) => activation.savedActivation[profile.id] ?? profile.enabled;

/** The drafts of the shared hooks as one object, on screen and as saved. */
export function runtimeDrafts(entries: readonly CharacterEntry[], activation: Activation): { value: RuntimeDraft; saved: RuntimeDraft } {
  const value: RuntimeDraft = {};
  const saved: RuntimeDraft = {};
  for (const { profile, view } of entries) {
    const key = profile.character_key;
    const current = activation.profiles.find(({ id }) => id === profile.id);
    value[key] = { ...fromProfile(profile), enabled: current?.enabled ?? profile.enabled, video: view.videoChoice, temper: view.temper, sheet: view.level };
    saved[key] = { ...fromProfile(view.saved ?? profile), enabled: isLive(activation, profile), video: view.savedVideo, temper: view.savedTemper, sheet: view.savedLevel };
  }
  return { value, saved };
}

/** Sends each changed part back to the hook that keeps it. A part put back to its saved value stops being a draft. */
export function putRuntimeDraft(next: RuntimeDraft, { value, saved }: ReturnType<typeof runtimeDrafts>, entries: readonly CharacterEntry[], runtime: CharacterRuntime, activation: Activation): void {
  for (const { profile, view } of entries) {
    const key = profile.character_key;
    const [now, before, wanted] = [value[key], saved[key], next[key]];
    const stored = view.saved ?? profile;
    const patch: Partial<CharacterRuntimeProfile> = {};
    for (const field of PROFILE_FIELDS) {
      const asked = wanted[field] === "" ? null : wanted[field];
      if (!same(asked, now[field])) Object.assign(patch, { [field]: same(asked, before[field]) ? stored[field] : asked });
    }
    if (!same(wanted.state, now.state)) {
      const state = shownState(wanted.state);
      patch.state_profile = same(state, before.state) ? stored.state_profile : state;
    }
    if (wanted.tts_provider !== now.tts_provider) {
      if (wanted.tts_provider === before.tts_provider) Object.assign(patch, { tts_provider: stored.tts_provider, tts_voice_id: stored.tts_voice_id });
      else runtime.chooseProvider(profile, wanted.tts_provider);
    }
    if (Object.keys(patch).length > 0) runtime.patchProfile(profile.id, patch);

    if (!same(wanted.video, now.video)) {
      const link = wanted.video.link && filled(wanted.video.link);
      if (link?.provider === "nuance" && link.expressiveness !== undefined) link.expressiveness = Math.min(2, Math.max(0, link.expressiveness));
      const choice = { link: linkWithIds(runtime.avatarSettings, key, link), tavus: filled(wanted.video.tavus) };
      runtime.setVideoDraft(key, same(choice, before.video) ? null : choice);
    }
    if (wanted.temper && !same(wanted.temper, now.temper)) {
      const temper = { ...wanted.temper, window: clampWindow(wanted.temper.window) };
      runtime.setTemperDraft(key, same(temper, before.temper) ? null : temper);
    }
    if (wanted.sheet !== now.sheet) runtime.setSheetDraft(key, wanted.sheet === before.sheet ? null : wanted.sheet);
    const switched = activation.profiles.find(({ id }) => id === profile.id);
    if (switched && wanted.enabled !== now.enabled) void activation.setEnabled(switched, wanted.enabled);
  }
}
