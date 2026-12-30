import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useVoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import type { SheetCompressionLevel } from "@/agents/sheetCompression";
import { initialGreetingLines } from "@/services/characterConversationContinuity";
import { characterIdentifierStatus } from "@/services/characterIdentifiers";
import { readiness } from "@/services/characterReadiness";
import { AVA_CHARACTER_KEYS } from "@/services/characterRegistry";
import { settingCharacter } from "@/services/characterSettings";
import {
  getSheetCompressionSettings,
  loadSheetCompressionSettings,
  saveSheetCompressionLevel,
  sheetCompressionFor,
  type SheetCompressionSettings,
} from "@/services/characterSheetCompression";
import { getActiveEnvironment } from "@/services/environmentContext";
import {
  fetchCharacterAutoReadiness,
  listCharacterRuntimeProfiles,
  updateCharacterRuntimeProfile,
  uploadCharacterPortrait,
  type CharacterAutoReadiness,
  type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";
import {
  characterVideoChoice,
  getStreamingAvatarSettings,
  loadStreamingAvatarSettingsFromDB,
  saveCharacterVideoChoiceToDB,
  withCharacterVideoChoice,
  type CharacterVideoChoice,
} from "@/services/streamingAvatar/settings";
import { loadCharacterVoicesFromDB, seedFromProfiles, type CharacterVoiceCatalogue } from "@/services/tts/characterVoices";
import { readSavedSpeechPerformance, resolveCharacterPacing, saveSpeechPerformanceSettings, type CharacterPacing, type SpeechPerformanceSettings } from "@/services/tts/speechPerformanceSettings";
import { isVoiceCharacter, profilePatch, profileVoice } from "./characterProfile";

/** The four places a character is saved in. `saved` is always the version the draft started from. */
/** `profile` may answer the row as written: it becomes the saved value at once, even if a later part fails. */
export interface CharacterWriters {
  profile: (next: CharacterRuntimeProfile, saved: CharacterRuntimeProfile, context: {
    auto: CharacterAutoReadiness | undefined;
    voices: CharacterVoiceCatalogue;
  }) => Promise<CharacterRuntimeProfile | void>;
  video: (characterKey: string, next: CharacterVideoChoice, saved: CharacterVideoChoice) => Promise<void>;
  sheet: (characterKey: string, level: SheetCompressionLevel) => Promise<void>;
  temper: (characterKey: string, next: CharacterPacing, saved: CharacterPacing, speech: SpeechPerformanceSettings) => Promise<SpeechPerformanceSettings>;
}

const CURRENT_WRITERS: CharacterWriters = {
  profile: (next, _saved, { auto, voices }) => updateCharacterRuntimeProfile(next.id, profilePatch(next, auto, voices)),
  video: (characterKey, next) => saveCharacterVideoChoiceToDB(characterKey, next),
  sheet: async (characterKey, level) => { await saveSheetCompressionLevel(characterKey, level); },
  temper: (characterKey, next, _saved, speech) => saveSpeechPerformanceSettings(
    { ...speech, pacing: { ...speech.pacing, [characterKey]: next } }, speech, getActiveEnvironment(),
  ),
};

interface Options {
  /** Writers of the new admin; without them the four current functions, unchanged. */
  writers?: CharacterWriters;
  /** Says a failed save. `done`: what was already written before the failure. */
  saveFailed?: (error: unknown, done: readonly string[]) => false;
  onSaved?: () => void;
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));
const without = <T,>(drafts: Record<string, T>, key: string) => {
  const next = { ...drafts };
  delete next[key];
  return next;
};

