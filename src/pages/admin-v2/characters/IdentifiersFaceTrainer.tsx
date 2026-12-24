import { useTavusFaceTrainer } from "@/components/admin/characters/identifiers/useTavusFaceTrainer";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SelectInput } from "@/components/adminV2/SettingField";
import { SettingRow } from "@/components/adminV2/SettingRow";
import { idsOf, type CharacterServiceIds } from "@/services/streamingAvatar/characterIds";
import { canAssignTavusFace, isTavusFacePreview, tavusFaceStageLabel } from "@/services/streamingAvatar/tavusFaceAdmin";
import { formatTavusElapsed, formatTavusVideoSize } from "@/services/streamingAvatar/tavusFaceUpload";
import { VOICE_CHARACTERS } from "@/services/tts/characterVoices";

const LABELS = Object.fromEntries(VOICE_CHARACTERS.map(({ key, label }) => [key, label]));
const TARGETS = VOICE_CHARACTERS.map(({ key, label }) => ({ value: key, label }));

type Trainer = ReturnType<typeof useTavusFaceTrainer>;
interface Props {
  /** The draft: a face just given is shown before saving. */
  characterIds: CharacterServiceIds;
  confirm: Confirm;
  onAssign: (character: string, faceId: string) => void;
}

/** A training costs money and cannot be cancelled from Ava: it only starts after an explicit yes. */
export function IdentifiersFaceTrainer({ characterIds, confirm, onAssign }: Props) {
  const trainer = useTavusFaceTrainer({ characterLabels: LABELS, onAssign });
  return (
    <div className="adm2-stack" data-testid="face-trainer">
      <p className="adm2-help">Envoyez une vidéo du personnage : Tavus en fait un visage vidéo, avec un aperçu en quelques minutes et le résultat final en quelques heures. Vous l’attribuez ensuite à un personnage.</p>
      <div className="adm2-cards">
        <NewFace trainer={trainer} confirm={confirm} />
        <Faces trainer={trainer} characterIds={characterIds} />
      </div>
    </div>
  );
}

function NewFace({ trainer, confirm }: { trainer: Trainer; confirm: Confirm }) {
  const {
    targetKey, setTargetKey, faceName, setFaceName, setNameEdited, videoUrl, setVideoUrl, trimmedUrl, urlCheck, bothSources,
    uploadedPath, name, canTrain, training, trainError, startTraining,
  } = trainer;
  const launch = async () => {
    if (await confirm({
      title: `Lancer l’entraînement de « ${name} » ?`,
      text: `Cela crée un visage Phoenix-4.5 chez Tavus à partir de ${uploadedPath && !trimmedUrl ? "la vidéo téléversée" : "l’adresse indiquée"}. Le quota et le budget du compte Tavus sont consommés, et il n’y a pas d’annulation depuis Ava.`,
      action: "Lancer l’entraînement",
    })) await startTraining();
  };
  return (
    <section className="adm2-card" aria-label="Nouveau visage">
      <div className="adm2-card-head"><h3>Nouveau visage</h3></div>
      <ul className="adm2-notes">
        <li>Vidéo mp4 ou webm, 1080p et 25 images par seconde au minimum, 750 Mo au maximum.</li>
        <li>30 secondes en parlant, puis 30 secondes immobile, lèvres fermées, regard caméra. Visage sérieux, sans sourire.</li>
        <li>L’entraînement consomme le quota et le budget du compte Tavus. Il ne part qu’après votre confirmation.</li>
      </ul>
      <SettingRow label="Personnage cible" help="Le bouton « Attribuer » de la liste donne le visage à ce personnage.">
        {(field) => <SelectInput {...field} value={targetKey} options={TARGETS} onChange={(key) => setTargetKey(String(key))} />}
      </SettingRow>
      <SettingRow label="Nom du visage" help="Le nom qui le désigne dans le compte Tavus. Ancien nom : « Nom du Face »." stacked>
        {(field) => <input {...field} className="adm2-input" type="text" maxLength={80} value={faceName} onChange={(event) => { setNameEdited(true); setFaceName(event.target.value); }} />}
      </SettingRow>
      <Upload trainer={trainer} />
      <SettingRow label="Ou adresse publique de la vidéo" help="Un lien https direct vers la vidéo, valable au moins 24 heures. À remplir à la place du téléversement." stacked>
        {(field) => <input {...field} className="adm2-input" type="url" placeholder="https://…" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} />}
      </SettingRow>
      {urlCheck.error ? <p className="adm2-error" role="alert">{urlCheck.error}</p> : null}
      {urlCheck.warning ? <p className="adm2-help">{urlCheck.warning}</p> : null}
      {bothSources ? <p className="adm2-error" role="alert">Une seule source : videz l’adresse ou changez de vidéo.</p> : null}
      <div className="adm2-actions adm2-actions-end">
        <button type="button" className="adm2-button adm2-button-main" disabled={!canTrain} onClick={() => void launch()}>{training ? "Lancement…" : "Lancer l’entraînement"}</button>
      </div>
      {trainError ? <p className="adm2-error" role="alert">{trainError}</p> : null}
    </section>
  );
}

