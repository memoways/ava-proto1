import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { getActiveEnvironment } from "@/services/environmentContext";
import { listCharacterRuntimeProfiles, updateCharacterRuntimeVoice, type CharacterRuntimeProfile } from "@/services/experienceOrchestration";
import {
  getStreamingAvatarSettings,
  loadStreamingAvatarSettingsFromDB,
  saveCharacterIdsToDB,
  withCharacterServiceId,
} from "@/services/streamingAvatar/settings";
import {
  VIDEO_ID_FIELDS,
  VIDEO_ID_SERVICES,
  idsOf,
  videoIdError,
  withCharacterId,
  type CharacterServiceIds,
} from "@/services/streamingAvatar/characterIds";
import {
  VOICE_CHARACTERS,
  VOICE_PROVIDERS,
  loadCharacterVoicesFromDB,
  profilesToSync,
  saveCharacterVoices,
  voiceIdError,
  type CharacterVoiceCatalogue,
} from "@/services/tts/characterVoices";

export interface CharacterIdentifiers {
  characterIds: CharacterServiceIds;
  voices: CharacterVoiceCatalogue;
}

/** What the new admin adds: failed reads are said, and only the typed IDs are written. */
export interface IdentifierGuards {
  /** Throws when the settings cannot be read. */
  check: () => Promise<unknown>;
  /** Same IDs, whatever the order or the emptied fields. */
  same: (a: CharacterIdentifiers, b: CharacterIdentifiers) => { characterIds: boolean; voices: boolean };
  /** Saves the changed voices and returns the whole catalogue read back. */
  saveVoices: (next: CharacterVoiceCatalogue, saved: CharacterVoiceCatalogue) => Promise<CharacterVoiceCatalogue>;
  /** Saves the changed IDs and returns all of them, read back. */
  saveIds: (next: CharacterServiceIds, saved: CharacterServiceIds) => Promise<CharacterServiceIds>;
  /** Asks before the IDs change for every environment. */
  confirm: () => boolean | Promise<boolean>;
}

