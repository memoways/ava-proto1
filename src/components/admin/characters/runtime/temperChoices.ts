import type { CharacterPacing, SpeechFlareMode } from '@/services/tts/speechPerformanceSettings';

export const INTENSITIES = ['0 — douce', '1 — normale', '2 — forte'];
export const FLARES: Record<SpeechFlareMode, { label: string; detail: string; summary: string }> = {
  never: { label: 'Jamais', detail: 'La voix reste retenue, même quand le personnage est en colère ou dans l’urgence.', summary: 'ne s’emporte jamais' },
  contained: { label: 'Parfois, sans excès', detail: 'La voix s’emporte de temps en temps, sans dépasser l’intensité normale fixée ci-dessous.', summary: 's’emporte parfois, sans excès' },
  full: { label: 'Parfois, à fond', detail: 'La voix s’emporte de temps en temps et peut alors monter à l’intensité 2 (forte).', summary: 's’emporte parfois, à fond' },
};

/** Whole number of replies between two heated moments. */
export const clampWindow = (value: unknown) => Math.max(1, Math.min(20, Math.round(Number(value)) || 1));

export function temperSummary(rules: CharacterPacing): string {
  return `${FLARES[rules.flares].summary} · intensité ${INTENSITIES[rules.ceiling].slice(4)}${rules.flares === 'never' ? '' : ' en temps normal'}`;
}
