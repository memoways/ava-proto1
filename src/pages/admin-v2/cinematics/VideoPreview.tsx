import { useEffect, useState } from "react";
import { useInlineVideo } from "@/components/admin/video/useInlineVideo";
import { resolveGumletThumbnailUrl } from "@/services/videoPlayback";

interface Props {
  videoUrl: string | null;
  title: string;
  playing: boolean;
  onPlay: () => void;
  onClose: () => void;
}

function Player({ videoUrl, title }: { videoUrl: string; title: string }) {
  return <video ref={useInlineVideo(videoUrl)} controls playsInline aria-label={title} />;
}

/** Image of a video, replaced by its player on demand. */
export function VideoPreview({ videoUrl, title, playing, onPlay, onClose }: Props) {
  const thumbnail = resolveGumletThumbnailUrl(videoUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [thumbnail]);

  if (!videoUrl) return <span className="adm2-video-image adm2-video-none">Média absent</span>;
  if (playing) {
    return (
      <div className="adm2-video-playing">
        <div className="adm2-video-image"><Player videoUrl={videoUrl} title={title} /></div>
        <button type="button" className="adm2-button adm2-button-quiet" aria-label={`Fermer la lecture de ${title}`} onClick={onClose}>Fermer la lecture</button>
      </div>
    );
  }
  return (
    <button type="button" className="adm2-video-image" aria-label={`Lire ${title}`} onClick={onPlay}>
      {thumbnail && !failed ? <img src={thumbnail} alt="" loading="lazy" onError={() => setFailed(true)} /> : null}
      <span className="adm2-video-play" aria-hidden>▶</span>
    </button>
  );
}