/** Every character's IDs at every service, shared by the two admins. */
export function useCharacterIdentifiers(guards?: IdentifierGuards) {
  const environment = getActiveEnvironment();
  const [settings, setSettings] = useState(getStreamingAvatarSettings);
  const [savedSettings, setSavedSettings] = useState(settings);
  const [voices, setVoices] = useState<CharacterVoiceCatalogue>({});
  const [savedVoices, setSavedVoices] = useState<CharacterVoiceCatalogue>({});
  const [profiles, setProfiles] = useState<CharacterRuntimeProfile[]>([]);
  const [profilesError, setProfilesError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rereading, setRereading] = useState(false);
  const [error, setError] = useState("");
  /** New admin: everything is saved, only the last reading failed. */
  const [unread, setUnread] = useState("");
  /** New admin: voices saved, but not yet copied where the game reads them. */
  const [toCopy, setToCopy] = useState(false);

  const errorText = (e: unknown) => (e instanceof Error ? e.message : (guards && (e as { message?: string } | null)?.message) || String(e));

  const load = async () => {
    await guards?.check();
    let unread: string | null = null;
    const [avatar, catalogue, list] = await Promise.all([
      loadStreamingAvatarSettingsFromDB(),
      loadCharacterVoicesFromDB(),
      listCharacterRuntimeProfiles().catch((e: unknown) => {
        unread = (e as { message?: string } | null)?.message ?? String(e);
        return [] as CharacterRuntimeProfile[];
      }),
    ]);
    setSettings(avatar);
    setSavedSettings(avatar);
    setVoices(catalogue);
    setSavedVoices(catalogue);
    setProfiles(list);
    setProfilesError(unread);
    setReady(true);
    setUnread("");
  };

  useEffect(() => {
    let current = true;
    load().catch((e) => { if (current) setError(errorText(e)); });
    return () => { current = false; };
  }, [environment]);

  const problems = useMemo(() => [
    ...VOICE_CHARACTERS.flatMap(({ key }) => VOICE_PROVIDERS.map((p) => voiceIdError(voices[key]?.[p] ?? "")).filter(Boolean)),
    ...VOICE_CHARACTERS.flatMap(({ key }) => VIDEO_ID_SERVICES.flatMap((service) =>
      VIDEO_ID_FIELDS[service].map((field) => videoIdError(field, idsOf(settings.characterIds, key, service)[field] ?? "")).filter(Boolean))),
  ], [settings.characterIds, voices]);
  const unchanged = guards?.same({ characterIds: settings.characterIds, voices }, { characterIds: savedSettings.characterIds, voices: savedVoices }) ?? {
    characterIds: JSON.stringify(settings.characterIds) === JSON.stringify(savedSettings.characterIds),
    voices: JSON.stringify(voices) === JSON.stringify(savedVoices),
  };
  const dirty = !unchanged.characterIds || !unchanged.voices || toCopy;

  const setId = (character: string, service: (typeof VIDEO_ID_SERVICES)[number], field: string, value: string) =>
    setSettings((current) => ({
      ...current,
      // Typing keeps what was typed (spaces included) until saving; links and Faces are refilled on save.
      characterIds: withCharacterId(current.characterIds, character, service, field, value),
    }));
  const setVoice = (character: string, provider: (typeof VOICE_PROVIDERS)[number], value: string) =>
    setVoices((current) => ({ ...current, [character]: { ...current[character], [provider]: value } }));
  const setIdentifiers = (update: (current: CharacterIdentifiers) => CharacterIdentifiers) => {
    const next = update({ characterIds: settings.characterIds, voices });
    setSettings((current) => ({ ...current, characterIds: next.characterIds }));
    setVoices(next.voices);
  };
  const assignFace = (character: string, faceId: string) =>
    setSettings((current) => withCharacterServiceId(current, character, "tavus", "faceId", faceId));

  async function save() {
    if (guards && !await guards.confirm()) return false;
    setSaving(true);
    setError("");
    try {
      if (!unchanged.voices || toCopy) {
        // Read before anything is written: without the profiles the game would keep the former voice.
        const targets = guards ? await listCharacterRuntimeProfiles() : profiles;
        const confirmed = unchanged.voices ? savedVoices : await (guards ? guards.saveVoices(voices, savedVoices) : saveCharacterVoices(voices));
        if (guards) {
          setVoices(confirmed);
          setSavedVoices(confirmed);
          setToCopy(true);
        }
        const updates = profilesToSync(confirmed, targets);
        try {
          for (const update of updates) await updateCharacterRuntimeVoice(update.id, update.voice);
        } catch (e) {
          throw guards ? new Error(`Voix enregistrées, mais pas encore reprises par le jeu : ${errorText(e)}. Enregistrez de nouveau.`) : e;
        }
        setToCopy(false);
      }
      if (!unchanged.characterIds) {
        if (guards) {
          const characterIds = await guards.saveIds(settings.characterIds, savedSettings.characterIds);
          setSettings((current) => ({ ...current, characterIds }));
          setSavedSettings((current) => ({ ...current, characterIds }));
        } else await saveCharacterIdsToDB(settings.characterIds);
      }
      try {
        await load();
      } catch (e) {
        if (!guards) throw e;
        setUnread(errorText(e));
        toast.warning(`Identifiants enregistrés, mais pas relus : ${errorText(e)}`);
        return;
      }
      toast.success("Identifiants enregistrés et relus pour tous les environnements.");
    } catch (e) {
      setError(errorText(e));
      if (guards) toast.error(errorText(e));
      return false;
    } finally {
      setSaving(false);
    }
  }
  useUnsavedChanges({ dirty: ready && dirty, label: toCopy && unchanged.voices && unchanged.characterIds ? "Voix enregistrées, à faire reprendre par le jeu" : "Identifiants des personnages", saving, save, blocked: problems.length ? "Un identifiant est invalide." : null });

  const reload = () => {
    setError("");
    setRereading(true);
    load().catch((e) => (ready && guards ? setUnread : setError)(errorText(e))).finally(() => setRereading(false));
  };

  return {
    settings, savedSettings, voices, savedVoices, profiles, profilesError, ready, saving, rereading, error, unread, problems, dirty,
    setId, setVoice, setIdentifiers, assignFace, save, reload,
  };
}
