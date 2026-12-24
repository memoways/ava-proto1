import type { BenchCharacter } from "@/components/admin/trials/useAuditionBench";
import { proposeSpeechMapping, type SpeechPerformanceSettings, type SpeechVoiceMapping } from "@/services/tts/speechPerformanceSettings";
import { controlValue, PAUSES } from "./voiceTrialText";

type Settings = SpeechPerformanceSettings;

/** Characters without anything saved count as empty: each state is then one change, not the whole character. */
export const withCharacters = (settings: Settings): Settings => ({ ...settings, byCharacter: { max: {}, emma: {}, ...settings.byCharacter } });

/** A draft as the game must receive it: a new state is saved whole, with what was proposed for its other fields. */
export function completed(next: Settings, saved: Settings, characters: readonly BenchCharacter[]): Settings {
  const byCharacter: Settings["byCharacter"] = {};
  for (const [key, states] of Object.entries(next.byCharacter)) {
    if (Object.keys(states).length === 0 && !saved.byCharacter[key]) continue;
    const sheet = characters.find((character) => character.key === key)?.states ?? [];
    byCharacter[key] = Object.fromEntries(Object.entries(states).map(([name, mapping]) => [name, saved.byCharacter[key]?.[name]
      ? mapping
      : { ...proposeSpeechMapping(name, sheet.find((state) => state.name === name)?.description ?? ""), ...mapping }]));
  }
  return { ...next, byCharacter };
}

export function mappingText(value: unknown): string {
  if (!value) return "rien d’enregistré";
  const { speed, pauses, delivery, emotion, instruction } = value as SpeechVoiceMapping;
  return [
    `vitesse ${speed.toLocaleString("fr-CH")}`, `pauses ${(PAUSES[pauses] ?? pauses).toLowerCase()}`, `manière ${controlValue("delivery", delivery).toLowerCase()}`,
    `émotion ${controlValue("emotion", emotion).toLowerCase()}`, ...(instruction ? [`« ${instruction} »`] : []),
  ].join(", ");
}
