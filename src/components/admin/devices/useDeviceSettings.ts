import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useVoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { DEVICE_CHARACTERS } from "@/components/admin/characters/preparedCharacters";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import type { SettingCharacter } from "@/services/characterSettings";
import type { DeviceClass } from "@/services/deviceClass";
import {
  TTS_PROVIDER_LABELS,
  dropRedundantLegacyVoices,
  getDeviceServices,
  isLegacyDeviceServices,
  legacyVoiceConflicts,
  loadDeviceServicesRawFromDB,
  saveDeviceServicesToDB,
  type DeviceServiceSettings,
  type DeviceServicesSettings,
  type VoiceCharacter,
} from "@/services/deviceServices";
import { getSTTProviderDefinition } from "@/services/stt/registry";
import { getSTTSettings, loadSTTSettingsFromDB } from "@/services/stt/settings";
import { getCharacterVoices, loadCharacterVoicesFromDB, type CharacterVoiceCatalogue } from "@/services/tts/characterVoices";
import { getActiveProviderId, loadActiveProviderFromDB, setActiveProvider } from "@/services/tts/providerSettings";
import type { TTSProviderId } from "@/services/tts/types";

interface Options {
  saveChanged?: SaveDraft<DeviceServicesSettings>;
  /** Also reads the voices of Ava and Léo. */
  everyone?: boolean;
}

/** Settings of each device and what they play, shared by the two admins. */
export function useDeviceSettings({ saveChanged, everyone }: Options = {}) {
  const [value, setValue] = useState<DeviceServicesSettings>(getDeviceServices);
  const [saved, setSaved] = useState(value);
  const [legacyFormat, setLegacyFormat] = useState(false);
  const [catalogue, setCatalogue] = useState<CharacterVoiceCatalogue>(getCharacterVoices);
  const [fallbackEngine, setFallbackEngine] = useState<TTSProviderId>(getActiveProviderId);
  const [sttProvider, setSttProvider] = useState(() => getSTTSettings().activeProvider);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { profiles } = useVoiceProfiles({ everyone });

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadDeviceServicesRawFromDB(),
      loadCharacterVoicesFromDB().catch(() => getCharacterVoices()),
      loadActiveProviderFromDB().catch(() => getActiveProviderId()),
      loadSTTSettingsFromDB().catch(() => getSTTSettings()),
    ])
      .then(([services, voices, engine, stt]) => {
        if (!active) return;
        setValue(services.value);
        setSaved(services.value);
        setLegacyFormat(isLegacyDeviceServices(services.raw));
        setCatalogue(voices);
        setFallbackEngine(engine);
        setSttProvider(stt.activeProvider);
      })
      .catch(() => { /* local copy or defaults stay shown */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(saved), [saved, value]);
  const conflicts = useMemo(() => legacyVoiceConflicts(value, catalogue), [catalogue, value]);

  const patch = (device: DeviceClass, next: Partial<DeviceServiceSettings>) =>
    setValue((current) => ({ ...current, [device]: { ...current[device], ...next } }));

  const setEngine = (device: DeviceClass, character: SettingCharacter, engine: TTSProviderId | null) =>
    setValue((current) => {
      const previous = current[device].characters[character];
      // A former typed voice only makes sense for its own engine.
      const legacyVoiceId = engine && engine === previous?.ttsProvider ? previous.legacyVoiceId : "";
      return DEVICE_CHARACTERS.keep({
        ...current,
        [device]: {
          ...current[device],
          characters: { ...current[device].characters, [character]: { ttsProvider: engine, legacyVoiceId } },
        },
      });
    });

  const adoptCatalogueVoice = (device: DeviceClass, character: VoiceCharacter) =>
    setValue((current) => ({
      ...current,
      [device]: {
        ...current[device],
        characters: {
          ...current[device].characters,
          [character]: { ...current[device].characters[character], legacyVoiceId: "" },
        },
      },
    }));

  const save = async () => {
    setSaving(true);
    try {
      // Moving to the new format writes the whole object, even with nothing changed on the screen.
      const confirmed = saveChanged && dirty
        ? await saveChanged(value, saved)
        : await saveDeviceServicesToDB(dropRedundantLegacyVoices(value, catalogue));
      setValue(confirmed);
      setSaved(confirmed);
      setLegacyFormat(false);
      toast.success("Appareils enregistrés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !loading, label: "Réglages par appareil", saving, save });

  const changeFallbackEngine = async (engine: TTSProviderId) => {
    const previous = fallbackEngine;
    setFallbackEngine(engine);
    try {
      await setActiveProvider(engine);
      toast.success(`Moteur de repli : ${TTS_PROVIDER_LABELS[engine]}`);
    } catch (error) {
      setFallbackEngine(previous);
      toastSaveError(error);
    }
  };

  const sttLabel = getSTTProviderDefinition(sttProvider)?.label ?? sttProvider;

  return {
    value, saved, setValue, loading, saving, save, dirty, legacyFormat, catalogue, conflicts, profiles,
    patch, setEngine, adoptCatalogueVoice, fallbackEngine, changeFallbackEngine, sttLabel,
  };
}
