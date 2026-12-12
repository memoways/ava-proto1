import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { AdminPanelHeader } from "@/components/admin/layout/AdminPanelHeader";
import { AdminSection } from "@/components/admin/layout/AdminSection";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { TestSettingsFold, TestSettingState } from "@/components/admin/SettingsFold";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { countChangedKeys, NumberSetting, RulesFooter, type RulesPanelProps } from "@/components/admin/video/RulesPanel";
import { cinematicPresentationFrom, type CinematicPresentation } from "@/services/cinematicTransition";
import {
  SMARTPHONE_VIDEO_MODES,
  SMARTPHONE_VIDEO_MODE_LABELS,
  smartphonePanStartFrom,
  smartphoneVideoModeFrom,
} from "@/services/videoFraming";
import {
  loadVideoTriggerSettingsFromDB,
  saveVideoTriggerSettingsToDB,
  resetVideoTriggerSettings,
  videoTriggerDefaults,
  type VideoTriggerSettings,
} from "@/services/settingsService";
import { CUE_ALIGNED_HINT } from "@/components/admin/video/cueHint";

const EDITORIAL_KEYS: (keyof VideoTriggerSettings)[] = [
  "MIN_TURNS_BEFORE_FIRST", "MIN_TURNS_BETWEEN", "MAX_PER_SESSION", "PRESENTATION", "OVERLAY_CUE_ALIGNED", "MEMORY_LINK", "PRELOAD",
];
const TECHNICAL_KEYS: (keyof VideoTriggerSettings)[] = ["OVERLAY_VIDEO_GAIN_DB", "MUTE_CINEMATICS_ON_SMARTPHONE"];