/** Profiles, voice, temper, video and sheet of the characters: loading, one draft per character, saving. */
export function useCharacterRuntime({ writers, saveFailed = toastSaveError, onSaved }: Options = {}) {
  // Loads the experience settings (read-only) so the "Joué" summaries read the database values.
  useVoiceProfiles();
  const [profiles, setProfiles] = useState<CharacterRuntimeProfile[]>([]);
  /** Last values read from the database, to tell which character holds a draft. */
  const [savedProfiles, setSavedProfiles] = useState<CharacterRuntimeProfile[]>([]);
  const [autoReadiness, setAutoReadiness] = useState<Record<string, CharacterAutoReadiness>>({});
  const [autoError, setAutoError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploadingPortrait, setUploadingPortrait] = useState<string | null>(null);
  const [voices, setVoices] = useState<CharacterVoiceCatalogue>({});
  /** The shared catalogue as stored, with no prefill from a profile: what the publication checks read. */
  const [sharedVoices, setSharedVoices] = useState<CharacterVoiceCatalogue>({});
  const [avatarSettings, setAvatarSettings] = useState(getStreamingAvatarSettings);
  /** Unsaved video choices; a character without one is not rewritten on save. */
  const [videoDrafts, setVideoDrafts] = useState<Record<string, CharacterVideoChoice>>({});
  /** Compression de la fiche lot 1: saved levels and unsaved choices, per character. */
  const [compression, setCompression] = useState<SheetCompressionSettings>(getSheetCompressionSettings);
  const [compressionDrafts, setCompressionDrafts] = useState<Record<string, SheetCompressionLevel>>({});

  /** Voice temper in game: saved speech settings (sandboxes only) and unsaved choices, per character. */
  const [speech, setSpeech] = useState<SpeechPerformanceSettings | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [temperDrafts, setTemperDrafts] = useState<Record<string, CharacterPacing>>({});

  const loadSpeech = async () => {
    const environment = getActiveEnvironment();
    setSpeech(null);
    setSpeechError(null);
    if (environment === 'prod') return;
    try {
      setSpeech(await readSavedSpeechPerformance(environment));
    } catch (error) {
      setSpeechError(reason(error));
    }
  };

  const readProfiles = async () => (await listCharacterRuntimeProfiles()).slice().sort(
    (a, b) => (AVA_CHARACTER_KEYS as readonly string[]).indexOf(a.character_key) - (AVA_CHARACTER_KEYS as readonly string[]).indexOf(b.character_key),
  );

  /** Same prefill as TTS Config: a voice the game already uses counts until the catalogue has one. */
  const readVoices = async (from: CharacterRuntimeProfile[]) => {
    const stored = await loadCharacterVoicesFromDB();
    setSharedVoices(stored);
    setVoices(seedFromProfiles(stored, from));
  };

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    // Read alongside the profiles, never before them: the local copy shows until it lands.
    void loadSheetCompressionSettings().then(setCompression, () => undefined);
    void loadSpeech();
    try {
      const nextProfiles = await readProfiles();
      setProfiles(nextProfiles);
      setSavedProfiles(nextProfiles);
      await readVoices(nextProfiles);
      setAvatarSettings(await loadStreamingAvatarSettingsFromDB());
      setVideoDrafts({});
      setCompressionDrafts({});
      setTemperDrafts({});
      try {
        setAutoReadiness(await fetchCharacterAutoReadiness(nextProfiles.map((profile) => profile.display_name)));
        setAutoError(null);
      } catch (error) {
        setAutoReadiness({});
        setAutoError(reason(error));
      }
    } catch (error) {
      setLoadError(reason(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const patchProfile = (id: string, patch: Partial<CharacterRuntimeProfile>) => {
    setProfiles((current) => current.map((profile) => profile.id === id ? { ...profile, ...patch } : profile));
  };
  /** The voice follows the service: the one of « Identifiants » for it, or none. */
  const chooseProvider = (profile: CharacterRuntimeProfile, provider: string | null) => patchProfile(profile.id, {
    tts_provider: provider, tts_voice_id: profileVoice(voices, { ...profile, tts_provider: provider }),
  });

  const uploadPortrait = async (profile: CharacterRuntimeProfile, file: File) => {
    setUploadingPortrait(profile.id);
    try {
      const url = await uploadCharacterPortrait(profile.character_key, file);
      patchProfile(profile.id, { portrait_url: url });
      toast.success("Portrait téléversé, à enregistrer avec le profil");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Téléversement du portrait impossible");
    } finally {
      setUploadingPortrait(null);
    }
  };

  /** `null`: back to the saved choice. */
  const draft = <T,>(set: (update: (current: Record<string, T>) => Record<string, T>) => void) => (characterKey: string, next: T | null) =>
    set((current) => next === null ? without(current, characterKey) : { ...current, [characterKey]: next });
  const setVideoDraft = draft(setVideoDrafts);
  const setSheetDraft = draft(setCompressionDrafts);
  const setTemperDraft = draft(setTemperDrafts);

  const putSaved = (row: CharacterRuntimeProfile) => {
    const replace = (current: CharacterRuntimeProfile[]) => current.map((candidate) => candidate.id === row.id ? row : candidate);
    setProfiles(replace);
    setSavedProfiles(replace);
  };

  /** Rereads the saved character only: the drafts of the other characters stay on screen. */
  const refreshSaved = async (saved: CharacterRuntimeProfile) => {
    let fresh = saved;
    try {
      const nextProfiles = await readProfiles();
      fresh = nextProfiles.find((candidate) => candidate.id === saved.id) ?? saved;
      // The writers of the new admin read the shared voices again before they apply them.
      if (writers) await readVoices(nextProfiles);
      setAvatarSettings(await loadStreamingAvatarSettingsFromDB());
      void loadSheetCompressionSettings().then(setCompression, () => undefined);
    } catch (error) {
      setLoadError(reason(error));
    }
    putSaved(fresh);
    setVideoDraft(saved.character_key, null);
    setSheetDraft(saved.character_key, null);
    setTemperDraft(saved.character_key, null);
  };

  const savedOf = (profile: CharacterRuntimeProfile) => savedProfiles.find((candidate) => candidate.id === profile.id);

  const saveProfile = async (profile: CharacterRuntimeProfile) => {
    const key = profile.character_key;
    const write = writers ?? CURRENT_WRITERS;
    const done: string[] = [];
    setSaving(true);
    try {
      const row = await write.profile(profile, savedOf(profile) ?? profile, { auto: autoReadiness[profile.display_name], voices });
      if (row) putSaved(row);
      done.push("profil");
      const videoDraft = videoDrafts[key];
      if (videoDraft) {
        await write.video(key, videoDraft, characterVideoChoice(avatarSettings, key));
        if (writers) {
          setAvatarSettings((current) => withCharacterVideoChoice(current, key, videoDraft));
          setVideoDraft(key, null);
        }
        done.push("vidéo");
      }
      const compressionDraft = compressionDrafts[key];
      if (compressionDraft && compressionDraft !== sheetCompressionFor(compression, key)) {
        await write.sheet(key, compressionDraft);
        if (writers) {
          setCompression((current) => ({ byCharacter: { ...current.byCharacter, [key]: compressionDraft } }));
          setSheetDraft(key, null);
        }
        done.push("fiche envoyée");
      }
      const temperDraft = temperDrafts[key];
      if (temperDraft && speech && JSON.stringify(temperDraft) !== JSON.stringify(resolveCharacterPacing(speech, key))) {
        setSpeech(await write.temper(key, temperDraft, resolveCharacterPacing(speech, key), speech));
      }
      toast.success(`Profil de ${profile.display_name} enregistré`);
      await refreshSaved(row || profile);
      onSaved?.();
    } catch (error) {
      if (done.length > 0) onSaved?.();
      return saveFailed(error, done);
    } finally {
      setSaving(false);
    }
  };

  /** Everything a screen shows of one character, drafts included. */
  const describe = (profile: CharacterRuntimeProfile) => {
    const key = profile.character_key;
    const auto = autoReadiness[profile.display_name];
    const savedVideo = characterVideoChoice(avatarSettings, key);
    const videoChoice = videoDrafts[key] ?? savedVideo;
    const checks = readiness(profile, auto, characterIdentifierStatus({
      character: key,
      videoProvider: videoChoice.link?.provider,
      characterIds: avatarSettings.characterIds,
      ttsProvider: profile.tts_provider,
      voices: sharedVoices,
    }));
    const blockers = checks.filter((check) => !check.ok);
    const greetings = isVoiceCharacter(key) ? initialGreetingLines(key, profile.opening_line, getActiveEnvironment()) : [];
    const saved = savedOf(profile);
    const videoChanged = Boolean(videoDrafts[key]) && JSON.stringify(videoDrafts[key]) !== JSON.stringify(savedVideo);
    const savedLevel = sheetCompressionFor(compression, key);
    const level = compressionDrafts[key] ?? savedLevel;
    const temperDraft = temperDrafts[key];
    const savedTemper = speech && settingCharacter(key) ? resolveCharacterPacing(speech, key) : null;
    const temperChanged = Boolean(temperDraft && speech)
      && JSON.stringify(temperDraft) !== JSON.stringify(resolveCharacterPacing(speech!, key));
    return {
      auto, videoChoice, savedVideo, checks, blockers, ready: blockers.length === 0, greetings, saved, savedLevel, level,
      /** Speech settings with the unsaved temper of this character. */
      speech: speech && (temperDraft ? { ...speech, pacing: { ...speech.pacing, [key]: temperDraft } } : speech),
      savedTemper,
      temper: savedTemper && (temperDraft ?? savedTemper),
      /** Voice of « Identifiants » for the chosen service, `null` when it has none. */
      catalogued: profileVoice(voices, profile),
      dirty: videoChanged || temperChanged || level !== savedLevel || JSON.stringify(profile) !== JSON.stringify(saved),
    };
  };

  return {
    profiles, loading, saving, loadError, autoError, speech, speechError, avatarSettings, uploadingPortrait,
    load, describe, patchProfile, chooseProvider, uploadPortrait, setVideoDraft, setSheetDraft, setTemperDraft, saveProfile,
  };
}

export type CharacterRuntime = ReturnType<typeof useCharacterRuntime>;
export type CharacterView = ReturnType<CharacterRuntime["describe"]>;
