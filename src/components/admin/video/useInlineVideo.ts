import { useEffect, useMemo, useRef } from "react";
import Hls from "hls.js";
import { resolveNativeVideoSource } from "@/services/videoPlayback";

/** jsdom does not implement media playback (same guard as GumletVideoPlayer). */
const canControlNativeMedia = () =>
  typeof window !== "undefined" && !/jsdom/i.test(window.navigator.userAgent);

/** Autoplay may be refused; the controls stay available. */
function tryPlay(video: HTMLVideoElement) {
  if (canControlNativeMedia()) void video.play().catch(() => undefined);
}

/** Plays a Gumlet or plain video in the element it is given to. Shared by the two admins. */
export function useInlineVideo(videoUrl: string) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const source = useMemo(() => resolveNativeVideoSource(videoUrl), [videoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Same engine order as GumletVideoPlayer: hls.js first, native HLS as fallback.
    if (source.kind === "hls" && Hls.isSupported()) {
      const hls = new Hls();
      hls.attachMedia(video);
      hls.loadSource(source.url);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        tryPlay(video);
      });
      return () => hls.destroy();
    }

    video.src = source.url;
    tryPlay(video);
    return () => {
      if (!canControlNativeMedia()) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [source]);

  return videoRef;
}
