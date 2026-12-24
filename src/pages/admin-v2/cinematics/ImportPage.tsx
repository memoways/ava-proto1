import { ALL_FOLDERS, formatDate, formatDuration, isReady, NO_FOLDER, UNSET, useGumletImport } from "@/components/admin/video/useGumletImport";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { gumletImportErrorMessage } from "@/services/gumletImportService";
import { AVA_NOTION_DATABASES } from "@/services/ragService";
import { gumletWatchUrl, IMPORT_CHARACTERS, IMPORT_DIALOGUES, IMPORT_NATURES, MAX_IMPORT_BATCH } from "../../../../supabase/functions/_shared/gumletImport";
import { plural } from "./videoWords";

const NOTHING_SET = "À remplir dans Notion";

/** « Importer »: videos of Gumlet that have no sheet in Notion yet. */
export default function ImportPage() {
  const { confirm, dialog } = useConfirm();
  const {
    list, loading, loadError, load, selected, toggle, search, setSearch, folder, setFolder, folders, visible, selectable, allVisibleSelected,
    nature, setNature, dialogue, setDialogue, characters, setCharacters, importing, runImport, report, titleOf,
  } = useGumletImport();
  const missing = list ? list.total_gumlet - list.already_in_notion : 0;
  /** Not in the list, and maybe without a sheet in Notion. */
  const hidden = list ? [
    list.unreadable.length > 0 ? plural(list.unreadable.length, "illisible") : "",
    list.not_shown > 0 ? plural(list.not_shown, "non affichée") : "",
  ].filter(Boolean) : [];
  const tooMany = selected.size > MAX_IMPORT_BATCH;

  async function start() {
    const word = (value: string) => (value === UNSET ? "à remplir dans Notion" : value);
    if (await confirm({
      title: `Créer ${plural(selected.size, "fiche")} dans Notion ?`,
      text: `Une fiche « A vérifier » par vidéo cochée. Nature : ${word(nature)}. Dialogue : ${word(dialogue)}. Personnages : ${characters.length > 0 ? characters.join(", ") : "à remplir dans Notion"}. Rien ne change en jeu tant qu’une fiche n’est pas « En ligne » et synchronisée. Une fiche créée ne se retire que dans Notion.`,
      action: "Importer dans Notion",
    })) await runImport();
  }

  return (
    <div className="adm2-stack" data-testid="video-import-page">
      {dialog}
      <div className="adm2-line">
        <p className="adm2-help adm2-video-intro">
          Les vidéos présentes sur Gumlet et absentes de la base Notion « Vidéos AVA ». Chaque import crée une fiche « A vérifier » : elle n’entre dans le jeu qu’une fois passée « En ligne » et synchronisée.
        </p>
        <div className="adm2-actions">
          <a className="adm2-link" href={`https://www.notion.so/${AVA_NOTION_DATABASES.videos}`} target="_blank" rel="noreferrer">Ouvrir Vidéos AVA</a>
          <button type="button" className="adm2-button" disabled={loading || importing} onClick={() => void load()}>{loading ? "Lecture…" : "Actualiser"}</button>
        </div>
      </div>
      {loadError ? <p role="alert" className="adm2-notice adm2-notice-bad">Gumlet ou Notion non lu : {loadError} {list ? "Ce qui est affiché peut dater." : ""}</p> : null}
      <div className="adm2-stats">
        <Stat label="Vidéos sur Gumlet" value={list ? String(list.total_gumlet) : null} />
        <Stat label="Déjà dans Notion" value={list ? String(list.already_in_notion) : null} />
        <Stat label="À importer" value={list ? String(missing) : null} detail={list?.not_shown ? `Seules les plus récentes sont affichées : ${plural(list.not_shown, "autre")} après import.` : undefined} />
        {list?.unreadable.length ? <Stat label="Illisibles chez Gumlet" value={String(list.unreadable.length)} state={{ tone: "watch", text: "Non affichées" }} /> : null}
      </div>
      {loading && !list ? <p className="adm2-empty" role="status">Lecture de Gumlet et de Notion…</p> : null}
      {report ? (
        <section role="status" className="adm2-notice adm2-notice-plain" aria-label="Résultat de l’import">
          <strong>{plural(report.created.length, "créée")} · {plural(report.skipped.length, "déjà présente", "déjà présentes")} · {plural(report.failed.length, "échec")}</strong>
          <ul className="adm2-lines">
            {report.created.map((page) => <li key={page.asset_id}><a className="adm2-link" href={page.notion_url} target="_blank" rel="noreferrer">{page.title}</a></li>)}
            {report.failed.map((failure) => <li key={failure.asset_id}><span className="adm2-tag adm2-tag-bad">Échec</span> {titleOf(failure.asset_id)} : {gumletImportErrorMessage(failure.error)}</li>)}
          </ul>
          {report.ignored_properties.length ? <p>Champs absents ou d’un autre type dans Notion, non remplis : {report.ignored_properties.join(", ")}.</p> : null}
        </section>
      ) : null}
      {list && list.videos.length === 0 ? (
        <p className="adm2-empty">
          {hidden.length > 0 ? `Aucune vidéo à afficher, mais il en reste sur Gumlet : ${hidden.join(", ")}.` : "Aucune nouvelle vidéo : Notion est à jour."}
        </p>
      ) : null}
      {list && list.videos.length > 0 ? (
        <>
          <section className="adm2-card" aria-label="À écrire dans les fiches">
            <div className="adm2-card-head"><h2>À écrire dans les fiches</h2><p className="adm2-help">Ces valeurs s’appliquent à toutes les vidéos cochées.</p></div>
            <div className="adm2-filters adm2-video-filters">
              <label>Nature
                <select className="adm2-input adm2-video-choice" value={nature} onChange={(event) => setNature(event.target.value)}>
                  <option value={UNSET}>{NOTHING_SET}</option>
                  {IMPORT_NATURES.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label>Dialogue
                <select className="adm2-input adm2-video-choice" value={dialogue} onChange={(event) => setDialogue(event.target.value)}>
                  <option value={UNSET}>{NOTHING_SET}</option>
                  {IMPORT_DIALOGUES.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <fieldset className="adm2-actions">
                <legend className="adm2-help">Personnages</legend>
                {IMPORT_CHARACTERS.map((name) => (
                  <label key={name} className="adm2-check">
                    <input type="checkbox" checked={characters.includes(name)}
                      onChange={(event) => setCharacters((current) => (event.target.checked ? [...current, name] : current.filter((other) => other !== name)))} />
                    {name}
                  </label>
                ))}
              </fieldset>
            </div>
          </section>
          <section className="adm2-card" aria-label="Vidéos à importer">
            <div className="adm2-card-head">
              <h2>Vidéos à importer</h2>
              <span className="adm2-help">{MAX_IMPORT_BATCH} vidéos au plus par import.</span>
              <button type="button" className="adm2-button adm2-button-main adm2-push" disabled={importing || loading || selected.size === 0 || tooMany} onClick={() => void start()}>
                {importing ? "Import en cours…" : `Importer dans Notion (${selected.size})`}
              </button>
            </div>
            {tooMany ? <p role="alert" className="adm2-notice adm2-notice-bad">Trop de vidéos cochées ({selected.size}) : {MAX_IMPORT_BATCH} au plus par import.</p> : null}
            <div className="adm2-filters adm2-video-filters">
              <label>Rechercher une vidéo
                <input type="search" className="adm2-input adm2-input-wide" placeholder="Titre, description ou tag" value={search} onChange={(event) => setSearch(event.target.value)} />
              </label>
              {folders.length > 0 ? (
                <label>Dossier Gumlet
                  <select className="adm2-input adm2-video-choice" value={folder} onChange={(event) => setFolder(event.target.value)}>
                    <option value={ALL_FOLDERS}>Tous les dossiers</option>
                    <option value={NO_FOLDER}>Sans dossier</option>
                    {folders.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="adm2-check">
                <input type="checkbox" checked={allVisibleSelected} disabled={selectable.length === 0 || importing}
                  onChange={(event) => toggle(selectable.map((video) => video.asset_id), event.target.checked)} />
                Tout cocher ({selectable.length})
              </label>
            </div>
            {visible.length === 0 ? <p className="adm2-empty">Aucune vidéo ne correspond à cette recherche.</p> : null}
            <ul className="adm2-videos adm2-videos-cards">
              {visible.map((video) => (
                <li key={video.asset_id} className="adm2-video">
                  <div className="adm2-video-line">
                    {video.thumbnail_url ? <span className="adm2-video-image"><img src={video.thumbnail_url} alt="" loading="lazy" /></span> : <span className="adm2-video-image adm2-video-none">Sans vignette</span>}
                    <div className="adm2-video-about">
                      <label className="adm2-check">
                        <input type="checkbox" aria-label={`Sélectionner ${video.title}`} checked={selected.has(video.asset_id)} disabled={!isReady(video) || importing}
                          onChange={(event) => toggle([video.asset_id], event.target.checked)} />
                        <strong>{video.title}</strong>
                      </label>
                      <p className="adm2-help">{formatDuration(video.duration_s)} · {formatDate(video.uploaded_at)}</p>
                      <p className="adm2-help">{[video.width && video.height ? `${video.width} × ${video.height}` : "", video.folder, video.tags.join(", ")].filter(Boolean).join(" · ")}</p>
                      {!isReady(video) ? <p><span className="adm2-tag adm2-tag-watch">Pas encore prête chez Gumlet ({video.status || "état inconnu"})</span></p> : null}
                      <a className="adm2-link" href={gumletWatchUrl(video.asset_id)} target="_blank" rel="noreferrer">Voir la vidéo</a>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
