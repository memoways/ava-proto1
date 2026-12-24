import { useState } from "react";
import { videoKey } from "@/components/admin/video/useVideoDrafts";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { CATALOGUE_FILTERS, PLAY_FILTERS, type CatalogueFilter } from "@/services/videoCatalogueFilter";
import { playCountLabel } from "@/services/videoDecisionLog";
import { resolveGumletThumbnailUrl } from "@/services/videoPlayback";
import type { VideoTriggerRow } from "@/services/videoTriggerService";
import type { CataloguePage } from "./useCataloguePage";
import { VideoSheet } from "./VideoSheet";
import { charactersWord, day, missingParts, natureWord, plural, typeWord } from "./videoWords";

const FIRST = 20;
type View = "list" | "cards";
const VIEWS: ReadonlyArray<{ value: View; label: string }> = [{ value: "list", label: "Liste compacte" }, { value: "cards", label: "Cartes" }];
const EMPTY = {
  cinematics: "Aucune cinématique en base.",
  extracts: "Aucun extrait en base (Nature = « Extrait du film », État = « En ligne »).",
  all: "Aucune vidéo synchronisée.",
};

function VideoLine({ video, page }: { video: VideoTriggerRow; page: CataloguePage }) {
  const { catalogue, drafts, openKey, open } = page;
  const key = videoKey(video);
  const isOpen = openKey === key;
  const plays = catalogue.playById.get(video.id);
  const thumbnail = resolveGumletThumbnailUrl(video.video_url);
  const missing = missingParts(video);
  return (
    <li className={isOpen ? "adm2-video adm2-video-open" : "adm2-video"} data-testid="video-line">
      <div className="adm2-video-line">
        {thumbnail ? (
          <button type="button" className="adm2-video-image" aria-label={`Lire ${video.title}`} onClick={() => open(key, true)}>
            <img src={thumbnail} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />
            <span className="adm2-video-play" aria-hidden>▶</span>
          </button>
        ) : <span className="adm2-video-image adm2-video-none">{video.video_url ? "Sans vignette" : "Média absent"}</span>}
        <div className="adm2-video-about">
          <h3>{video.title}</h3>
          <p className="adm2-help">
            {charactersWord(video)} · {catalogue.scope === "all" ? `${natureWord(video)} · ` : ""}{typeWord(video.type)} · {video.priority != null ? `priorité ${video.priority}` : "sans priorité"}
          </p>
          <p className="adm2-help adm2-video-themes-line">{video.themes?.length ? video.themes.join(" · ") : "Aucun thème"}</p>
        </div>
        <div className="adm2-video-state">
          {drafts.isChanged(key) ? <span className="adm2-tag adm2-tag-watch">Modifiée, non enregistrée</span> : null}
          {missing.length === 0 ? <span className="adm2-tag adm2-tag-ok">Complète</span>
            : missing.map((part) => <span key={part} className={`adm2-tag adm2-tag-${part === "Média absent" ? "bad" : "watch"}`}>{part}</span>)}
          <span className="adm2-help">{catalogue.playsLoaded ? playCountLabel(plays, catalogue.playsUnreadable) : "lectures : …"}{plays && !catalogue.playsUnreadable ? ` · dernière lecture ${day(plays.lastPlayedAt)}` : ""}</span>
        </div>
        <button type="button" className="adm2-button" aria-expanded={isOpen} aria-label={`${isOpen ? "Fermer" : "Ouvrir"} la fiche de ${video.title}`} onClick={() => open(isOpen ? null : key)}>
          {isOpen ? "Fermer" : "Ouvrir"}
        </button>
      </div>
      {isOpen ? <VideoSheet video={video} page={page} /> : null}
    </li>
  );
}

function AiTools({ page }: { page: CataloguePage }) {
  const { busy, isExtracts, reanalyze, setReanalyze, toDescribe, describeMissing, retranscribe, setRetranscribe, toTranscribe, transcribeMissing, aiProgress } = page.catalogue;
  return (
    <Fold title="Remplir avec l’IA" note={aiProgress ?? `${toDescribe.length + toTranscribe.length} à faire`} open={aiProgress !== null}>
      <div className="adm2-thirds">
        <section className="adm2-video-parts" aria-label="Description IA">
          <h3>Description IA</h3>
          <p className="adm2-help">
            Gemini regarde la vidéo, sans le son, et décrit ce qu’on voit. Seule « Description IA » est écrite dans Notion. La description humaine n’est jamais lue ni écrasée, et reste prioritaire pour le Game Master.
          </p>
          <label className="adm2-check"><input type="checkbox" checked={reanalyze} disabled={busy} onChange={(event) => setReanalyze(event.target.checked)} /> Réanalyser les Descriptions IA existantes</label>
          <div><button type="button" className="adm2-button" disabled={busy || toDescribe.length === 0} onClick={() => void describeMissing()}>{reanalyze ? "Analyser toutes les vidéos sans description humaine" : "Analyser les vidéos sans description"} ({toDescribe.length})</button></div>
        </section>
        {isExtracts ? (
          <section className="adm2-video-parts" aria-label="Transcription IA">
            <h3>Transcription IA</h3>
            <p className="adm2-help">
              Gemini écoute la bande son des extraits parlés (« Dialogue » dans Notion) et note les paroles dites, sans interprétation. Seule « Transcription » est écrite, jamais « Description », « Dialogue » ni « Transcription vérifiée » : une personne doit relire avant toute utilisation en jeu.
            </p>
            <label className="adm2-check"><input type="checkbox" checked={retranscribe} disabled={busy} onChange={(event) => setRetranscribe(event.target.checked)} /> Retranscrire les transcriptions existantes non vérifiées</label>
            <div><button type="button" className="adm2-button" disabled={busy || toTranscribe.length === 0} onClick={() => void transcribeMissing()}>{retranscribe ? "Transcrire les extraits parlés sans transcription vérifiée" : "Transcrire les extraits parlés sans transcription"} ({toTranscribe.length})</button></div>
          </section>
        ) : null}
      </div>
    </Fold>
  );
}

