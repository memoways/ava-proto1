import { useState } from "react";
import { Link } from "react-router-dom";
import { activeTestModes, TEST_MODES } from "@/components/admin/testModes/testModes";
import { CUE_ALIGNED_HINT } from "@/components/admin/video/cueHint";
import { CINEMATIC_RULES_KEY, useCinematicRules } from "@/components/admin/video/useVideoRules";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact } from "@/components/adminV2/facts";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import { adminTabPath } from "@/services/adminNavigation";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { cinematicPresentationFrom } from "@/services/cinematicTransition";
import { getDefaultGameplaySettings, type VideoTriggerSettings } from "@/services/settingsService";
import { joinForms } from "../call/joinForms";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { modeText } from "../testModes/modeText";
import { CountField, DefaultsButton, Modified, RulesUnread } from "./RuleParts";
import { SyncCard } from "./SyncCard";
import { useCataloguePage } from "./useCataloguePage";
import { VideoCatalogue } from "./VideoCatalogue";
import { missingSummary, plural, typeWord } from "./videoWords";

/** Edited in « Modes de test »; kept in the same row as the rules. */
const VIDEO_TEST_MODES = TEST_MODES.filter((mode) => mode.source === "video");
const PRESENTATIONS = [
  { value: "overlay", label: "Pendant la réponse, à la place du visage" },
  { value: "interrupt", label: "Après la réponse, seule, la conversation s’arrête" },
];
const DURING = "Seulement « pendant la réponse ».";

export function DecisionsLink() {
  return (
    <p className="adm2-help">
      Pourquoi une vidéo a été choisie ou écartée : <Link className="adm2-link" to={adminTabPath("video-decisions")}>ouvrir l’onglet Décisions vidéo</Link>.
    </p>
  );
}

