import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { AdminSection } from "@/components/admin/layout/AdminSection";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { countChangedKeys, NumberSetting, RulesFooter, type RulesPanelProps } from "@/components/admin/video/RulesPanel";
import { CUE_ALIGNED_HINT } from "@/components/admin/video/cueHint";
import {
  loadExtractSettingsFromDB,
  saveExtractSettingsToDB,
  resetExtractSettings,
  extractDefaults,
  extractPlacementFrom,
  type ExtractSettings,
} from "@/services/settingsService";

const EXTRACT_PLACEMENT_OPTIONS: ReadonlyArray<{ value: ExtractSettings["PLACEMENT"]; label: string; hint: string }> = [
  { value: "during", label: "Pendant la parole", hint: "L'extrait silencieux se superpose à la voix dès qu'il est choisi : il peut finir avant la phrase qu'il illustre." },
  { value: "after", label: "Après la réplique", hint: "L'extrait silencieux joue quand le personnage a fini de parler, pour montrer ce qu'il vient de raconter. La conversation attend la fin de l'extrait." },
  { value: "cue", label: "À la phrase repère", hint: CUE_ALIGNED_HINT },
];

/** Header and rules of the Extraits screen. */
export function ExtractRules({ sync, barSlot }: RulesPanelProps) {
  const [settings, setSettings] = useState<ExtractSettings>(extractDefaults);
  const [saved, setSaved] = useState<ExtractSettings>(extractDefaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadExtractSettingsFromDB()
      .then((loaded) => { setSettings(loaded); setSaved(loaded); })
      .finally(() => setLoading(false));
  }, []);
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);

  const update = (patch: Partial<ExtractSettings>) => setSettings((s) => ({ ...s, ...patch }));

  async function save() {
    setSaving(true);
    try {
      await saveExtractSettingsToDB(settings);
      setSaved(settings);
      toast.success("Réglages des extraits enregistrés ✓");
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({ dirty, label: "Règles des extraits", saving, save, ownBar: true });

  function restoreDefaults() {
    const defaults = resetExtractSettings();
    setSettings(defaults);
    setSaved(defaults);
    toast.success("Réglages réinitialisés");
  }

  const modified = (keys: (keyof ExtractSettings)[]) =>
    countChangedKeys({ ...extractDefaults, ...settings }, extractDefaults, keys);

  return (
    <div className="space-y-4">
      <AdminPanelHeader
        title="🎞️ Extraits du film"
        description="Parcours « film pas vu » : des réponses vidéo, distinctes des cinématiques."
        status={loading ? null : (
          <label className="ml-2 flex items-center gap-2 text-sm font-medium" title="Inactif par défaut.">
            <Switch checked={settings.ENABLED} onCheckedChange={(ENABLED) => update({ ENABLED })} />
            Activer les extraits
          </label>
        )}
        actions={sync}
      />

      {!loading && (
        <div className="space-y-4" data-testid="extract-rules">
          <div className="grid items-start gap-4 xl:grid-cols-3">
            <AdminSection title="Quand un extrait part" description="Seulement si sa « Timeline » porte le code exact du souvenir que le personnage raconte."
              modified={modified(["REQUIRE_VERIFIED_TRANSCRIPT"])} testId="extract-when">
              <label className="flex min-h-10 items-center gap-3 text-sm">
                <Switch checked={settings.REQUIRE_VERIFIED_TRANSCRIPT}
                  onCheckedChange={(REQUIRE_VERIFIED_TRANSCRIPT) => update({ REQUIRE_VERIFIED_TRANSCRIPT })} />
                Exiger une transcription vérifiée
                <InfoHint text="Sans code, jamais d'extrait. Parlé après la réplique (son propre), silencieux superposé. Seuls les silencieux, ou les parlés à transcription vérifiée, sont proposés." />
              </label>
            </AdminSection>

            <AdminSection title="Extraits silencieux"
              description={EXTRACT_PLACEMENT_OPTIONS.find((option) => option.value === settings.PLACEMENT)?.hint}
              modified={modified(["PLACEMENT"])} testId="extract-silent">
              <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
                <RadioGroup aria-label="Moment d'un extrait silencieux" className="flex flex-wrap items-center gap-x-4 gap-y-1"
                  value={settings.PLACEMENT} onValueChange={(value) => update({ PLACEMENT: extractPlacementFrom(value) })}>
                  {EXTRACT_PLACEMENT_OPTIONS.map((option) => (
                    <label key={option.value} className="flex items-center gap-1.5 text-sm">
                      <RadioGroupItem value={option.value} />
                      {option.label}
                    </label>
                  ))}
                </RadioGroup>
                <InfoHint text="Une vidéo cochée « Après la réplique » dans Notion attend toujours la fin de la réplique." />
              </div>
            </AdminSection>

            <AdminSection title="Rythme" description="Combien d’extraits, et à quel intervalle."
              modified={modified(["MIN_TURNS_BEFORE_FIRST", "MIN_TURNS_BETWEEN", "MAX_PER_SESSION"])} testId="extract-pace">
              <div className="grid grid-cols-3 gap-3">
                <NumberSetting label="Tours avant le 1er" hint="Tours avant le premier extrait." value={settings.MIN_TURNS_BEFORE_FIRST}
                  onChange={(MIN_TURNS_BEFORE_FIRST) => update({ MIN_TURNS_BEFORE_FIRST })} />
                <NumberSetting label="Tours entre deux" hint="Tours entre deux extraits." value={settings.MIN_TURNS_BETWEEN}
                  onChange={(MIN_TURNS_BETWEEN) => update({ MIN_TURNS_BETWEEN })} />
                <NumberSetting label="Max / session (0 = ∞)" hint="0 = illimité." value={settings.MAX_PER_SESSION}
                  onChange={(MAX_PER_SESSION) => update({ MAX_PER_SESSION })} />
              </div>
            </AdminSection>
          </div>

          <RulesFooter barSlot={barSlot} saving={saving}
            changes={dirty ? Math.max(1, countChangedKeys(settings, saved)) : 0}
            onCancel={() => setSettings(saved)} onSave={() => void save()} onRestoreDefaults={restoreDefaults} />
        </div>
      )}
    </div>
  );
}
