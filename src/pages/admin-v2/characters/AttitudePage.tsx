import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useCallSettings } from "@/components/admin/call/useCallSettings";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useRead } from "@/components/adminV2/useRead";
import { adminV2TabPath } from "@/services/adminV2Menu";
import type { GmSettingId } from "@/services/gmSettingsRegistry";
import { loadGameplaySettingsFromDB, type GameplaySettings } from "@/services/settingsService";
import { normalizeSpeechPace, SPEECH_PACE_BOUNDS, type SpeechPaceSettings } from "@/services/speechPace";
import { joinForms } from "../call/joinForms";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { GmField, SentText } from "../gm/GmField";
import { gmField, type GmFieldId } from "../gm/gmFields";
import { useSharedGmDraft, type SharedGmDraft } from "../gm/useSharedGmDraft";
import { VersionCard, VersionsError } from "../gm/VersionCard";

/** « Personnages › Attitude et parole »: how every character welcomes the call and how long it speaks. */
export default function AttitudePage() {
  const shared = useSharedGmDraft();
  const pace = usePace();
  const { gm, form, dialog, locked } = shared;
  return (
    <div className="adm2-stack" data-testid="attitude-page">
      {dialog}
      <ChangesInBar form={joinForms(locked ? [pace.form] : [form, pace.form])} />
      <p className="adm2-help">Ces réglages valent pour <strong>tous les personnages</strong>. L’attitude et le cadre sont enregistrés dans la version du Game Master : les joueurs les reçoivent quand elle est publiée.</p>
      <VersionsError shared={shared} />
      {gm.loading && gm.versions.length === 0 ? <p className="adm2-help" role="status">Chargement…</p> : <VersionCard shared={shared} />}
      {gm.selected ? <Attitude shared={shared} /> : null}
      <PaceCard pace={pace} />
      <p className="adm2-help">Les exemples de sa façon de parler ont leur onglet : <Link className="adm2-link" to={adminV2TabPath("character-lines")}>Répliques</Link>.</p>
    </div>
  );
}

function Attitude({ shared: { gm, form, locked } }: { shared: SharedGmDraft }) {
  const { config } = gm;
  const field = (id: GmFieldId, sent?: GmSettingId) => <GmField form={form} id={id} config={config} sent={sent} disabled={locked} />;
  const changed = (...ids: GmFieldId[]) => form.count(...ids.map((id) => gmField(id).path));
  const frameOff = config.frame?.enabled !== true;
  return (
    <>
      <div className="adm2-cards">
        <SettingCard title="Cadre de l’appel">
          {field("gm-frame-enabled", "frameEnabled")}
          {field("gm-time-cues", "characterTimeCues")}
        </SettingCard>
        <SettingCard title="Comment il s’ouvre">
          {frameOff ? <p className="adm2-notice" role="status">L’attitude est sans effet tant que « Dire au personnage qui l’appelle » est éteint.</p> : null}
          <GmField form={form} id="gm-frame-posture" config={config} sent="framePosture" disabled={locked} stacked />
          {config.editor.gmMode !== "full" ? <p className="adm2-notice" role="status">La vitesse est sans effet : le Game Master ne transmet ses conseils qu’en « Fort ».</p> : null}
          {field("gm-openness-pace", "opennessPace")}
        </SettingCard>
      </div>
      <div>
        <Fold title="Consignes selon le joueur" count={3} changed={changed("gm-exposure-seen", "gm-exposure-unseen", "gm-posture-notes")}>
          <section className="adm2-card" aria-label="Consignes selon le joueur">
            {frameOff ? <p className="adm2-help">Envoyées seulement quand le cadre est allumé.</p> : null}
            {field("gm-exposure-seen")}
            {field("gm-exposure-unseen")}
            <div className="adm2-sent"><SentText id="frameExposure" config={config} /></div>
            {field("gm-posture-notes")}
          </section>
        </Fold>
        <Fold title="Textes du cadre" note="2 réglages experts" changed={changed("gm-frame-text", "gm-call-present-text")}>
          <section className="adm2-card" aria-label="Textes du cadre">
            <GmField form={form} id="gm-frame-text" config={config} sent="frameText" disabled={locked} rows={9} />
            <GmField form={form} id="gm-call-present-text" config={config} disabled={locked} more="Vide : rien n’est envoyé. Les faits d’un personnage restent dans sa fiche." />
          </section>
        </Fold>
      </div>
    </>
  );
}