/** « Cinématiques »: when a video starts during the call, and the videos themselves. */
export default function CinematicsPage() {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<VideoTriggerSettings>(CINEMATIC_RULES_KEY, names));
  const rules = useCinematicRules({ saveChanged });
  const { settings, saved, loading, modified } = rules;
  const readable = useRead(checkSettingsReadable);
  const page = useCataloguePage("cinematics", confirm, names);
  const { catalogue } = page;
  const form = useSettingForm({ value: settings, saved, setValue: rules.setSettings, names });
  const overlay = cinematicPresentationFrom(settings.PRESENTATION) === "overlay";
  const during = overlay ? undefined : DURING;

  const videos = catalogue.visibleTriggers;
  const playable = videos.filter((video) => video.video_url).length;
  const types = [...new Set(videos.map((video) => video.type))].map((type) => plural(videos.filter((video) => video.type === type).length, typeWord(type).toLowerCase(), typeWord(type).toLowerCase()));
  const missing = missingSummary(videos);
  const incomplete = videos.filter((video) => missingSummary([video]).length > 0).length;
  const never = videos.filter((video) => !catalogue.playById.get(video.id)?.plays).length;
  const active = activeTestModes({ gameplay: getDefaultGameplaySettings(), video: saved });
  const known = !loading && !readable.error;

  const testMode = (name: string, value: unknown) => {
    const mode = VIDEO_TEST_MODES.find(({ path }) => path[0] === name);
    return mode ? { label: `${settingFact(mode.id).label} (mode de test)`, text: modeText(mode.id, value) } : null;
  };

  return (
    <div className="adm2-stack" data-testid="cinematics-page">
      {dialog}
      <ChangesInBar form={joinForms([form, page.form])} disabled={loading} />
      <RulesUnread error={readable.error} />
      {active.length > 0 ? (
        <section className="adm2-notice adm2-line" aria-label="Mode test actif">
          <span><strong>Mode test actif</strong> · {active.map((mode) => `${settingFact(mode.id).label} : ${modeText(mode.id, saved[mode.path[0] as keyof VideoTriggerSettings])}`).join(" · ")}</span>
          <Link className="adm2-button" to={adminV2TabPath("modes-test")}>Modes de test</Link>
        </section>
      ) : null}
      <div className="adm2-stats">
        <Stat label="Pendant l’appel" value={known ? (saved.ENABLED ? "Allumées" : "Éteintes") : null} state={known && !saved.ENABLED ? { tone: "watch", text: "Aucune cinématique en jeu" } : undefined}
          detail={known ? `À partir du tour ${saved.MIN_TURNS_BEFORE_FIRST}, ${plural(saved.MIN_TURNS_BETWEEN, "tour")} d’écart` : undefined} />
        <Stat label="Cinématiques prêtes à jouer" help="Avec un média chez Gumlet. Seules les vidéos « En ligne » dans Notion sont dans la liste."
          value={page.read ? `${playable} sur ${videos.length}` : null} detail={page.read ? types.join(" · ") : undefined} />
        <Stat label="À compléter" value={page.read ? String(incomplete) : null} state={page.read && incomplete === 0 && videos.length > 0 ? { tone: "ok", text: "Rien ne manque" } : undefined}
          detail={page.read ? missing.map(({ part, count }) => `${part} : ${count}`).join(" · ") : undefined} />
        <Stat label="Jamais jouées" help="Sur les 30 derniers jours." value={!catalogue.playsLoaded ? "…" : page.read && !catalogue.playsUnreadable ? String(never) : null}
          detail={catalogue.playsUnreadable ? "Lectures non lues." : undefined} />
      </div>
      <SyncCard onSynced={catalogue.refresh} confirm={confirm} />
      {loading ? <p className="adm2-empty">Lecture des règles…</p> : (
        <div className="adm2-stack" data-testid="cinematic-rules">
          <div className="adm2-cards">
            <SettingCard title="Ce que voit le joueur" help="Quand et à quel rythme une vidéo part pendant l’appel.">
              <SettingField form={form} id="cinematiques-enabled" path={["ENABLED"]} />
              <SettingField form={form} id="cinematiques-presentation" path={["PRESENTATION"]} options={PRESENTATIONS} stacked
                more="Pendant : le son de la vidéo est atténué, et elle va jusqu’au bout." />
              <SettingField form={form} id="cinematiques-told-moment" path={["TOLD_MOMENT"]} blocked={during}
                more="D’abord l’extrait de ce moment (film pas vu, extrait pas encore montré), sinon sa cinématique, sinon aucune image. Si rien n’est raconté, une image générale reste possible, ou une ambiance quand le personnage parle de lui au présent (« je ne sais pas », « j’ai peur »). Si une cinématique est à l’écran, l’extrait attend sa fin." />
              <SettingField form={form} id="cinematiques-told-moment-fallback" path={["TOLD_MOMENT_FALLBACK"]}
                blocked={during ?? (settings.TOLD_MOMENT === true ? undefined : "Seulement avec « L’image suit le moment raconté ».")} />
              <Modified count={modified(["ENABLED", "PRESENTATION", "TOLD_MOMENT", "TOLD_MOMENT_FALLBACK"])} />
            </SettingCard>
            <SettingCard title="Rythme">
              <CountField form={form} id="cinematiques-min-turns-before-first" path={["MIN_TURNS_BEFORE_FIRST"]} />
              <CountField form={form} id="cinematiques-min-turns-between" path={["MIN_TURNS_BETWEEN"]} />
              <Modified count={modified(["MIN_TURNS_BEFORE_FIRST", "MIN_TURNS_BETWEEN"])} />
            </SettingCard>
          </div>
          <div>
            <Fold title="Récit et film pas vu" count={6}
              changed={form.count(["MEMORY_LINK"], ["RECOUNT_SPACING"], ["MIN_TURNS_BETWEEN_RECOUNT"], ["UNSEEN_BALANCE"], ["UNSEEN_CINEMATICS_AHEAD"], ["UNSEEN_MIN_TURNS_AFTER_VIDEO"])}>
              <div className="adm2-cards">
                <SettingCard title="Pendant un récit">
                  <SettingField form={form} id="cinematiques-memory-link" path={["MEMORY_LINK"]}
                    blocked={during ?? (settings.TOLD_MOMENT === true ? "Remplacé par « L’image suit le moment raconté »." : undefined)}
                    more="Jamais une cinématique d’un jour plus tardif que celui raconté ; une ambiance seulement si la vidéo est celle du personnage." />
                  <SettingField form={form} id="cinematiques-recount-spacing" path={["RECOUNT_SPACING"]}
                    more="Même moment : même jour du film que la dernière cinématique, ou le jour suivant. Ailleurs, l’écart habituel." />
                  <CountField form={form} id="cinematiques-min-turns-between-recount" path={["MIN_TURNS_BETWEEN_RECOUNT"]} min={1} round
                    blocked={settings.RECOUNT_SPACING === true ? undefined : "Seulement avec « Écart plus court pendant un récit »."} />
                  <Modified count={modified(["MEMORY_LINK", "RECOUNT_SPACING", "MIN_TURNS_BETWEEN_RECOUNT"])} />
                </SettingCard>
                <SettingCard title="Joueur qui n’a pas vu le film">
                  <SettingField form={form} id="cinematiques-unseen-balance" path={["UNSEEN_BALANCE"]}
                    more="Un écart est aussi laissé après toute vidéo, extrait compris. Le choix des vidéos ne change pas." />
                  <CountField form={form} id="cinematiques-unseen-cinematics-ahead" path={["UNSEEN_CINEMATICS_AHEAD"]} more="0 : aucune avant le premier extrait."
                    blocked={settings.UNSEEN_BALANCE === true ? undefined : "Seulement avec « Film pas vu : les extraits d’abord »."} />
                  <CountField form={form} id="cinematiques-unseen-min-turns-after-video" path={["UNSEEN_MIN_TURNS_AFTER_VIDEO"]}
                    blocked={settings.UNSEEN_BALANCE === true ? undefined : "Seulement avec « Film pas vu : les extraits d’abord »."} />
                  <Modified count={modified(["UNSEEN_BALANCE", "UNSEEN_CINEMATICS_AHEAD", "UNSEEN_MIN_TURNS_AFTER_VIDEO"])} />
                </SettingCard>
              </div>
            </Fold>
            <Fold title="Limite, départ et son" count={4} changed={form.count(["MAX_PER_SESSION"], ["OVERLAY_CUE_ALIGNED"], ["OVERLAY_VIDEO_GAIN_DB"], ["MUTE_CINEMATICS_ON_SMARTPHONE"])}>
              <section className="adm2-card" aria-label="Limite, départ et son">
                <CountField form={form} id="cinematiques-max-per-session" path={["MAX_PER_SESSION"]} />
                <SettingField form={form} id="cinematiques-overlay-cue-aligned" path={["OVERLAY_CUE_ALIGNED"]} blocked={during} more={CUE_ALIGNED_HINT} />
                <CountField form={form} id="cinematiques-overlay-video-gain" path={["OVERLAY_VIDEO_GAIN_DB"]} min={-60} max={0} blocked={during}
                  more="Valeur de départ : −15 dB. Sur iPhone et iPad, la vidéo reste muette si sa source ne permet pas ce réglage." />
                <SettingField form={form} id="cinematiques-mute-smartphone" path={["MUTE_CINEMATICS_ON_SMARTPHONE"]} />
                <Modified count={modified(["MAX_PER_SESSION", "OVERLAY_CUE_ALIGNED", "OVERLAY_VIDEO_GAIN_DB", "MUTE_CINEMATICS_ON_SMARTPHONE"])} />
              </section>
            </Fold>
            <Fold title="Réglages experts" count={2} changed={form.count(["PRELOAD"])}>
              <section className="adm2-card" aria-label="Réglages experts">
                <SettingField form={form} id="cinematiques-preload" path={["PRELOAD"]} blocked={during}
                  more="Le souvenir raconté puis les 3 meilleures vidéos, sans rien montrer. Éteint : la vidéo se charge au moment du choix." />
                <SettingField form={form} id="cinematiques-ambiance-link" path={["AMBIANCE_LINK"]}
                  blocked={during ?? (settings.TOLD_MOMENT === true || settings.MEMORY_LINK === true
                    ? `Sans effet : « ${settings.TOLD_MOMENT === true ? "L’image suit le moment raconté" : "Montrer le souvenir raconté, dans l’ordre"} » permet déjà l’ambiance quand le personnage parle de lui au présent.` : undefined)} />
                <Modified count={modified(["PRELOAD"])} />
              </section>
            </Fold>
            <Fold title="Modes de test" note={active.length > 0 ? "actifs, lecture seule" : "lecture seule"}>
              <section className="adm2-card" aria-label="Modes de test vidéo">
                <ul className="adm2-lines">
                  {VIDEO_TEST_MODES.map((mode) => (
                    <li key={mode.id}>{settingFact(mode.id).label} : <strong>{modeText(mode.id, saved[mode.path[0] as keyof VideoTriggerSettings])}</strong></li>
                  ))}
                </ul>
                <Link className="adm2-link" to={adminV2TabPath("modes-test")}>Changer dans Modes de test</Link>
              </section>
            </Fold>
          </div>
          <div className="adm2-actions adm2-actions-end">
            <DefaultsButton rules={rules} form={form} confirm={confirm} including="modes de test vidéo compris" other={testMode} disabled={!known} />
          </div>
        </div>
      )}
      <VideoCatalogue page={page} title="Cinématiques" />
      <DecisionsLink />
    </div>
  );
}
