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
import { loadCinematicStats, refreshCinematicStats } from "@/services/cinematicStats";
import { Button } from "@/components/ui/button";
import { CUE_ALIGNED_HINT } from "@/components/admin/video/cueHint";

const WHEN_KEYS: (keyof VideoTriggerSettings)[] = ["PRESENTATION", "OVERLAY_VIDEO_GAIN_DB", "OVERLAY_CUE_ALIGNED", "MUTE_CINEMATICS_ON_SMARTPHONE"];
const PACE_KEYS: (keyof VideoTriggerSettings)[] = ["MIN_TURNS_BEFORE_FIRST", "MIN_TURNS_BETWEEN", "MAX_PER_SESSION", "MIN_LABELS_REQUIRED"];
const SELECTION_SWITCHES = [
  { key: "RECOUNT_REGEX_FIX", label: "Récit au passé : ignorer les faux passés", hint: "« jamais », « parfait », « je voudrais » ne comptent plus comme du passé. Les récits restent retenus." },
  { key: "RECOUNT_ALLOWS_STRONG_LINK", label: "Pendant un récit, film vu : lien exact permis", hint: "Seulement si le joueur a vu le film. La vidéo doit montrer un mot de la réplique, avec une forte certitude. Jamais d'ambiance pendant un récit." },
  { key: "AMBIANCE_LINK", label: "Lien d'ambiance (émotion, enjeu)", hint: "Sans lien concret, une vidéo qui porte la même émotion ou le même enjeu, aux moments émotionnels ou si le film n'a pas été vu. Demande des étiquettes dans « Vidéos AVA »." },
  { key: "VARIETY_ROTATION", label: "Faire tourner les vidéos", hint: "Les vidéos souvent montrées dans les dernières sessions passent après les autres ; les ex æquo sont mélangées." },
  { key: "VARIETY_RATINGS", label: "Tenir compte des notes", hint: "La note moyenne des testeurs avance ou recule une vidéo. Deux notes 0 avec un personnage, plus nombreuses que les 4 et 5, l'écartent avec lui." },
] as const;
const SELECTION_KEYS: (keyof VideoTriggerSettings)[] = SELECTION_SWITCHES.map((entry) => entry.key);