/** The eight lengths are not in a version: they are call settings, saved apart. */
function usePace() {
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<GameplaySettings>("ava_gameplay_settings", names));
  const { gameplay, setGameplay, savedGameplay, receive } = useCallSettings({ saveChanged, label: "Longueur des réponses" });
  const read = useRead(useCallback(async () => {
    await checkSettingsReadable();
    receive(await loadGameplaySettingsFromDB());
    return true;
  }, [receive]));
  return { form: useSettingForm({ value: gameplay, saved: savedGameplay, setValue: setGameplay, names }), values: gameplay.SPEECH_PACE, read };
}

type PaceKey = keyof SpeechPaceSettings;
type Cell = [SettingId, PaceKey] | string;
const MOMENTS: ReadonlyArray<{ name: string; from: Cell; sentences: Cell; words: Cell }> = [
  { name: "Au début", from: "1er échange", sentences: ["appel-parole-debut-phrases", "openingMaxSentences"], words: ["appel-parole-debut-mots", "openingWords"] },
  { name: "Quand il s’ouvre", from: ["appel-parole-ouverture-echange", "openFromExchange"], sentences: ["appel-parole-ouverture-phrases", "openMaxSentences"], words: ["appel-parole-ouverture-mots", "openWords"] },
  { name: "En confiance", from: ["appel-parole-confiance-echange", "trustFromExchange"], sentences: "selon sa fiche", words: "selon sa fiche" },
  { name: "Récit demandé", from: "dès que le joueur le demande", sentences: ["appel-parole-recit-phrases", "accountMaxSentences"], words: ["appel-parole-recit-mots", "accountWords"] },
];
const pathOf = (key: PaceKey) => ["SPEECH_PACE", key];

function PaceCard({ pace: { form, values, read } }: { pace: { form: SettingForm; values: SpeechPaceSettings; read: ReturnType<typeof useRead<boolean>> } }) {
  const cell = (content: Cell) => {
    if (typeof content === "string") return <td className="adm2-help">{content}</td>;
    const [id, key] = content;
    return (
      <td className={form.changed(pathOf(key)) ? "adm2-cell-changed" : undefined}>
        <SettingField form={form} id={id} path={pathOf(key)} bare step={1} {...SPEECH_PACE_BOUNDS[key]} />
      </td>
    );
  };
  const kept = normalizeSpeechPace(values);
  const adjusted = MOMENTS.flatMap(({ from, sentences, words }) => [from, sentences, words]).flatMap((content) => (typeof content !== "string" && kept[content[1]] !== values[content[1]] ? [`${settingFact(content[0]).label} : ${kept[content[1]]}`] : []));
  return (
    <section className="adm2-card" aria-label="Longueur des réponses au fil de l’appel">
      <div className="adm2-card-head">
        <h2>Longueur des réponses au fil de l’appel</h2>
        <HelpTip subject="Longueur des réponses">
          Les échanges se comptent par personnage, et seulement si sa réponse a été entendue (coupée : au moins 2 secondes de voix). Au début, il parle peu et garde ce qu’on ne lui demande pas. Un récit demandé s’ouvre dès le premier échange, sauf hostilité : un seul moment par réplique, et la fin change d’un récit à l’autre. Si le joueur le brusque, il revient aux limites du début. La longueur est une visée : la coupe, en fin de phrase, laisse la moitié de mots en plus et deux phrases de marge, six pour un récit. La façon de parler reste dans les fiches. Ancien nom : « Ouverture progressive de la parole ».
        </HelpTip>
        <span className="adm2-tag adm2-push">Dès la prochaine partie, sans version</span>
      </div>
      {read.error ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p>Longueurs non lues ({read.error}). {read.value ? "Ce qui est affiché peut dater." : "Elles ne peuvent pas être modifiées."}</p>
          <button type="button" className="adm2-button" onClick={read.reload}>Réessayer</button>
        </div>
      ) : null}
      {read.value ? (
        <>
          <div className="adm2-table-scroll">
            <table className="adm2-table adm2-pace">
              <thead><tr>{["Moment", "À partir de l’échange", "Phrases au plus", "Mots environ"].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
              <tbody>
                {MOMENTS.map(({ name, from, sentences, words }) => <tr key={name}><th scope="row">{name}</th>{cell(from)}{cell(sentences)}{cell(words)}</tr>)}
              </tbody>
            </table>
          </div>
          {adjusted.length > 0 ? <p className="adm2-help" role="status">Sera ajusté à l’enregistrement. {adjusted.join(" ; ")}. La confiance ne vient jamais avant l’ouverture.</p> : null}
        </>
      ) : read.error ? null : <p className="adm2-help" role="status">Chargement…</p>}
    </section>
  );
}
