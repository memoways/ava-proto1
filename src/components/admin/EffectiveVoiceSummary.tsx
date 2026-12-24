import { useCallback, useEffect, useState } from "react";
import type { DeviceClass } from "@/services/deviceClass";
import { DEVICE_CLASS_LABELS } from "@/services/deviceClass";
import { PREPARED_CHARACTERS, type PerCharacter } from "@/services/characterSettings";
import type { VoiceCharacter } from "@/services/effectiveVoice";
import { describeCurrentEffectiveVoice, type EffectiveVoiceOverrides } from "@/services/effectiveVoiceCurrent";
import { getCharacterRuntimeReadiness, listCharacterRuntimeProfiles } from "@/services/experienceOrchestration";
import { hydrateExperienceSettings, startExperienceSettingsLoad } from "@/services/experienceSettings";
import { characterVoice, getCharacterVoices } from "@/services/tts/characterVoices";
import type { TTSProviderId } from "@/services/tts/types";

export type VoiceProfiles = PerCharacter<{ ttsProvider: string | null; ttsVoiceId: string | null } | null>;

const CHARACTER_LABELS: Record<VoiceCharacter, string> = { max: "Max", emma: "Emma" };

/**
 * Max and Emma runtime profiles for the active environment (same RPC as the
 * experience), after the experience settings load so the summary reads the
 * database values. `overrideProfiles` lets an editor show its unsaved choice.
 * `fresh` (new admin): the settings are read again each time, and a failed reading is said, with no
 * profile, instead of a summary drawn from an old copy of this browser.
 * `everyone` (new admin): also Ava and Léo, whom the game does not offer yet, from their profile row.
 */
export function useVoiceProfiles({ fresh = false, everyone = false }: { fresh?: boolean; everyone?: boolean } = {}): { profiles: VoiceProfiles; ready: boolean; error: string | null; reread: () => void } {
  const [profiles, setProfiles] = useState<VoiceProfiles>({ max: null, emma: null });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const reread = useCallback(() => setTurn((count) => count + 1), []);
  useEffect(() => {
    let active = true;
    void (async () => {
      const failure = await (fresh ? hydrateExperienceSettings() : startExperienceSettingsLoad())
        .then(() => null, (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)));
      if (fresh && failure !== null) {
        if (!active) return;
        setProfiles({ max: null, emma: null });
        setError(failure);
        setReady(true);
        return;
      }
      const [max, emma, prepared] = await Promise.all([
        getCharacterRuntimeReadiness("max").catch(() => null),
        getCharacterRuntimeReadiness("emma").catch(() => null),
        everyone ? preparedProfiles().catch(() => ({ ava: null, leo: null })) : {},
      ]);
      if (!active) return;
      setProfiles({
        max: max ? { ttsProvider: max.ttsProvider, ttsVoiceId: max.ttsVoiceId } : null,
        emma: emma ? { ttsProvider: emma.ttsProvider, ttsVoiceId: emma.ttsVoiceId } : null,
        ...prepared,
      });
      setError(null);
      setReady(true);
    })();
    return () => { active = false; };
  }, [fresh, everyone, turn]);
  return { profiles, ready, error, reread };
}

async function preparedProfiles(): Promise<Partial<VoiceProfiles>> {
  const rows = await listCharacterRuntimeProfiles();
  const catalogue = getCharacterVoices();
  return Object.fromEntries(PREPARED_CHARACTERS.map((key) => {
    const row = rows.find(({ character_key }) => character_key === key);
    // As for Max and Emma: the shared voice of « Identifiants », else the copy of the profile.
    return [key, row ? { ttsProvider: row.tts_provider, ttsVoiceId: characterVoice(catalogue, key, row.tts_provider as TTSProviderId | null) ?? row.tts_voice_id } : null];
  }));
}

interface LineProps {
  device: DeviceClass;
  character: VoiceCharacter;
  profile: VoiceProfiles["max"];
  overrides?: EffectiveVoiceOverrides;
  showDevice?: boolean;
}

/** One line: what this character will really play on this device. */
export function EffectiveVoiceLine({ device, character, profile, overrides, showDevice }: LineProps) {
  const voice = describeCurrentEffectiveVoice(device, character, profile, overrides);
  return (
    <p
      className="text-xs text-muted-foreground"
      data-testid={`effective-voice-${device}-${character}`}
      title={voice.voiceId ?? undefined}
    >
      <span className="font-medium text-foreground">
        Joué{showDevice ? ` · ${DEVICE_CLASS_LABELS[device]}` : ""} · {CHARACTER_LABELS[character]} :
      </span>{" "}
      {voice.summary}
    </p>
  );
}

interface BlockProps {
  devices: readonly DeviceClass[];
  characters?: readonly VoiceCharacter[];
  profiles: VoiceProfiles;
  overrides?: (device: DeviceClass) => EffectiveVoiceOverrides | undefined;
  title?: string;
}

/** Summary lines for several devices and characters (Max and Emma by default). */
export function EffectiveVoiceBlock({ devices, characters = ["max", "emma"], profiles, overrides, title }: BlockProps) {
  return (
    <div className="space-y-1 rounded-md bg-muted/40 p-2" data-testid="effective-voice-block">
      {title ? <p className="text-xs font-semibold">{title}</p> : null}
      {devices.map((device) => characters.map((character) => (
        <EffectiveVoiceLine
          key={`${device}-${character}`}
          device={device}
          character={character}
          profile={profiles[character]}
          overrides={overrides?.(device)}
          showDevice={devices.length > 1}
        />
      )))}
    </div>
  );
}
