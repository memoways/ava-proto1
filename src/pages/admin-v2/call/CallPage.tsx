import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useCallSettings } from "@/components/admin/call/useCallSettings";
import { useNewsletterSettings } from "@/components/admin/call/useNewsletterSettings";
import { activeTestModes, testModeValue } from "@/components/admin/testModes/testModes";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact } from "@/components/adminV2/facts";
import { Fold } from "@/components/adminV2/Levels";
import { NumberInput, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { useRead } from "@/components/adminV2/useRead";
import { MAX_SESSION_DURATION_SECONDS, MIN_SESSION_DURATION_SECONDS } from "@/config/experienceRuntime";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { CALL_FAREWELL_MAX_PHRASE_CHARS, CALL_FAREWELL_MAX_PHRASES, normalizeCallFarewellPhrases } from "@/services/callFarewell";
import { loadGameplaySettingsFromDB, normalizeCallShortcutExchanges, type GameplaySettings, type NewsletterSettings } from "@/services/settingsService";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { modeText } from "../testModes/modeText";
import { joinForms } from "./joinForms";

const VOICE = "VOICE_HANDS_FREE";
const NEEDS_OPEN_MIC = "Seulement avec « Micro toujours ouvert ».";
const callLength = (seconds: number) => `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} s` : ""}`;

/** « Appel & rythme » of the new admin, in the order of a call. Same logic as the current panel. */
export default function CallPage() {
  const confirmLeave = useConfirmLeave();
  const names = useFieldNames();
  const [savers] = useState(() => ({
    call: changedFieldsSaver<GameplaySettings>("ava_gameplay_settings", names),
    newsletter: changedFieldsSaver<NewsletterSettings>("ava_newsletter_settings", names),
  }));
  const { gameplay, setGameplay, savedGameplay, receive, voice } = useCallSettings({ saveChanged: savers.call, label: "Appel & rythme" });
  const newsletter = useNewsletterSettings({ saveChanged: savers.newsletter });
  const { load: loadNewsletter } = newsletter;
  const [readings, setReadings] = useState(0);
  useHoldPage(readings > 0);
  const read = useRead(useCallback(async () => {
    setReadings((count) => count + 1);
    try {
      await checkSettingsReadable();
      const [settings] = await Promise.all([loadGameplaySettingsFromDB(), loadNewsletter()]);
      receive(settings);
      return true;
    } finally {
      setReadings((count) => count - 1);
    }
  }, [loadNewsletter, receive]));
  const form = useSettingForm({ value: gameplay, saved: savedGameplay, setValue: setGameplay, names });
  const news = useSettingForm({ value: newsletter.settings, saved: newsletter.saved, setValue: newsletter.setSettings, names });

  const typed = gameplay.CALL_FAREWELL_PHRASES;
  const dropped = typed.length === 0 ? 0 : typed.length - normalizeCallFarewellPhrases(typed).length;
  const micClosed = voice.enabled ? undefined : NEEDS_OPEN_MIC;

  return (
    <div className="adm2-stack" data-testid="call-page">
      <ChangesInBar form={joinForms([form, news])} disabled={!read.value} />
      <div className="adm2-line">
        <p className="adm2-help">Pris en compte au début de chaque nouvelle partie. Les parties en cours gardent leurs réglages.</p>
        <button type="button" className="adm2-button" onClick={() => confirmLeave(read.reload)}>Actualiser</button>
      </div>
      {read.error ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">
          Réglages de l’appel non lus ({read.error}). {read.value ? "Ce qui est affiché peut dater." : "Rien ne peut être enregistré."}
        </p>
      ) : null}
      {!read.value ? (read.error ? null : <p className="adm2-help" role="status">Chargement…</p>) : (
        <>
          <CallFlow gameplay={gameplay} />
          <ActiveModes gameplay={savedGameplay} />
          <SettingCard title="L’essentiel">
            <SettingField form={form} id="appel-duree-session" path={["TIMEOUT_SECONDS"]} show={(value) => callLength(Number(value))}>
              {({ value, onChange, ...field }) => (
                <>
                  <input {...field} type="range" className="adm2-range" min={MIN_SESSION_DURATION_SECONDS} max={MAX_SESSION_DURATION_SECONDS} step={30}
                    value={Number(value)} aria-valuetext={callLength(Number(value))} onChange={(event) => onChange(Number(event.target.value))} />
                  <span className="adm2-range-value">{callLength(Number(value))}</span>
                </>
              )}
            </SettingField>
            <SettingField form={form} id="appel-micro-ouvert" path={[VOICE, "enabled"]} />
            <SettingField form={form} id="appel-questionnaire-fin" path={["SHOW_QUESTIONNAIRE"]} />
            <SettingField form={form} id="appel-qui-est-qui" path={["SHOW_WHO_IS_WHO"]} />
          </SettingCard>
          <div>
            <Fold title="Prise de parole" count={4}
              changed={form.count([VOICE, "endOfSpeechMs"], [VOICE, "hesitationExtraMs"], [VOICE, "bargeInEnabled"], [VOICE, "bargeInMinWords"])}>
              <section className="adm2-card" aria-label="Prise de parole">
                <SettingField form={form} id="appel-silence-reponse" path={[VOICE, "endOfSpeechMs"]} blocked={micClosed} />
                <SettingField form={form} id="appel-attente-hesitation" path={[VOICE, "hesitationExtraMs"]} blocked={micClosed} />
                <SettingField form={form} id="appel-couper-parole" path={[VOICE, "bargeInEnabled"]} blocked={micClosed} />
                <SettingField form={form} id="appel-mots-interrompre" path={[VOICE, "bargeInMinWords"]}
                  blocked={micClosed ?? (voice.bargeInEnabled ? undefined : "Seulement si le joueur peut couper la parole.")} />
              </section>
            </Fold>
            <Fold title="Appeler un autre personnage" count={1} changed={form.count(["CALL_SHORTCUT_AFTER_EXCHANGES"])}>
              <section className="adm2-card" aria-label="Appeler un autre personnage">
                <SettingField form={form} id="appel-raccourci-echanges" path={["CALL_SHORTCUT_AFTER_EXCHANGES"]}>
                  {({ value, onChange, ...field }) => (
                    <>
                      <NumberInput {...field} min={settingFact("appel-raccourci-echanges").min} max={settingFact("appel-raccourci-echanges").max} step={1}
                        value={Number(value)} onChange={(next) => onChange(normalizeCallShortcutExchanges(next))} />
                      <span className="adm2-unit">échanges</span>
                    </>
                  )}
                </SettingField>
              </section>
            </Fold>
            <Fold title="Au revoir" note="1 réglage expert" changed={form.count(["CALL_FAREWELL_PHRASES"])}>
              <section className="adm2-card" aria-label="Au revoir">
                <SettingField form={form} id="appel-formules-au-revoir" path={["CALL_FAREWELL_PHRASES"]} rows={8}
                  more={`${CALL_FAREWELL_MAX_PHRASES} formules au plus, ${CALL_FAREWELL_MAX_PHRASE_CHARS} caractères chacune.`} />
                {typed.length === 0 ? <p className="adm2-help" role="status">Liste vide : la liste par défaut sera reprise.</p>
                  : dropped > 0 ? <p className="adm2-help" role="status">{dropped > 1 ? `${dropped} formules ne seront pas gardées` : "1 formule ne sera pas gardée"} : en double, trop longue ou en trop.</p> : null}
              </section>
            </Fold>
            <Fold title="Questionnaire et nouvelles" count={2} changed={form.count(["QUESTIONNAIRE_MODE"]) + news.count(["ENABLED"])}>
              <section className="adm2-card" aria-label="Questionnaire et nouvelles">
                <SettingField form={form} id="appel-questionnaire-voix" path={["QUESTIONNAIRE_MODE"]} show={(value) => (value === "conversational" ? "Oui" : "Non")}
                  blocked={gameplay.SHOW_QUESTIONNAIRE ? undefined : "Seulement avec « Questionnaire à la fin »."}>
                  {({ value, onChange, ...field }) => (
                    <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={value === "conversational"}
                      onChange={(event) => onChange(event.target.checked ? "conversational" : "prd4")} />
                  )}
                </SettingField>
                <SettingField form={news} id="appel-newsletter" path={["ENABLED"]} />
              </section>
            </Fold>
          </div>
          <section className="adm2-card" aria-label="Réglé ailleurs">
            <div className="adm2-card-head"><h2>Réglé ailleurs</h2></div>
            <ul className="adm2-lines">
              <li>Qui peut être appelé : <Link className="adm2-link" to={adminV2TabPath("character-runtime")}>Personnages</Link></li>
              <li>Longueur des réponses et vitesse à laquelle il se confie : <Link className="adm2-link" to={adminV2TabPath("character-attitude")}>Attitude et parole</Link></li>
              <li>Essais sur la voix et l’interruption : <Link className="adm2-link" to={adminV2TabPath("modes-test")}>Modes de test</Link></li>
            </ul>
          </section>
          <p className="adm2-help">
            À savoir : la parole du joueur s’affiche en direct puis après envoi ; le personnage répond à la voix, sans sous-titres. Ce comportement est fixe.
          </p>
        </>
      )}
    </div>
  );
}

/** What the player goes through with the settings on the page, saved or not. */
function CallFlow({ gameplay }: { gameplay: GameplaySettings }) {
  const { TIMEOUT_SECONDS, SHOW_QUESTIONNAIRE, QUESTIONNAIRE_MODE, VOICE_HANDS_FREE } = gameplay;
  return (
    <ol className="adm2-call-path" aria-label="Déroulé d’un appel">
      <li><strong>Accueil</strong>Test du micro</li>
      <li><strong>Sonnerie</strong>Le personnage choisi</li>
      <li className="adm2-call-path-main"><strong>Appel, {callLength(TIMEOUT_SECONDS)} au plus</strong>{VOICE_HANDS_FREE.enabled ? "Micro toujours ouvert" : "Le joueur appuie pour parler"}</li>
      <li className={SHOW_QUESTIONNAIRE ? undefined : "adm2-call-path-off"}>
        <strong>Questionnaire</strong>{!SHOW_QUESTIONNAIRE ? "Coupé" : QUESTIONNAIRE_MODE === "conversational" ? "À la voix" : "À l’écran"}
      </li>
    </ol>
  );
}

function ActiveModes({ gameplay }: { gameplay: GameplaySettings }) {
  const settings = { gameplay, video: {} };
  const modes = activeTestModes(settings);
  if (modes.length === 0) return null;
  return (
    <section className="adm2-notice" aria-label="Modes de test actifs">
      <div className="adm2-line">
        <strong>{modes.length > 1 ? `${modes.length} modes de test changent l’appel` : "1 mode de test change l’appel"}</strong>
        <Link className="adm2-button" to={adminV2TabPath("modes-test")}>Modes de test</Link>
      </div>
      <ul>
        {modes.map((mode) => <li key={mode.id}>{settingFact(mode.id).label} : <strong>{modeText(mode.id, testModeValue(settings, mode))}</strong></li>)}
      </ul>
    </section>
  );
}
