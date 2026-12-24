import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { activeTestModes, TEST_MODES, testModeValue, usualTestMode, type TestMode } from "@/components/admin/testModes/testModes";
import { useTestModeSettings, type TestModeSettings } from "@/components/admin/testModes/useTestModeSettings";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact } from "@/components/adminV2/facts";
import { NumberInput, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { useRead } from "@/components/adminV2/useRead";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { SOFT_INTERRUPT_MAX_MS } from "@/services/handsFreeVoice";
import { loadGameplaySettingsFromDB, loadVideoTriggerSettingsFromDB, type GameplaySettings, type VideoTriggerSettings } from "@/services/settingsService";
import { smartphonePanStartFrom } from "@/services/videoFraming";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { joinForms } from "../call/joinForms";
import { MODE_OPTIONS, modeText, panPercent } from "./modeText";

const NEEDS_OPEN_MIC = "Sans effet tant que « Micro toujours ouvert » est éteint (page Appel & rythme).";
const NEEDS_VERTICAL = "Sans effet tant que le format n’est pas vertical.";
const MORE: Partial<Record<TestMode["id"], string>> = {
  "modes-test-live-test-mode": "0 contresens, 1 gratuite, 2 faible, 3 acceptable, 4 juste, 5 renforce vraiment le moment. La note va dans le journal, jamais au personnage.",
};
/** Why a mode changes nothing with these settings. */
const withoutEffect = ({ gameplay, video }: TestModeSettings, { path }: TestMode): string | undefined =>
  path[0] === "VOICE_HANDS_FREE" && !gameplay.VOICE_HANDS_FREE.enabled ? NEEDS_OPEN_MIC
    : path[0] === "SMARTPHONE_PAN_START" && video.SMARTPHONE_VIDEO_MODE !== "portrait" ? NEEDS_VERTICAL : undefined;
const mode = (id: TestMode["id"]) => TEST_MODES.find((candidate) => candidate.id === id)!;

/** « Modes de test » of the new admin: switches kept for the team, on two settings objects saved from one bar. */
export default function TestModesPage() {
  const { environmentId } = useAdminEnvironment();
  const { confirm, dialog } = useConfirm();
  const confirmLeave = useConfirmLeave();
  const names = useFieldNames();
  const [savers] = useState(() => ({
    gameplay: changedFieldsSaver<GameplaySettings>("ava_gameplay_settings", names),
    video: changedFieldsSaver<VideoTriggerSettings>("ava_video_trigger_settings", names),
  }));
  const { value, saved, setValue, receive, problem } = useTestModeSettings(savers);
  const [readings, setReadings] = useState(0);
  useHoldPage(readings > 0);
  const read = useRead(useCallback(async () => {
    setReadings((count) => count + 1);
    try {
      await checkSettingsReadable();
      const [gameplay, video] = await Promise.all([loadGameplaySettingsFromDB(), loadVideoTriggerSettingsFromDB()]);
      receive({ gameplay, video });
      return true;
    } finally {
      setReadings((count) => count - 1);
    }
  }, [receive]));
  const forms = {
    gameplay: useSettingForm({ value: value.gameplay, saved: saved.gameplay, names, setValue: (update) => setValue((current) => ({ ...current, gameplay: update(current.gameplay) })) }),
    video: useSettingForm({ value: value.video, saved: saved.video, names, setValue: (update) => setValue((current) => ({ ...current, video: update(current.video) })) }),
  };

  const environment = ENVIRONMENTS.find(({ id }) => id === environmentId)?.label ?? environmentId;
  const active = activeTestModes(saved);
  const unusual = TEST_MODES.filter((candidate) => testModeValue(value, candidate) !== usualTestMode(candidate));
  const listed = TEST_MODES.filter((candidate) => unusual.includes(candidate) || testModeValue(saved, candidate) !== usualTestMode(candidate));
  const putBack = async (modes: readonly TestMode[], title: string) => {
    if (!await confirm({ title, text: "Le jeu ne change qu’après « Enregistrer ».", action: "Remettre" })) return;
    for (const candidate of modes) forms[candidate.source].set(candidate.path, usualTestMode(candidate));
  };

  const field = (id: TestMode["id"], props: Partial<Parameters<typeof SettingField>[0]> = {}) => {
    const { source, path } = mode(id);
    return (
      <SettingField key={id} form={forms[source]} id={id} path={path} options={MODE_OPTIONS[id]} blocked={withoutEffect(value, mode(id))} show={(shown) => modeText(id, shown)}
        more={<>{MORE[id]} Valeur habituelle : {modeText(id, usualTestMode(mode(id)))}.</>} {...props} />
    );
  };

  return (
    <div className="adm2-stack" data-testid="test-modes-page">
      {dialog}
      <ChangesInBar form={joinForms([forms.gameplay, forms.video])} disabled={!read.value} />
      <div className="adm2-line">
        <p className="adm2-help">
          Ces modes agissent sur le jeu de cet environnement : <strong>{environment}</strong>.{" "}
          {environmentId === "prod" ? "C’est celui du public." : "La production n’est pas touchée."}
        </p>
        <button type="button" className="adm2-button" onClick={() => confirmLeave(read.reload)}>Actualiser</button>
      </div>
      {read.error ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">
          Modes de test non lus ({read.error}). {read.value ? "Ce qui est affiché peut dater." : "On ne sait pas lesquels sont actifs, et rien ne peut être enregistré."}
        </p>
      ) : null}
      {problem ? <p role="alert" className="adm2-notice adm2-notice-bad">{problem} Vos changements non enregistrés restent affichés.</p> : null}
      {!read.value ? (read.error ? null : <p className="adm2-help" role="status">Chargement…</p>) : (
        <>
          <section className="adm2-card" aria-label="Modes actifs">
            <div className="adm2-card-head">
              <h2>{active.length === 0 ? "Aucun mode actif" : active.length === 1 ? "1 mode actif" : `${active.length} modes actifs`}</h2>
              <span className={`adm2-tag ${active.length ? "adm2-tag-watch" : "adm2-tag-ok"}`}>{active.length ? "À éteindre avant d’ouvrir au public" : "Rien à éteindre"}</span>
              {unusual.length > 0 ? (
                <span className="adm2-push">
                  <button type="button" className="adm2-button" onClick={() => void putBack(unusual, "Remettre tous les modes à leur valeur habituelle ?")}>Tout remettre</button>
                </span>
              ) : null}
            </div>
            {listed.length === 0 ? <p className="adm2-help">Tout est à sa valeur habituelle.</p> : (
              <ul className="adm2-items">
                {listed.map((candidate) => {
                  const { label } = settingFact(candidate.id);
                  const idle = withoutEffect(saved, candidate);
                  const [now, next, usual] = [testModeValue(saved, candidate), testModeValue(value, candidate), usualTestMode(candidate)];
                  return (
                    <li key={candidate.id}>
                      <div className="adm2-line">
                        <div>
                          <span className="adm2-item-name"><strong>{label}</strong></span>
                          <p className="adm2-help">
                            {idle ? "Réglé" : "En jeu"} : <strong>{modeText(candidate.id, now)}</strong> · habituel : {modeText(candidate.id, usual)}
                            {next === now ? null : <> · à enregistrer : <strong>{modeText(candidate.id, next)}</strong></>}
                          </p>
                          {idle && now !== usual ? <p className="adm2-help">{idle}</p> : null}
                        </div>
                        {next === usual ? null : (
                          <button type="button" className="adm2-button" aria-label={`Remettre : ${label}`}
                            onClick={() => void putBack([candidate], `Remettre « ${label} » à sa valeur habituelle ?`)}>Remettre</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <div className="adm2-split">
            <SettingCard title="Voix et interruptions">
              {field("modes-test-voix-gradium-directe")}
              {field("modes-test-voix-premiere-phrase")}
              {field("modes-test-detection-interruption")}
              {field("modes-test-silence-depuis")}
              {field("modes-test-interruption-douce", {
                children: ({ value: shown, onChange, ...input }) => (
                  <>
                    <NumberInput {...input} min={0} max={SOFT_INTERRUPT_MAX_MS} step={100} value={Number(shown ?? 0)}
                      onChange={(next) => onChange(Math.min(SOFT_INTERRUPT_MAX_MS, Math.max(0, Math.round(next ?? 0))))} />
                    <span className="adm2-unit">ms</span>
                  </>
                ),
              })}
            </SettingCard>
            <div className="adm2-stack">
              <SettingCard title="Cinématiques">{field("modes-test-live-test-mode")}</SettingCard>
              <SettingCard title="Vidéo sur téléphone">
                {field("modes-test-smartphone-video-mode", { stacked: true })}
                {field("modes-test-smartphone-pan-start", {
                  children: ({ value: shown, onChange, ...input }) => (
                    <>
                      <NumberInput {...input} min={0} max={100} step={5} value={panPercent(shown)} onChange={(next) => onChange(smartphonePanStartFrom((next ?? 0) / 100))} />
                      <span className="adm2-unit">%</span>
                    </>
                  ),
                })}
              </SettingCard>
            </div>
          </div>
          <p className="adm2-help">
            Réglages durables : <Link className="adm2-link" to={adminV2TabPath("gamemaster")}>Appel & rythme</Link>, <Link className="adm2-link" to={adminV2TabPath("video-triggers")}>Cinématiques</Link>.
          </p>
        </>
      )}
    </div>
  );
}