/** Header and rules of the Cinématiques screen. */
export function CinematicRules({ sync, barSlot }: RulesPanelProps) {
  const [settings, setSettings] = useState<VideoTriggerSettings>(videoTriggerDefaults);
  const [saved, setSaved] = useState<VideoTriggerSettings>(videoTriggerDefaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const s = await loadVideoTriggerSettingsFromDB();
        setSettings(s);
        setSaved(s);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const update = (patch: Partial<VideoTriggerSettings>) => setSettings((s) => ({ ...s, ...patch }));

  async function save() {
    setSaving(true);
    try {
      await saveVideoTriggerSettingsToDB(settings);
      setSaved(settings);
      toast.success("Réglages enregistrés ✓");
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  useUnsavedChanges({ dirty, label: "Règles de déclenchement des cinématiques", saving, save, ownBar: true });

  function restoreDefaults() {
    const d = resetVideoTriggerSettings();
    setSettings(d);
    setSaved(d);
    toast.success("Réglages réinitialisés");
  }

  const presentation = cinematicPresentationFrom(settings.PRESENTATION);
  const overlay = presentation === "overlay";
  const modified = (keys: (keyof VideoTriggerSettings)[]) =>
    countChangedKeys({ ...videoTriggerDefaults, ...settings }, videoTriggerDefaults, keys);

  return (
    <div className="space-y-4">
      <AdminPanelHeader
        title="🎬 Cinématiques"
        description="Quand et à quel rythme une vidéo part pendant l’appel."
        status={loading ? null : (
          <>
            <label className="ml-2 flex items-center gap-2 text-sm font-medium" title="Désactiver pour bloquer toutes les vidéos en jeu.">
              <Switch checked={settings.ENABLED} onCheckedChange={(ENABLED) => update({ ENABLED })} />
              Cinématiques actives
            </label>
            {settings.LIVE_TEST_MODE === true ? <Badge variant="outline" className="border-amber-600/60 text-amber-500">Mode test actif</Badge> : null}
          </>
        )}
        actions={sync}
      />

      {!loading && (
        <>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <AdminSection title="Expérience : ce que le joueur voit" description="Les règles éditoriales : quand une vidéo part, et laquelle." modified={modified(EDITORIAL_KEYS)} testId="cinematic-editorial">
              <p className="text-xs font-medium text-muted-foreground">Rythme, en tours de parole du joueur</p>
              <div className="grid grid-cols-3 gap-3">
                <NumberSetting label="Première vidéo au tour" hint="Ex. 3 = aucune vidéo avant le 3e tour de parole."
                  value={settings.MIN_TURNS_BEFORE_FIRST} onChange={(MIN_TURNS_BEFORE_FIRST) => update({ MIN_TURNS_BEFORE_FIRST })} />
                <NumberSetting label="Tours entre deux vidéos" hint="Le temps de respirer entre deux cinématiques."
                  value={settings.MIN_TURNS_BETWEEN} onChange={(MIN_TURNS_BETWEEN) => update({ MIN_TURNS_BETWEEN })} />
                <NumberSetting label="Maximum par appel (0 = sans limite)" hint="Une même vidéo n'est jamais montrée deux fois dans un appel."
                  value={settings.MAX_PER_SESSION} onChange={(MAX_PER_SESSION) => update({ MAX_PER_SESSION })} />
              </div>

              <fieldset className="border-0 p-0" data-testid="cinematic-presentation" aria-label="Comment la vidéo apparaît">
                <p className="text-xs font-medium text-muted-foreground">Comment la vidéo apparaît</p>
                <RadioGroup
                  value={presentation}
                  onValueChange={(value) => update({ PRESENTATION: cinematicPresentationFrom(value) as CinematicPresentation })}
                  className="mt-1 gap-1"
                >
                  <label htmlFor="cinematic-presentation-overlay" className="flex min-h-8 cursor-pointer items-center gap-2 text-sm" title="La vidéo remplace l'image du personnage pendant la réponse, son atténué, et va jusqu'au bout.">
                    <RadioGroupItem id="cinematic-presentation-overlay" value="overlay" />
                    Pendant la réponse, à la place du visage
                  </label>
                  <label htmlFor="cinematic-presentation-interrupt" className="flex min-h-8 cursor-pointer items-center gap-2 text-sm" title="Après la réponse, fondu au noir, la vidéo seule, puis retour au personnage.">
                    <RadioGroupItem id="cinematic-presentation-interrupt" value="interrupt" />
                    Après la réponse, seule, la conversation s'arrête
                  </label>
                </RadioGroup>
              </fieldset>
              <label htmlFor="cinematic-overlay-cue" className="flex min-h-10 items-center gap-3 text-sm" title={`Éteint : la vidéo démarre au premier mot de la réponse. ${CUE_ALIGNED_HINT}`}>
                <Switch
                  id="cinematic-overlay-cue"
                  data-testid="cinematic-overlay-cue"
                  checked={settings.OVERLAY_CUE_ALIGNED === true}
                  disabled={!overlay}
                  onCheckedChange={(OVERLAY_CUE_ALIGNED) => update({ OVERLAY_CUE_ALIGNED })}
                />
                Démarrer quand la phrase illustrée est dite
              </label>
              <label htmlFor="cinematic-memory-link" className="flex min-h-10 items-center gap-3 text-sm" title="Pendant la réponse seulement. Allumé : si le personnage raconte un souvenir qui a sa cinématique (« Timeline »), elle passe d'abord ; jamais une cinématique d'un jour plus tardif que celui raconté ; une ambiance seulement si la vidéo est celle du personnage. Éteint : choix actuel.">
                <Switch
                  id="cinematic-memory-link"
                  data-testid="cinematic-memory-link"
                  checked={settings.MEMORY_LINK === true}
                  disabled={!overlay}
                  onCheckedChange={(MEMORY_LINK) => update({ MEMORY_LINK })}
                />
                Montrer le souvenir raconté, dans l'ordre du récit
              </label>
              <label htmlFor="cinematic-preload" className="flex min-h-10 items-center gap-3 text-sm" title="Pendant la réponse seulement. Allumé : dès que le choix commence, le début des vidéos possibles (le souvenir raconté, puis les 3 meilleures) est préparé, sans rien montrer ; la vidéo choisie apparaît plus vite. Éteint : la vidéo se charge au moment du choix, comme avant.">
                <Switch
                  id="cinematic-preload"
                  data-testid="cinematic-preload"
                  checked={settings.PRELOAD === true}
                  disabled={!overlay}
                  onCheckedChange={(PRELOAD) => update({ PRELOAD })}
                />
                Préparer les vidéos pendant le choix
              </label>
            </AdminSection>

            <AdminSection title="Technique : son" description="Ne change pas le choix des vidéos." modified={modified(TECHNICAL_KEYS)} testId="cinematic-technical">
              <label htmlFor="cinematic-overlay-gain" className="flex min-h-10 items-center gap-3 text-sm" title="Vidéo pendant la réponse seulement. Valeur de départ : −15 dB. Sur iPhone/iPad, le réglage passe par Web Audio ; si la source ne le permet pas, la vidéo y reste muette.">
                <Input
                  id="cinematic-overlay-gain"
                  type="number"
                  max={0}
                  min={-60}
                  step={1}
                  value={settings.OVERLAY_VIDEO_GAIN_DB}
                  disabled={!overlay}
                  className="h-9 w-20"
                  onChange={(e) => update({ OVERLAY_VIDEO_GAIN_DB: Math.min(0, Math.max(-60, Number(e.target.value) || 0)) })}
                />
                Son de la vidéo sous la voix (dB)
              </label>
              <label htmlFor="cinematic-mute-smartphone" className="flex min-h-10 items-center gap-3 text-sm" title="Smartphone seulement : la cinématique est jouée sans son. Desktop et tablette ne changent pas.">
                <Switch
                  id="cinematic-mute-smartphone"
                  data-testid="cinematic-mute-smartphone"
                  checked={settings.MUTE_CINEMATICS_ON_SMARTPHONE === true}
                  onCheckedChange={(MUTE_CINEMATICS_ON_SMARTPHONE) => update({ MUTE_CINEMATICS_ON_SMARTPHONE })}
                />
                Cinématiques sans son sur smartphone
              </label>
            </AdminSection>
          </div>

          <TestSettingsFold testId="test-settings-cinematics">
            <label htmlFor="cinematic-live-test-mode" className="flex min-h-10 items-center gap-3 text-sm">
              <Switch
                id="cinematic-live-test-mode"
                data-testid="cinematic-live-test-mode"
                checked={settings.LIVE_TEST_MODE === true}
                onCheckedChange={(LIVE_TEST_MODE) => update({ LIVE_TEST_MODE })}
              />
              Mode test cinématiques (note en direct)
              <InfoHint text="Pour tester les cinématiques en connaissance de cause : un bandeau le rappelle en jeu, et six pastilles 0 à 5 permettent de noter chaque cinématique pendant qu'elle joue (0 contresens, 1 gratuite, 2 faible, 3 acceptable, 4 juste, 5 renforce vraiment le moment). La note va dans le journal, jamais au personnage. Éteint par défaut, réglé pour cet environnement." />
            </label>
            <fieldset className="border-0 p-0" data-testid="smartphone-video-mode" aria-label="Présentation sur smartphone">
              <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
                <span className="text-sm font-medium" title="Smartphone seulement (écran tactile de moins de 600 px). Desktop et tablette ne changent pas. Pour tester : ajouter ?ecran=telephone à l'adresse.">
                  Présentation sur smartphone<TestSettingState state="en mesure" />
                </span>
                <RadioGroup
                  value={smartphoneVideoModeFrom(settings.SMARTPHONE_VIDEO_MODE)}
                  onValueChange={(value) => update({ SMARTPHONE_VIDEO_MODE: smartphoneVideoModeFrom(value) })}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1"
                >
                  {SMARTPHONE_VIDEO_MODES.map((mode) => (
                    <label key={mode} htmlFor={`smartphone-video-mode-${mode}`} className="flex cursor-pointer items-center gap-1.5 text-sm">
                      <RadioGroupItem id={`smartphone-video-mode-${mode}`} value={mode} />
                      {SMARTPHONE_VIDEO_MODE_LABELS[mode]}
                    </label>
                  ))}
                </RadioGroup>
                <label htmlFor="smartphone-pan-start" className="flex items-center gap-2 text-xs text-muted-foreground" title="Mode vertical : où le cadrage démarre, en % de la largeur du film (0 = gauche, 50 = centre, 100 = droite). Le doigt déplace ensuite l'image.">
                  Départ du cadrage (%)
                  <Input
                    id="smartphone-pan-start"
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(smartphonePanStartFrom(settings.SMARTPHONE_PAN_START) * 100)}
                    disabled={smartphoneVideoModeFrom(settings.SMARTPHONE_VIDEO_MODE) !== "portrait"}
                    className="h-9 w-20"
                    onChange={(e) => update({ SMARTPHONE_PAN_START: smartphonePanStartFrom((Number(e.target.value) || 0) / 100) })}
                  />
                </label>
              </div>
            </fieldset>
          </TestSettingsFold>

          <RulesFooter barSlot={barSlot} saving={saving}
            changes={dirty ? Math.max(1, countChangedKeys(settings, saved)) : 0}
            onCancel={() => setSettings(saved)} onSave={() => void save()} onRestoreDefaults={restoreDefaults} />
        </>
      )}
    </div>
  );
}
