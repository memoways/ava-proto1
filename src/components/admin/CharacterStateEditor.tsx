import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  STATE_AXES, STATE_AXIS_LABELS, STATE_AXIS_POLES, STATE_LEVEL_MAX, STATE_LEVEL_MIN,
  compileCharacterStateBlock, defaultStateProfile, normalizeStateProfile, stateAxisLabel,
  type CharacterStateProfile, type StateAxis,
} from "@/services/characterState";
import { CharacterStateRadar } from "@/components/admin/CharacterStateRadar";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { SliderRow } from "@/components/admin/layout/SliderRow";
import { SettingsFold } from "@/components/admin/SettingsFold";

/**
 * Back-office editor of a character's state radar (lot D): initial level and
 * min/max zone per axis, editable labels, GM evolution switch and step, and the
 * exact fragment the character receives. `value` is the raw jsonb column.
 */
export function CharacterStateEditor({ characterName, value, onChange }: {
  characterName: string;
  value: unknown;
  onChange: (next: CharacterStateProfile | null) => void;
}) {
  const profile = normalizeStateProfile(value);

  if (!profile) {
    return (
      <div className="flex items-center justify-between gap-2 rounded border p-3" data-testid="state-editor-off">
        <div>
          <p className="text-sm font-semibold">État du personnage (radar)</p>
          <p className="text-xs text-muted-foreground">
            Désactivé : {characterName} ne reçoit aucun état. <InfoHint text="Le GM n'en fait évoluer aucun (comportement actuel)." />
          </p>
        </div>
        <Switch aria-label={`Activer l'état de ${characterName}`} checked={false} onCheckedChange={() => onChange(defaultStateProfile())} />
      </div>
    );
  }

  const update = (patch: Partial<CharacterStateProfile>) => onChange(normalizeStateProfile({ ...profile, ...patch }));
  const setAxis = (axis: StateAxis, field: "initial" | "min" | "max", level: number) =>
    update({ [field]: { ...profile[field], [axis]: level } } as Partial<CharacterStateProfile>);
  const setLabel = (axis: StateAxis, text: string) => {
    const labels = { ...(profile.labels ?? {}) };
    if (text.trim()) labels[axis] = text; else delete labels[axis];
    update({ labels });
  };

  return (
    <div className="space-y-3 rounded border p-3" data-testid="state-editor">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">État du personnage (radar)</p>
          <p className="text-xs text-muted-foreground">
            Cinq dimensions de 0 à 5 transmises à {characterName} à chaque tour.{" "}
            <InfoHint text="Le GM les fait évoluer pas à pas dans la zone min–max ; en mode GM « off », l'état initial reste fixe. Aucun appel IA ajouté." />
          </p>
        </div>
        <Switch aria-label={`Désactiver l'état de ${characterName}`} checked onCheckedChange={() => onChange(null)} />
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-[20rem] flex-1 divide-y">
          {STATE_AXES.map((axis) => (
            <div key={axis} className="space-y-0.5 py-2 first:pt-0" data-testid={`state-axis-${axis}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Input
                  className="h-8 w-40 text-sm font-medium"
                  aria-label={`Libellé ${STATE_AXIS_LABELS[axis]}`}
                  placeholder={STATE_AXIS_LABELS[axis]}
                  value={profile.labels?.[axis] ?? ""}
                  maxLength={24}
                  onChange={(event) => setLabel(axis, event.target.value)}
                />
                <span className="text-[11px] text-muted-foreground">
                  {STATE_AXIS_POLES[axis][0]} 0 ↔ {STATE_AXIS_POLES[axis][1]} 5
                </span>
              </div>
              {([["initial", "Initial", "Niveau initial"], ["min", "Minimum", "Minimum"], ["max", "Maximum", "Maximum"]] as const).map(
                ([field, label, name]) => (
                  <SliderRow
                    key={field}
                    label={label}
                    sliderLabel={`${name} ${stateAxisLabel(axis, profile)}`}
                    value={profile[field][axis]}
                    min={STATE_LEVEL_MIN} max={STATE_LEVEL_MAX} step={1}
                    format={String}
                    onChange={(level) => setAxis(axis, field, level)}
                  />
                ),
              )}
            </div>
          ))}
        </div>
        <div className="sticky top-4 mx-auto w-[260px] shrink-0">
          <CharacterStateRadar levels={profile.initial} profile={profile} size={260} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3">
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <Switch checked={profile.gmCanEvolve} onCheckedChange={(checked) => update({ gmCanEvolve: checked })} aria-label="Le GM peut faire évoluer l'état" />
          Le GM peut faire évoluer l'état
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          Pas maximum par tour
          <Select value={String(profile.maxStepPerTurn)} onValueChange={(v) => update({ maxStepPerTurn: Number(v) })} disabled={!profile.gmCanEvolve}>
            <SelectTrigger className="h-8 w-16"><SelectValue /></SelectTrigger>
            <SelectContent>{[1, 2, 3].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
          </Select>
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <Switch checked={profile.livedTexts === true} onCheckedChange={(checked) => update({ livedTexts: checked })} aria-label="Textes d'attitude vécue (à valider avec Romed)" />
          Textes d'attitude vécue (à valider avec Romed avant activation)
        </label>
      </div>

      <SettingsFold title="Envoyé au personnage" summary="état initial, au premier tour" testId="state-sent">
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-muted/40 p-2 text-[11px]" data-testid="state-preview">
          {compileCharacterStateBlock(profile.initial, profile)}
        </pre>
        <p className="text-xs text-muted-foreground">
          Fixé sur la session au premier tour.{" "}
          <InfoHint text="Une modification ne change pas les appels déjà commencés. L'état règle l'attitude ; la rugosité continue de régler la forme de la parole." />
        </p>
      </SettingsFold>
    </div>
  );
}