/** Header and rules of the Cinématiques screen. */
export function CinematicRules({ sync, barSlot }: RulesPanelProps) {
  const [settings, setSettings] = useState<VideoTriggerSettings>(videoTriggerDefaults);
  const [saved, setSaved] = useState<VideoTriggerSettings>(videoTriggerDefaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statsAt, setStatsAt] = useState<{ builtAt: string; sessions: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const s = await loadVideoTriggerSettingsFromDB();
        setSettings(s);
        setSaved(s);
        const stats = await loadCinematicStats();
        if (stats.builtAt) setStatsAt(stats);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const update = (patch: Partial<VideoTriggerSettings>) => setSettings((s) => ({ ...s, ...patch }));

  async function refreshStats() {
    setRefreshing(true);
    try {
      const stats = await refreshCinematicStats();
      setStatsAt(stats);
      toast.success(`Statistiques mises à jour (${stats.sessions} sessions)`);
    } catch (err) {
      toastSaveError(err);
    } finally {
      setRefreshing(false);
    }
  }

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
            <AdminSection title="Quand ça part" description="Comment la vidéo s’insère dans la conversation." modified={modified(WHEN_KEYS)} testId="cinematic-when">
              <fieldset className="border-0 p-0" data-testid="cinematic-presentation" aria-label="Intégration dans la conversation">
                <div className="flex min-h-10 flex-wrap items-center gap-x-6 gap-y-2">
                  <RadioGroup
                    value={presentation}
                    onValueChange={(value) => update({ PRESENTATION: cinematicPresentationFrom(value) as CinematicPresentation })}
                    className="flex flex-wrap items-center gap-x-6 gap-y-1"
                  >
                    <label htmlFor="cinematic-presentation-interrupt" className="flex cursor-pointer items-center gap-1.5 text-sm" title="Après la réponse, fondu au noir, la vidéo seule, puis retour au personnage.">
                      <RadioGroupItem id="cinematic-presentation-interrupt" value="interrupt" />
                      Interrompre
                    </label>
                    <label htmlFor="cinematic-presentation-overlay" className="flex cursor-pointer items-center gap-1.5 text-sm" title="La vidéo remplace l'image du personnage pendant la réponse qui l'a motivée, son atténué. Sans vidéo prête à temps, la réponse reste normale.">
                      <RadioGroupItem id="cinematic-presentation-overlay" value="overlay" />
                      Superposer à la réponse
                    </label>
                  </RadioGroup>
                  <label htmlFor="cinematic-overlay-gain" className="flex items-center gap-2 text-xs text-muted-foreground" title="Superposition seulement. Valeur de départ : −15 dB. Sur iPhone/iPad, le réglage passe par Web Audio ; si la source ne le permet pas, la vidéo y reste muette.">
                    Son sous la voix (dB)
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
                  </label>
                </div>
              </fieldset>
              <label htmlFor="cinematic-overlay-cue" className="flex min-h-10 items-center gap-3 text-sm" title={`Superposition seulement, à la place d'un démarrage au premier mot. ${CUE_ALIGNED_HINT} Éteint par défaut.`}>
                <Switch
                  id="cinematic-overlay-cue"
                  data-testid="cinematic-overlay-cue"
                  checked={settings.OVERLAY_CUE_ALIGNED === true}
                  disabled={!overlay}
                  onCheckedChange={(OVERLAY_CUE_ALIGNED) => update({ OVERLAY_CUE_ALIGNED })}
                />
                Cinématique à la phrase repère
              </label>
              <label htmlFor="cinematic-mute-smartphone" className="flex min-h-10 items-center gap-3 text-sm" title="Smartphone seulement, les deux modes : la cinématique est jouée sans son. Desktop et tablette ne changent pas. À activer si le son reste trop fort sur téléphone.">
                <Switch
                  id="cinematic-mute-smartphone"
                  data-testid="cinematic-mute-smartphone"
                  checked={settings.MUTE_CINEMATICS_ON_SMARTPHONE === true}
                  onCheckedChange={(MUTE_CINEMATICS_ON_SMARTPHONE) => update({ MUTE_CINEMATICS_ON_SMARTPHONE })}
                />
                Cinématiques sans son sur smartphone
              </label>
            </AdminSection>

            <AdminSection title="Choix de la vidéo" description="Corrections de la sélection, éteintes par défaut. Superposition seulement, sauf la première."
              modified={modified(SELECTION_KEYS)} testId="cinematic-selection">
              {SELECTION_SWITCHES.map((entry) => (
                <label key={entry.key} htmlFor={`cinematic-${entry.key}`} className="flex min-h-10 items-center gap-3 text-sm" title={entry.hint}>
                  <Switch id={`cinematic-${entry.key}`} data-testid={`cinematic-${entry.key}`} checked={settings[entry.key] === true}
                    onCheckedChange={(value) => update({ [entry.key]: value })} />
                  {entry.label}
                </label>
              ))}
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <Button type="button" variant="outline" size="sm" disabled={refreshing} onClick={() => void refreshStats()}>
                  {refreshing ? "Calcul…" : "Mettre à jour les statistiques"}
                </Button>
                <span>{statsAt ? `Calculées le ${new Date(statsAt.builtAt).toLocaleString("fr-CH")} sur ${statsAt.sessions} sessions.` : "Jamais calculées : les deux réglages de variété n'ont pas d'effet."}</span>
              </div>
            </AdminSection>

            <AdminSection title="Rythme" description="Commun aux deux modes d’intégration." modified={modified(PACE_KEYS)} testId="cinematic-pace">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <NumberSetting label="Tours avant la 1re" hint="Ex. 3 = aucune vidéo avant le 3e tour de parole."
                  value={settings.MIN_TURNS_BEFORE_FIRST} onChange={(MIN_TURNS_BEFORE_FIRST) => update({ MIN_TURNS_BEFORE_FIRST })} />
                <NumberSetting label="Tours entre deux" hint="Délai de respiration entre cinématiques."
                  value={settings.MIN_TURNS_BETWEEN} onChange={(MIN_TURNS_BETWEEN) => update({ MIN_TURNS_BETWEEN })} />
                <NumberSetting label="Max / session (0 = ∞)" hint="0 = illimité."
                  value={settings.MAX_PER_SESSION} onChange={(MAX_PER_SESSION) => update({ MAX_PER_SESSION })} />
                <NumberSetting label="Labels minimum" hint="Nombre min. de thèmes, sujets ou intentions extraits du tour."
                  value={settings.MIN_LABELS_REQUIRED} onChange={(MIN_LABELS_REQUIRED) => update({ MIN_LABELS_REQUIRED })} />
              </div>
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
