import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GumletVideoPlayer from "./GumletVideoPlayer";

const instances = vi.hoisted(() => [] as Array<{
  config: { autoStartLoad: boolean };
  handlers: Record<string, () => void>;
  startLevel: number;
  startLoad: ReturnType<typeof vi.fn>;
}>);

vi.mock("hls.js", () => {
  class FakeHls {
    static Events = { MANIFEST_PARSED: "parsed", SUBTITLE_TRACKS_UPDATED: "subtitles", ERROR: "error" };
    static isSupported() { return true; }
    handlers: Record<string, () => void> = {};
    levels = [360, 480, 720, 1080].map((height) => ({ height }));
    subtitleTracks: unknown[] = [];
    startLevel = -1;
    startLoad = vi.fn();
    constructor(public config: { autoStartLoad: boolean }) { instances.push(this as never); }
    on(event: string, handler: () => void) { this.handlers[event] = handler; }
    attachMedia() {}
    loadSource() {}
    stopLoad() {}
    detachMedia() {}
    destroy() {}
  }
  return { default: FakeHls };
});

const URL = "https://gumlet.tv/watch/6acc8341689a80cf2e4a427d";
const player = (prewarmed?: boolean) =>
  <GumletVideoPlayer videoUrl={URL} prewarmed={prewarmed} active={false} onComplete={() => {}} onSkip={() => {}} />;

describe("GumletVideoPlayer, warmed video", () => {
  beforeEach(() => { instances.length = 0; });

  it("starts loading on the warmed 720p stream, automatic quality left on", () => {
    render(player(true));
    const [hls] = instances;
    expect(hls.config.autoStartLoad).toBe(false);
    hls.handlers.parsed();
    expect(hls.startLevel).toBe(2);
    expect(hls.startLoad).toHaveBeenCalledTimes(1);
  });

  it("leaves a video that was not warmed as before", () => {
    render(player());
    const [hls] = instances;
    expect(hls.config.autoStartLoad).toBe(true);
    hls.handlers.parsed();
    expect(hls.startLevel).toBe(-1);
    expect(hls.startLoad).not.toHaveBeenCalled();
  });

  it("does not reload the video when only the flag changes", () => {
    const view = render(player(true));
    view.rerender(player(false));
    expect(instances).toHaveLength(1);
  });
});
