import { Link } from "react-router-dom";
import { Bars } from "@/components/adminV2/Bars";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { useFieldNames } from "@/components/adminV2/settingForm";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { SyncCard } from "./SyncCard";
import { useCataloguePage } from "./useCataloguePage";
import { VideoCatalogue } from "./VideoCatalogue";
import { missingSummary, natureWord, typeWord } from "./videoWords";

function countBy(words: readonly string[]) {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ key: label, label, count })).sort((a, b) => b.count - a.count);
}

/** « Vidéos AVA »: every video synchronised from Notion, cinematics and excerpts together. */
export default function VideosPage() {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const page = useCataloguePage("all", confirm, names);
  const { catalogue, form, read } = page;
  const videos = catalogue.triggers;
  const missing = missingSummary(videos);
  const incomplete = videos.filter((video) => missingSummary([video]).length > 0).length;
  const extracts = videos.filter((video) => video.nature === "extract").length;

  return (
    <div className="adm2-stack" data-testid="videos-page">
      {dialog}
      <ChangesInBar form={form} />
      <p className="adm2-help">
        Liste des vidéos synchronisées depuis la base Notion « Vidéos AVA ». Règles de départ : <Link className="adm2-link" to={adminV2TabPath("video-triggers")}>Cinématiques</Link>, <Link className="adm2-link" to={adminV2TabPath("extracts")}>Extraits</Link>.
      </p>
      <div className="adm2-stats">
        <Stat label="Vidéos en ligne" value={read ? String(videos.length) : null} detail={read ? `${videos.length - extracts} hors extraits · ${extracts} extraits du film` : undefined} />
        <Stat label="Avec un média" value={read ? `${videos.filter((video) => video.video_url).length} sur ${videos.length}` : null} help="Sans adresse chez Gumlet, une vidéo ne peut pas être jouée." />
        <Stat label="À compléter" value={read ? String(incomplete) : null} state={read && incomplete === 0 && videos.length > 0 ? { tone: "ok", text: "Rien ne manque" } : undefined} />
      </div>
      <SyncCard onSynced={catalogue.refresh} confirm={confirm} />
      {videos.length > 0 ? (
        <div className="adm2-thirds">
          <section className="adm2-card" aria-label="Par nature"><h2>Par nature</h2><Bars total={videos.length} items={countBy(videos.map(natureWord))} /></section>
          <section className="adm2-card" aria-label="Par type"><h2>Par type</h2><Bars total={videos.length} items={countBy(videos.map((video) => typeWord(video.type)))} /></section>
          <section className="adm2-card" aria-label="Ce qui manque">
            <h2>Ce qui manque</h2>
            {missing.length > 0 ? <Bars total={videos.length} items={missing.map(({ part, count }) => ({ key: part, label: part, count }))} /> : <p className="adm2-help">Rien ne manque.</p>}
          </section>
        </div>
      ) : null}
      <VideoCatalogue page={page} title="Vidéos AVA" ai={false} />
    </div>
  );
}
