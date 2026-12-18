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
import { CINEMATIC_SETTING_GROUPS, cinematicGroupKeys, type CinematicSettingGroup } from "@/components/admin/video/cinematicSettingGroups";

const group = (id: CinematicSettingGroup["id"]) => CINEMATIC_SETTING_GROUPS.find((entry) => entry.id === id)!;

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
            <AdminSection title={group("choice").title} description={group("choice").description} modified={modified(cinematicGroupKeys("choice"))} testId="cinematic-choice">
              <fieldset className="border-0 p-0" data-testid="cinematic-presentation" aria-label="Comment la vidéo apparaît">
                <p className="text-xs font-medium text-muted-foreground">Comment le plan entre</p>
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
              <label htmlFor="cinematic-memory-link" className="flex min-h-10 items-center gap-3 text-sm" title="Pendant la réponse seulement. Allumé : si le personnage raconte un souvenir qui a sa cinématique (« Timeline »), elle passe d'abord ; jamais une cinématique d'un jour plus tardif que celui raconté ; une ambiance seulement si la vidéo est celle du personnage. Éteint : choix actuel.">
                <Switch
                  id="cinematic-memory-link"
                  data-testid="cinematic-memory-link"
                  checked={settings.MEMORY_LINK === true}
                  disabled={!overlay || settings.TOLD_MOMENT === true}
                  onCheckedChange={(MEMORY_LINK) => update({ MEMORY_LINK })}
                />
                Montrer le souvenir raconté, dans l'ordre du récit
              </label>
              <label htmlFor="cinematic-told-moment" className="flex min-h-10 items-center gap-3 text-sm" title="Pendant la réponse seulement. Allumé : extraits et cinématiques suivent le moment que le personnage raconte. D'abord l'extrait de ce moment (film pas vu, extrait pas encore montré), sinon sa cinématique, sinon aucune image. Si rien n'est raconté, les images générales et les ambiances gardent leurs règles. Si une cinématique est à l'écran, l'extrait attend sa fin. Remplace le réglage du dessus. Éteint : choix actuel.">
                <Switch
                  id="cinematic-told-moment"
                  data-testid="cinematic-told-moment"
                  checked={settings.TOLD_MOMENT === true}
                  disabled={!overlay}
                  onCheckedChange={(TOLD_MOMENT) => update({ TOLD_MOMENT })}
                />
                L'image suit le moment raconté (extraits et cinématiques)
              </label>
            </AdminSection>

            <AdminSection title={group("rhythm").title} description={group("rhythm").description} modified={modified(cinematicGroupKeys("rhythm"))} testId="cinematic-rhythm">
              <div className="grid grid-cols-3 gap-3">
                <NumberSetting label="Premier plan au tour" hint="Ex. 3 = aucune cinématique avant le 3e tour de parole."
                  value={settings.MIN_TURNS_BEFORE_FIRST} onChange={(MIN_TURNS_BEFORE_FIRST) => update({ MIN_TURNS_BEFORE_FIRST })} />
                <NumberSetting label="Tours entre deux plans" hint="Le temps de respirer entre deux cinématiques."
                  value={settings.MIN_TURNS_BETWEEN} onChange={(MIN_TURNS_BETWEEN) => update({ MIN_TURNS_BETWEEN })} />
                <NumberSetting label="Maximum par appel (0 = sans limite)" hint="Une même cinématique n'est jamais montrée deux fois dans un appel."
                  value={settings.MAX_PER_SESSION} onChange={(MAX_PER_SESSION) => update({ MAX_PER_SESSION })} />
              </div>
              <div className="flex min-h-10 flex-wrap items-center gap-3">
                <label htmlFor="cinematic-recount-spacing" className="flex items-center gap-3 text-sm" title="Allumé : quand le personnage continue de raconter le même moment (même jour du film que lors de la dernière cinématique, ou le jour suivant), l'écart entre deux plans devient plus court. Ailleurs, l'écart habituel. Éteint : l'écart habituel partout, comme avant.">
                  <Switch
                    id="cinematic-recount-spacing"
                    data-testid="cinematic-recount-spacing"
                    checked={settings.RECOUNT_SPACING === true}
                    onCheckedChange={(RECOUNT_SPACING) => update({ RECOUNT_SPACING })}
                  />
                  Écart plus court pendant un récit
                </label>
                <label htmlFor="cinematic-recount-between" className="flex items-center gap-2 text-xs text-muted-foreground" title="Jamais plus long que l'écart habituel.">
                  Tours entre deux plans du même récit
                  <Input
                    id="cinematic-recount-between"
                    data-testid="cinematic-recount-between"
                    type="number"
                    min={1}
                    max={10}
                    step={1}
                    value={settings.MIN_TURNS_BETWEEN_RECOUNT}
                    disabled={settings.RECOUNT_SPACING !== true}
                    className="h-9 w-20"
                    onChange={(e) => update({ MIN_TURNS_BETWEEN_RECOUNT: Math.max(1, Math.round(Number(e.target.value) || 1)) })}
                  />
                </label>
              </div>
              <div className="space-y-2">
                <label htmlFor="cinematic-unseen-balance" className="flex min-h-10 items-center gap-3 text-sm" title="Parcours « film pas vu » seulement, si les extraits sont actifs. Allumé : les cinématiques ne prennent jamais trop d'avance sur les extraits déjà montrés, et laissent un écart après toute vidéo, extrait compris. Le choix des vidéos ne change pas. Éteint : les réglages du dessus, comme avant.">
                  <Switch
                    id="cinematic-unseen-balance"
                    data-testid="cinematic-unseen-balance"
                    checked={settings.UNSEEN_BALANCE === true}
                    onCheckedChange={(UNSEEN_BALANCE) => update({ UNSEEN_BALANCE })}
                  />
                  Film pas vu : les extraits d'abord
                </label>
                {settings.UNSEEN_BALANCE === true ? (
                  <div className="grid grid-cols-2 gap-3">
                    <NumberSetting label="Cinématiques d'avance sur les extraits" hint="1 = une seule avant le premier extrait, puis une de plus par extrait montré. 0 = aucune avant le premier extrait."
                      value={settings.UNSEEN_CINEMATICS_AHEAD} onChange={(UNSEEN_CINEMATICS_AHEAD) => update({ UNSEEN_CINEMATICS_AHEAD })} />
                    <NumberSetting label="Tours après une vidéo, extrait compris" hint="Ex. 2 = un tour sans cinématique après chaque extrait ou cinématique."
                      value={settings.UNSEEN_MIN_TURNS_AFTER_VIDEO} onChange={(UNSEEN_MIN_TURNS_AFTER_VIDEO) => update({ UNSEEN_MIN_TURNS_AFTER_VIDEO })} />
                  </div>
                ) : null}
              </div>
            </AdminSection>

            <AdminSection title={group("start").title} description={group("start").description} modified={modified(cinematicGroupKeys("start"))} testId="cinematic-start">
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
              <label htmlFor="cinematic-preload" className="flex min-h-10 items-center gap-3 text-sm" title="Pendant la réponse seulement. Allumé : dès que le choix commence, le début des vidéos possibles (le souvenir raconté, puis les 3 meilleures) est préparé, sans rien montrer. Éteint : la vidéo se charge au moment du choix, comme avant.">
                <Switch
                  id="cinematic-preload"
                  data-testid="cinematic-preload"
                  checked={settings.PRELOAD === true}
                  disabled={!overlay}
                  onCheckedChange={(PRELOAD) => update({ PRELOAD })}
                />
                Préparer les plans pendant le choix
              </label>
            </AdminSection>

            <AdminSection title={group("sound").title} description={group("sound").description} modified={modified(cinematicGroupKeys("sound"))} testId="cinematic-sound">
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
              <InfoHint text="Pour tester les cinématiques en connaissance de cause : un bandeau le rappelle en jeu, et six pastilles 0 à 5 permettent de noter chaque cinématique et chaque extrait du film pendant sa lecture (0 contresens, 1 gratuite, 2 faible, 3 acceptable, 4 juste, 5 renforce vraiment le moment). La note va dans le journal, jamais au personnage. Éteint par défaut, réglé pour cet environnement." />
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
