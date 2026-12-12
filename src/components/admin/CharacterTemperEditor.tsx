import { InfoHint } from '@/components/admin/layout/InfoHint';
import { SettingsFold } from '@/components/admin/SettingsFold';
import { Input } from '@/components/ui/input';
import { adminTabPath } from '@/services/adminNavigation';
import type { PerformanceIntensity } from '@/services/tts/performanceIntent';
import { heatedStateName, previewHeatedSequence } from '@/services/tts/speechPacingPreview';
import { resolveCharacterPacing, type CharacterPacing, type SpeechFlareMode, type SpeechPerformanceSettings } from '@/services/tts/speechPerformanceSettings';

const INTENSITIES = ['0 — douce', '1 — normale', '2 — forte'];
const FLARES: Record<SpeechFlareMode, { label: string; detail: string; summary: string }> = {
  never: { label: 'Jamais', detail: 'La voix reste retenue, même quand le personnage est en colère ou dans l’urgence.', summary: 'ne s’emporte jamais' },
  contained: { label: 'Parfois, sans excès', detail: 'La voix s’emporte de temps en temps, sans dépasser l’intensité normale fixée ci-dessous.', summary: 's’emporte parfois, sans excès' },
  full: { label: 'Parfois, à fond', detail: 'La voix s’emporte de temps en temps et peut alors monter à l’intensité 2 (forte).', summary: 's’emporte parfois, à fond' },
};

interface Props {
  characterKey: string;
  characterName: string;
  /** Saved settings with this character's unsaved temper applied. */
  settings: SpeechPerformanceSettings;
  onChange: (pacing: CharacterPacing) => void;
  disabled?: boolean;
}

/** Voice temper of one character during the game: flare-ups, ceiling, frequency and ramp. */
export function CharacterTemperEditor({ characterKey, characterName, settings, onChange, disabled }: Props) {
  const rules = resolveCharacterPacing(settings, characterKey);
  const state = heatedStateName(settings, characterKey);
  const patch = (change: Partial<CharacterPacing>) => onChange({ ...rules, ...change });
  const never = rules.flares === 'never';
  const summary = `${FLARES[rules.flares].summary} · intensité ${INTENSITIES[rules.ceiling].slice(4)}${never ? '' : ' en temps normal'}`;
  const select = 'w-full rounded border bg-background p-2 text-xs';
  const help = 'text-muted-foreground';
  return (
    <SettingsFold title="Tempérament vocal en jeu" summary={summary} testId={`temper-${characterKey}`}>
      <fieldset disabled={disabled} className="min-w-0 space-y-3 text-xs">
        <p className={help}>
          Jusqu’où la voix de {characterName} peut s’emporter pendant l’appel. Le texte des réponses ne change pas.{' '}
          <InfoHint text="Appliqué au prochain appel, dans cet environnement." />
        </p>
        <label className="block space-y-1">
          <span className="font-medium">Moments chauds (colère, urgence)</span>
          <select aria-label={`Moments chauds ${characterName}`} className={select} value={rules.flares} onChange={e => patch({ flares: e.target.value as SpeechFlareMode })}>
            {Object.entries(FLARES).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
          </select>
          <span className={`block ${help}`}>{FLARES[rules.flares].detail}</span>
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Intensité maximale en temps normal</span>
          <select aria-label={`Intensité maximale ${characterName}`} className={select} value={rules.ceiling} onChange={e => patch({ ceiling: Number(e.target.value) as PerformanceIntensity })}>
            {INTENSITIES.map((label, value) => <option key={value} value={value}>{label}</option>)}
          </select>
          <span className={`block ${help}`}>Le niveau que la voix ne dépasse pas{rules.flares === 'full' ? ', sauf pendant un moment chaud' : ''}.</span>
        </label>
        {!never && <label className="flex flex-wrap items-center gap-2">
          <span className="font-medium">Au plus un moment chaud toutes les</span>
          <Input aria-label={`Fréquence ${characterName}`} type="number" min="1" max="20" step="1" className="h-8 w-20" value={rules.window}
            onChange={e => patch({ window: Math.max(1, Math.min(20, Math.round(Number(e.target.value)) || 1)) })} />
          <span className="font-medium">répliques</span>
        </label>}
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-0.5 h-4 w-4" aria-label={`Montée progressive ${characterName}`} checked={rules.ramp} onChange={e => patch({ ramp: e.target.checked })} />
          <span><span className="font-medium">Montée progressive.</span> <span className={help}>L’intensité monte d’un cran par réplique au plus, pas d’un coup.</span></span>
        </label>
        {state && <div className={`border-t pt-2 ${help}`}>
          <p>Exemple : si {characterName} choisit l’état « {state} » à chaque réplique, sa voix donne :</p>
          <ol aria-label={`Aperçu ${characterName}`} className="flex list-inside list-decimal flex-wrap gap-x-4">{previewHeatedSequence(settings, characterKey, state).map(step =>
            <li key={step.reply}>{step.kind}, intensité {step.intensity}</li>)}</ol>
        </div>}
        <p className={help}>
          La manière de s’emporter (émotion, débit, consigne de chaque état) se règle dans <a className="underline" href={adminTabPath('speech-workshop')}>Réglages des voix</a> → Options avancées → Configuration persistante du jeu.
        </p>
      </fieldset>
    </SettingsFold>
  );
}
