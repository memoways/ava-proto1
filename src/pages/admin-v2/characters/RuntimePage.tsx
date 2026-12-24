import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCharacterActivation } from "@/components/admin/characters/runtime/useCharacterActivation";
import { useCharacterRuntime } from "@/components/admin/characters/runtime/useCharacterRuntime";
import { useConfirmLeave, useUnsavedChanges } from "@/components/admin/unsaved/context";
import { UnsavedSection } from "@/components/admin/unsaved/UnsavedSection";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { Segments } from "@/components/adminV2/Segments";
import { useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { useRead } from "@/components/adminV2/useRead";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { AVA_CHARACTER_KEYS, displayNameForCharacter } from "@/services/characterRegistry";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { ActiveCharacters } from "../gm/ActiveCharacters";
import { EmptyColumn, RuntimeColumn } from "./RuntimeColumns";
import { isLive, putRuntimeDraft, runtimeDrafts } from "./RuntimeDraft";
import { checkContentReadable, checkGapsReadable, runtimeSaveFailed, runtimeWriters } from "./RuntimeSave";
import { ofName } from "./RuntimeText";
import { RuntimeSheet } from "./RuntimeSheet";

const ALL = "";

/** « Personnages › Réglages »: the four characters side by side, then every setting of one of them. */
export default function RuntimePage() {
  const { confirm, dialog } = useConfirm();
  const confirmLeave = useConfirmLeave();
  const activation = useCharacterActivation({ characters: AVA_CHARACTER_KEYS, confirm, eachOnItsOwn: true, readable: checkGapsReadable });
  const runtime = useCharacterRuntime({ writers: runtimeWriters, saveFailed: runtimeSaveFailed, onSaved: () => void activation.recheck() });
  useUnsavedChanges({ ...activation.unsaved, label: "Personnages actifs" });
  const settings = useRead(checkSettingsReadable);
  const content = useRead(checkContentReadable);
  const [view, setView] = useState<string>(ALL);
  /** The sheet was opened from a column: the keyboard follows. */
  const [follow, setFollow] = useState(false);
  const show = (next: string, fromColumn = false) => { setView(next); setFollow(fromColumn); };

  const [readingActivation, setReadingActivation] = useState(true);
  useHoldPage(runtime.loading || readingActivation);

  const { read: readActivation, show: showActivation } = activation;
  // A failed reading leaves the switches closed; the profiles, read the same way, say why.
  const loadActivation = async () => {
    setReadingActivation(true);
    await readActivation().then(showActivation, () => showActivation([]));
    setReadingActivation(false);
  };
  useEffect(() => { void loadActivation(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = () => { void runtime.load(); void loadActivation(); settings.reload(); content.reload(); };

  const entries = runtime.profiles.map((profile) => ({ profile, view: runtime.describe(profile) }));
  const drafts = runtimeDrafts(entries, activation);
  const names = useFieldNames();
  const form = useSettingForm({
    ...drafts, names, setValue: (update) => putRuntimeDraft(update(drafts.value), drafts, entries, runtime, activation),
  });
  const failures = [
    runtime.loadError && `Personnages non lus : ${runtime.loadError}`,
    settings.error && `Réglages non lus, les voix et la vidéo affichées peuvent être fausses : ${settings.error}`,
    (runtime.autoError ?? content.error) && `Fiches et souvenirs non lus, leurs contrôles ne disent rien : ${runtime.autoError ?? content.error}`,
  ].filter(Boolean);
  const unread = { content: Boolean(runtime.autoError ?? content.error), settings: Boolean(settings.error) };
  const propsOf = (key: string) => {
    const entry = entries.find(({ profile }) => profile.character_key === key);
    return entry && { name: displayNameForCharacter(key), entry, form, runtime, activation, unread };
  };
  const chosen = view === ALL ? undefined : propsOf(view);
  const label = (key: string) => {
    const entry = propsOf(key)?.entry;
    return `${displayNameForCharacter(key)}${entry && !isLive(activation, entry.profile) ? " (inactif)" : ""}`;
  };

  return (
    <div className="adm2-stack" data-testid="characters-page">
      {dialog}
      <ChangesInBar form={form} disabled={runtime.loading} />
      {entries.map(({ profile, view: { dirty } }) => (
        <UnsavedSection key={profile.id} dirty={dirty} label={`Profil ${ofName(displayNameForCharacter(profile.character_key))}`} saving={runtime.saving}
          blocked={runtime.uploadingPortrait === profile.id ? "téléversement du portrait en cours" : null} save={() => runtime.saveProfile(profile)} />
      ))}
      <div className="adm2-line">
        <Segments label="Affichage" options={[{ value: ALL, label: "Côte à côte" }, ...AVA_CHARACTER_KEYS.map((value) => ({ value, label: label(value) }))]} value={view} onChange={show} />
        <span className="adm2-actions adm2-push">
          <Link className="adm2-link" to={adminV2TabPath("character-attitude")}>Attitude commune aux quatre</Link>
          <button type="button" className="adm2-button" disabled={runtime.loading} onClick={() => confirmLeave(reload)}>Actualiser</button>
        </span>
      </div>
      {failures.map((failure) => <p key={String(failure)} className="adm2-notice adm2-notice-bad" role="alert">{failure}</p>)}
      {runtime.loading ? <p className="adm2-help" role="status">Chargement…</p> : null}
      {!runtime.loading && view === ALL && (entries.length > 0 || !runtime.loadError) ? (
        <div className="adm2-four">
          {AVA_CHARACTER_KEYS.map((key) => {
            const props = propsOf(key);
            return props ? <RuntimeColumn key={key} {...props} onOpen={() => show(key, true)} /> : <EmptyColumn key={key} name={displayNameForCharacter(key)} />;
          })}
        </div>
      ) : null}
      {/* Kept while a sheet is open: it holds its own draft. */}
      <div hidden={view !== ALL}><ActiveCharacters /></div>
      {runtime.loading || view === ALL ? null
        : chosen ? <RuntimeSheet key={view} {...chosen} confirm={confirm} focus={follow} />
          : runtime.loadError ? null : <EmptyColumn name={displayNameForCharacter(view)} />}
    </div>
  );
}