/** Search, filters and list of the videos, each opened in place. */
export function VideoCatalogue({ page, title, ai = true }: { page: CataloguePage; title: string; ai?: boolean }) {
  const { catalogue, drafts, listed, outside, openKey } = page;
  const [view, setView] = useState<View>("list");
  const [all, setAll] = useState(false);
  const total = catalogue.visibleTriggers.length;
  const lines = all ? listed : listed.filter((video, index) => index < FIRST || videoKey(video) === openKey || drafts.isChanged(videoKey(video)));
  const hidden = listed.length - lines.length;

  return (
    <section className="adm2-card" aria-label={title} data-testid="video-catalogue">
      <div className="adm2-card-head">
        <h2>{title}</h2>
        {page.read ? <span className="adm2-tag" role="status">{listed.length === total ? plural(total, "vidéo") : `${listed.length} sur ${total}`}</span> : null}
        <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
        <div className="adm2-actions adm2-push">
          <Segments label="Affichage" value={view} onChange={(next) => setView(next)} options={VIEWS} />
          <button type="button" className="adm2-button" disabled={catalogue.loading} onClick={() => void catalogue.refresh()}>{catalogue.loading ? "Lecture…" : "Actualiser"}</button>
        </div>
      </div>
      {catalogue.loadError ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">Vidéos non lues ({catalogue.loadError}). {total > 0 ? "La liste affichée peut dater." : "Le nombre de vidéos n’est pas connu."}</p>
      ) : null}
      {outside.map((key) => (
        <div key={key} role="alert" className="adm2-notice adm2-line">
          <span>« {drafts.saved[key].title} » a des changements non enregistrés mais n’est plus dans cette liste. Enregistrer écrit quand même sa fiche Notion.</span>
          <button type="button" className="adm2-button" onClick={() => drafts.discard(key)}>Abandonner ces changements</button>
        </div>
      ))}
      <div className="adm2-filters adm2-video-filters">
        <label>Rechercher une vidéo
          <input type="search" className="adm2-input adm2-input-wide" placeholder="Titre, thème, description…" value={catalogue.search} onChange={(event) => catalogue.setSearch(event.target.value)} />
        </label>
        <label>Filtrer
          <select className="adm2-input adm2-video-choice" value={catalogue.filter} onChange={(event) => catalogue.setFilter(event.target.value as CatalogueFilter)}>
            {catalogue.filterOptions.filter((key) => catalogue.playsLoaded || !PLAY_FILTERS.includes(key)).map((key) => <option key={key} value={key}>{CATALOGUE_FILTERS[key]}</option>)}
          </select>
        </label>
        {catalogue.characterOptions.length > 0 ? (
          <label>Personnage
            <select className="adm2-input adm2-video-choice" value={catalogue.character} onChange={(event) => catalogue.setCharacter(event.target.value)}>
              <option value="">Tous les personnages</option>
              {catalogue.characterOptions.map((key) => <option key={key} value={key}>{displayNameForCharacter(key)}</option>)}
            </select>
          </label>
        ) : null}
        <label>Trier
          <select className="adm2-input adm2-video-choice" value={catalogue.sortByPlays ? "plays" : "catalogue"} onChange={(event) => catalogue.setSortByPlays(event.target.value === "plays")}>
            <option value="plays">Les plus jouées</option>
            <option value="catalogue">Ordre du catalogue</option>
          </select>
        </label>
      </div>
      <p className="adm2-help">Source : Notion · média : Gumlet · lectures des 30 derniers jours{catalogue.playsUnreadable ? " non lues" : ""}.</p>
      {catalogue.aiProgress ? <p role="status" className="adm2-notice adm2-notice-plain">{catalogue.aiProgress}</p> : null}
      {ai && total > 0 ? <AiTools page={page} /> : null}
      {!page.read && !catalogue.loadError ? <p className="adm2-empty">Lecture des vidéos…</p> : null}
      {page.read && total === 0 ? <p className="adm2-empty">{EMPTY[catalogue.scope]} Lancez une synchronisation Notion ci-dessus.</p> : null}
      {total > 0 && listed.length === 0 ? <p className="adm2-empty">Aucune vidéo ne correspond à cette recherche.</p> : null}
      <ul className={view === "cards" ? "adm2-videos adm2-videos-cards" : "adm2-videos"}>
        {lines.map((video) => <VideoLine key={videoKey(video)} video={video} page={page} />)}
      </ul>
      {hidden > 0 ? <button type="button" className="adm2-button adm2-button-wide" onClick={() => setAll(true)}>{hidden > 1 ? `Voir les ${hidden} autres` : "Voir la dernière"}</button> : null}
    </section>
  );
}