function Upload({ trainer: { file, fileError, uploading, progress, uploadError, directSince, now, uploadedPath, uploadRef, chooseFile, startUpload, directUpload } }: { trainer: Trainer }) {
  return (
    <SettingRow label="Vidéo d’entraînement" help="Elle est rangée dans un espace privé. L’envoyer ne lance aucun entraînement." stacked group>
      {() => (
        <div className="adm2-stack">
          <div className="adm2-actions">
            <label className="adm2-button adm2-file">
              {file ? "Changer de vidéo" : "Choisir une vidéo"}
              <input
                type="file" className="adm2-only-read" aria-label="Vidéo d’entraînement" accept="video/mp4,video/webm,.mp4,.webm" disabled={uploading}
                onChange={(event) => { const selected = event.target.files?.[0] ?? null; event.target.value = ""; chooseFile(selected); }}
              />
            </label>
            {file && !uploadedPath ? (
              <button type="button" className="adm2-button" disabled={uploading} onClick={() => void startUpload()}>{uploading ? "Envoi…" : uploadError ? "Reprendre le téléversement" : "Téléverser"}</button>
            ) : null}
            {uploading ? <button type="button" className="adm2-button adm2-button-quiet" onClick={() => uploadRef.current?.abort()}>Annuler</button> : null}
          </div>
          {file ? <p className="adm2-help">{file.name}, {formatTavusVideoSize(file.size)}</p> : null}
          {directUpload && file ? (
            <p className="adm2-help" role="status">
              Envoi direct en cours depuis {formatTavusElapsed((now - directSince!) / 1000)}, sans avancement visible : comptez environ 2 minutes pour 100 Mo.
              Ne fermez pas la page et ne relancez pas l’envoi. Le message « Vidéo téléversée » confirmera la fin.
            </p>
          ) : uploading || uploadedPath ? (
            <>
              <Progress label="Progression du téléversement" value={progress} />
              <p className="adm2-help">{uploadedPath ? "Vidéo téléversée. Aucun entraînement n’est lancé." : `${progress} %. Ne fermez pas la page.`}</p>
            </>
          ) : null}
          {fileError ? <p className="adm2-error" role="alert">{fileError}</p> : null}
          {uploadError ? <p className="adm2-error" role="alert">{uploadError}</p> : null}
        </div>
      )}
    </SettingRow>
  );
}

const Progress = ({ label, value }: { label: string; value: number }) => (
  <div className="adm2-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><i className="adm2-gauge-ok" style={{ width: `${value}%` }} /></div>
);

function Faces({ trainer: { faces, loadingFaces, listError, polling, refreshFaces, assign, targetLabel }, characterIds }: { trainer: Trainer; characterIds: CharacterServiceIds }) {
  return (
    <section className="adm2-card" aria-label="Visages du compte Tavus">
      <div className="adm2-card-head">
        <h3>Visages du compte Tavus</h3>
        <HelpTip subject="Visages du compte Tavus">« Attribuer » remplit la ligne « Tavus : visage » du personnage cible. Rien n’est écrit avant l’enregistrement.</HelpTip>
        <span className="adm2-push"><button type="button" className="adm2-button" disabled={loadingFaces} onClick={() => void refreshFaces()}>{loadingFaces ? "Lecture…" : "Rafraîchir"}</button></span>
      </div>
      {polling ? <p className="adm2-help">Suivi automatique toutes les 30 secondes tant qu’un entraînement est en cours.</p> : null}
      {listError ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Liste non lue.</strong> {listError}</p> : null}
      {!listError && !loadingFaces && faces.length === 0 ? <p className="adm2-empty">Aucun visage créé sur le compte Tavus.</p> : null}
      <ul className="adm2-items">
        {faces.map((face) => {
          const users = VOICE_CHARACTERS.filter(({ key }) => idsOf(characterIds, key, "tavus").faceId?.trim() === face.faceId);
          return (
            <li key={face.faceId} data-testid={`face-${face.faceId}`}>
              <div className="adm2-item-name">
                <strong>{face.name || "Sans nom"}</strong>
                {users.map(({ key, label }) => <span key={key} className="adm2-tag adm2-tag-ok">Attribué à {label}</span>)}
                {isTavusFacePreview(face) ? <span className="adm2-tag adm2-tag-watch">Aperçu filigrané</span> : null}
              </div>
              <p className="adm2-help">{face.faceId}{face.modelName ? `, ${face.modelName}` : ""}</p>
              <p>{tavusFaceStageLabel(face)}</p>
              {face.stage === "training" && face.progressPercent !== null ? <Progress label={`Entraînement de ${face.name || face.faceId}`} value={face.progressPercent} /> : null}
              {isTavusFacePreview(face) ? <p className="adm2-help">Utilisable pour les essais. Le visage final remplace l’aperçu à la fin de l’affinage.</p> : null}
              {face.errorMessage ? <p className="adm2-error">{face.errorMessage}</p> : null}
              <div className="adm2-actions"><button type="button" className="adm2-button" disabled={!canAssignTavusFace(face)} aria-label={`Attribuer à ${targetLabel} : ${face.name || face.faceId}`} onClick={() => assign(face)}>Attribuer à {targetLabel}</button></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
