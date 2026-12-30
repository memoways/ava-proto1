/** PRD4 — Écran 8 : Conversation avec Max (toggle-to-talk, fond Max plein écran) */
import { neutralPortrait } from "./neutralPortrait";
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mic, Square, PhoneOff, Loader2, VideoOff, Phone } from "lucide-react";
import maxLarge from "@/assets/characters/max-large.jpg";
import maxAvatar from "@/assets/characters/max.jpg";
import emmaAvatar from "@/assets/characters/emma.jpg";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { AudioState, ConversationMessage } from "@/types";
import { cn } from "@/lib/utils";
import type { StreamingAvatarConnectionState } from "@/services/streamingAvatar";
import { sliceConversationForCharacter } from "@/services/characterConversation";
import { useUiText } from "@/services/locale/uiText";
import WhoIsWhoPanel from "./WhoIsWhoPanel";
import { videoShowsBlackHole } from "@/services/streamingAvatar/videoFrameGuard";

interface Props {
  /**
   * "call" is the smartphone voice call screen (round portrait, no avatar
   * video); "video" (default) is the full-screen avatar screen. Computed once by
   * the caller from the device class, never from `window` here.
   */
  layout?: "video" | "call";
  /**
   * Touch device (tablet; smartphone too, already covered by "call"): 44 px
   * targets, "touche" wording and `100svh` on the video screen. Computed once by
   * the caller from the device class; false keeps the desktop render unchanged.
   */
  touchFirst?: boolean;
  audioState: AudioState;
  userSubtitle: string;
  maxSubtitle: string;
  conversationLog: ConversationMessage[];
  sessionTimeRemaining: string;
  onPTTPress: () => void;
  onPTTRelease: () => void;
  /** Mode mains libres : un seul bouton pour ouvrir/couper le micro. */
  handsFree?: boolean;
  handsFreeListening?: boolean;
  /** First call, greeting not saved yet: the microphone waits. */
  /** The call microphone is being opened. */
  micOpening?: boolean;
  openingPending?: boolean;
  onToggleHandsFree?: () => void;
  onHangUp: () => void;
  streamingAvatarActive?: boolean;
  streamingAvatarState?: StreamingAvatarConnectionState;
  attachAvatarMedia?: (element: HTMLMediaElement | null) => void;
  /** "contain" shows the whole provider frame (LemonSlice); default crops to fill the screen. */
  avatarVideoFit?: "cover" | "contain";
  activeCharacter: RuntimeCharacter;
  /** Character the live video room was opened for (Max unless another one is linked). */
  avatarCharacter?: RuntimeCharacter;
  portraitUrl?: string | null;
  /**
   * Call shortcut: characters the player may call next (active, ready, never called in the session,
   * not the one on the line). Empty before the exchange threshold: nothing is shown.
   */
  shortcutCharacters?: RuntimeCharacter[];
  /** A click closes this call normally, then opens the chosen character's call screen. */
  onCallCharacter?: (character: RuntimeCharacter) => void;
  /** A cinematic is announced: no new turn and no interruption until it is over. */
  inputHeld?: boolean;
  /** A cinematic is coming: discreet capsule under the characters, with « Ignorer ». */
  cinematicAnnounced?: boolean;
  onIgnoreCinematic?: () => void;
  /**
   * Overlay cinematic visible: the character's image (photo, avatar stream, call portrait)
   * fades out and the screen turns transparent over the video; the avatar media stays
   * mounted so its voice goes on, and every control stays usable. Only what the player is
   * saying is written over the image, and the status line becomes a readable capsule.
   */
  cinematicOverlay?: boolean;
  /** « Qui est qui ? »: the button that opens the families. Put away while a video covers the screen. */
  whoIsWho?: boolean;
}

const characterCapsuleClass = "flex min-h-14 w-full items-center gap-3 rounded-full border bg-background/60 px-3 py-2 text-left backdrop-blur-md";

const ConversationScreen = ({
  layout = "video",
  touchFirst = false,
  audioState,
  userSubtitle,
  conversationLog,
  sessionTimeRemaining,
  onPTTPress,
  onPTTRelease,
  handsFree = false,
  handsFreeListening = false,
  micOpening = false,
  openingPending = false,
  onToggleHandsFree,
  onHangUp,
  streamingAvatarActive: streamingAvatarRequested = false,
  streamingAvatarState = "inactive",
  attachAvatarMedia,
  avatarVideoFit = "cover",
  activeCharacter,
  avatarCharacter = "max",
  portraitUrl = null,
  shortcutCharacters = [],
  onCallCharacter,
  inputHeld = false,
  cinematicAnnounced = false,
  onIgnoreCinematic,
  cinematicOverlay = false,
  whoIsWho = false,
}: Props) => {
  // Le flux vidéo en direct est celui du personnage qui a ouvert l'appel. Pour tout
  // autre personnage, on n'affiche ni le flux, ni sa dernière image figée : sa photo.
  const callLayout = layout === "call";
  const touchTargets = callLayout || touchFirst;
  // The call screen never shows the avatar stream, whatever the caller requests.
  const streamingAvatarActive = streamingAvatarRequested && activeCharacter === avatarCharacter && !callLayout;
  const disabled = openingPending || inputHeld || audioState === "mic_starting" || audioState === "user_finalizing" || audioState === "max_thinking" || audioState === "max_speaking";
  const recording = audioState === "user_speaking";

  const handleToggleTalk = useCallback(() => {
    if (openingPending) return;
    if (handsFree) {
      if (audioState !== "mic_starting" && !micOpening) onToggleHandsFree?.();
      return;
    }
    if (audioState === "idle" && !inputHeld) onPTTPress();
    else if (audioState === "user_speaking") onPTTRelease();
  }, [audioState, handsFree, handsFreeListening, inputHeld, micOpening, openingPending, onPTTPress, onPTTRelease, onToggleHandsFree]);

  useEffect(() => {
    const isInteractiveTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest("button, a, input, textarea, select, [role=button]")) || target.isContentEditable;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || isInteractiveTarget(event.target)) return;
      event.preventDefault();
      handleToggleTalk();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleToggleTalk]);

  // Only the user's words are displayed, scoped to the active character.
  const lastUserText = useMemo(() => {
    const visibleLog = sliceConversationForCharacter(conversationLog, activeCharacter);
    return [...visibleLog].reverse().find(message => message.role === "user")?.content ?? "";
  }, [activeCharacter, conversationLog]);

  // While the user is speaking, show the live interim STT text; otherwise the
  // last finalized user message from the log.
  const displayedUser = recording || audioState === "mic_starting" || audioState === "user_finalizing"
    ? userSubtitle
    : lastUserText;

  // Over a cinematic, only the sentence being said (until the character answers it), never an older one.
  const speakingNow = recording || audioState === "user_finalizing" || audioState === "max_thinking";
  const shownUser = cinematicOverlay && !speakingNow ? "" : displayedUser;
  // Over a bright image, plain text is unreadable: a dark capsule carries it.
  const overImage = "rounded-2xl bg-black/55 px-4 py-2 text-white backdrop-blur-sm";
  const canSpeak = cinematicOverlay && !openingPending && !inputHeld
    && (recording || (audioState === "idle" && (!handsFree || handsFreeListening)));
  const statusClass = cn("min-h-[1.25rem] text-xs uppercase tracking-[0.18em]",
    cinematicOverlay ? `${overImage} flex items-center gap-2 rounded-full py-1.5` : "text-muted-foreground/80");
  const canSpeakDot = canSpeak
    ? <span aria-hidden="true" data-testid="can-speak" className={cn("h-2 w-2 shrink-0 animate-pulse rounded-full motion-reduce:animate-none", recording ? "bg-primary" : "bg-emerald-400")} />
    : null;

  // Anti-flash : on garde en permanence la dernière image du flux dans un canvas.
  // Si le flux hoquette (waiting/stalled) ou se coupe, on fige cette image au lieu
  // d'afficher un écran noir ou de rebasculer brutalement sur la photo.
  const [videoLive, setVideoLive] = useState(false);
  // Once the live video is on screen it stays there until the stream is lost: a short stall
  // freezes the last frame instead of flashing the portrait.
  const [videoShown, setVideoShown] = useState(false);
  const [hasFrozenFrame, setHasFrozenFrame] = useState(false);
  // A frame with a black block over the character is never shown (see videoFrameGuard).
  const [blackFrame, setBlackFrame] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    attachAvatarMedia?.(element);
  }, [attachAvatarMedia]);

  // Checked before the video is first revealed, so that a bad first frame never flashes.
  const handleVideoLive = useCallback(() => {
    setBlackFrame(videoShowsBlackHole(videoRef.current));
    setVideoLive(true);
  }, []);
  const handleVideoStall = useCallback(() => setVideoLive(false), []);

  const streamLost =
    !streamingAvatarActive ||
    streamingAvatarState === "failed" ||
    streamingAvatarState === "disconnected" ||
    streamingAvatarState === "inactive";

  useEffect(() => {
    if (streamLost) {
      setVideoLive(false);
      setVideoShown(false);
    }
  }, [streamLost]);

  useEffect(() => {
    if (!streamingAvatarActive) {
      setHasFrozenFrame(false);
      setBlackFrame(false);
      return;
    }
    let raf = 0;
    let last = 0;
    const capture = (time: number) => {
      raf = requestAnimationFrame(capture);
      if (time - last < 200) return;
      last = time;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;
      if (canvas.width !== Math.min(video.videoWidth, 640)) {
        canvas.width = Math.min(video.videoWidth, 640);
        canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
      }
      const bad = videoShowsBlackHole(video);
      setBlackFrame(bad);
      if (bad) return; // the frozen copy keeps the last sound frame
      const context = canvas.getContext("2d");
      if (!context) return;
      try {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        setHasFrozenFrame(true);
      } catch {
        // Frame not drawable yet (tainted or not decoded) — on réessaie plus tard.
      }
    };
    raf = requestAnimationFrame(capture);
    return () => cancelAnimationFrame(raf);
  }, [streamingAvatarActive]);

  const warming = streamingAvatarState === "warming";
  const videoVisible = streamingAvatarActive && !streamLost && !warming && !blackFrame && (videoLive || videoShown);
  const frozenVisible = streamingAvatarActive && hasFrozenFrame && !videoVisible && !warming;
  useEffect(() => {
    if (videoVisible) setVideoShown(true);
  }, [videoVisible]);
  const photoVisible = !videoVisible && !frozenVisible;
  const displayName = displayNameForCharacter(activeCharacter);
  const uiText = useUiText();
  const name = { name: displayName };
  const portrait = portraitUrl ?? (activeCharacter === "max" ? maxAvatar : activeCharacter === "emma" ? emmaAvatar : neutralPortrait(activeCharacter));
  const backgroundPortrait = portraitUrl ?? (activeCharacter === "max" ? maxLarge : activeCharacter === "emma" ? emmaAvatar : neutralPortrait(activeCharacter));
  const shortcutControls = shortcutCharacters.length > 0 && onCallCharacter ? (
    <div data-testid="call-shortcuts" className="flex w-full flex-col items-stretch gap-2">
      {shortcutCharacters.map(target => {
        const targetName = displayNameForCharacter(target);
        return (
          <button
            key={target}
            type="button"
            data-character-capsule="shortcut"
            data-character={target}
            aria-label={uiText("conversation.callCharacter", { name: targetName })}
            onClick={() => onCallCharacter(target)}
            className={cn(characterCapsuleClass, touchTargets && "min-h-11",
              "border-accent bg-accent/15 text-foreground transition-colors hover:bg-accent/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent",
            )}
          >
            <img src={target === "max" ? maxAvatar : target === "emma" ? emmaAvatar : neutralPortrait(target)} alt="" className="h-8 w-8 shrink-0 rounded-full border border-border object-cover" />
            <span className="min-w-0 pr-1">
              <span className="block text-xs font-medium leading-none">{uiText("conversation.callCharacter", { name: targetName })}</span>
              <span className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-accent">
                <Phone aria-hidden="true" className="h-3 w-3 shrink-0" />
                {uiText("conversation.shortcut")}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  ) : null;

  // Its panel hangs from the header: that header then goes above the rest of the screen (`z-20`).
  const whoIsWhoPanel = whoIsWho && !cinematicOverlay ? <WhoIsWhoPanel touchTargets={touchTargets} /> : null;

  const headerExtras = (
    <>
    {shortcutControls}
    {/* In the header column, never over the conversation text. */}
    {cinematicAnnounced && (
      <div role="status" data-testid="cinematic-announced"
        className="flex min-h-9 w-full items-center gap-2 rounded-full border border-border/40 bg-background/60 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur-md">
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-foreground/70 motion-reduce:animate-none" />
        <span className="min-w-0 flex-1 leading-tight">{uiText("conversation.videoComing")}</span>
        {onIgnoreCinematic && (
          <button type="button" onClick={onIgnoreCinematic}
            className={cn(touchTargets && "min-h-11 px-2", "shrink-0 underline-offset-2 hover:text-foreground hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary")}>
            {uiText("conversation.ignore")}
          </button>
        )}
      </div>
    )}
    </>
  );

  // Hands free: the microphone is open from the start of the call, so the button never asks to open it meanwhile.
  const micStarting = micOpening || openingPending || audioState === "mic_starting";
  const micShownOpen = handsFreeListening || micStarting;

  const talkControls = (
    <>
    {/* Status helper line */}
    <p role="status" aria-live="polite" hidden={handsFree} className={cn(statusClass, handsFree && cinematicOverlay && "hidden")}>
      {!handsFree && canSpeakDot}
      {audioState === "idle" && (openingPending ? uiText("conversation.wait") : touchTargets ? uiText("conversation.tapToTalk") : uiText("conversation.clickToTalk"))}
      {audioState === "mic_starting" && uiText("conversation.micStarting")}
      {audioState === "user_speaking" && (touchTargets ? uiText("conversation.recordingTap") : uiText("conversation.recordingClick"))}
      {audioState === "user_finalizing" && uiText("conversation.finalizing")}
      {audioState === "max_thinking" && uiText("conversation.thinking", name)}
      {audioState === "max_speaking" && uiText("conversation.answering", name)}
    </p>

    {handsFree ? (
      <>
        <p role="status" aria-live="polite" className={statusClass}>
          {canSpeakDot}
          {(openingPending || !micShownOpen) && (audioState === "idle" || audioState === "user_speaking") && (openingPending ? uiText("conversation.wait") : touchTargets ? uiText("conversation.micMutedTap") : uiText("conversation.micMutedClick"))}
          {audioState === "mic_starting" && uiText("conversation.micStarting")}
          {handsFreeListening && audioState === "idle" && uiText("conversation.listening")}
          {handsFreeListening && audioState === "user_speaking" && uiText("conversation.hearing")}
          {audioState === "user_finalizing" && "…"}
          {audioState === "max_thinking" && uiText("conversation.thinking", name)}
          {audioState === "max_speaking" && (inputHeld ? uiText("conversation.answeringHeld", name) : uiText("conversation.answeringInterruptible", name))}
        </p>
        <button
          onClick={handleToggleTalk}
          disabled={micStarting}
          className={cn(
            "mt-1 flex min-h-12 items-center gap-3 rounded-full border-2 px-6 py-3 text-sm font-semibold uppercase tracking-wider backdrop-blur-md transition-all active:scale-95 disabled:cursor-wait tablet:min-h-14 tablet:px-8 tablet:text-base",
            micShownOpen
              ? "border-primary bg-primary/15 text-primary"
              : "border-primary bg-primary text-primary-foreground hover:brightness-110",
          )}
          aria-label={micShownOpen ? uiText("conversation.micOff") : uiText("conversation.micOn")}
        >
          {audioState === "mic_starting" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className={cn("h-5 w-5", micShownOpen && "animate-pulse")} />}
          <span>{micShownOpen ? uiText("conversation.micOpen") : uiText("conversation.micOn")}</span>
        </button>
      </>
    ) : (
    <>
    {/* Toggle Mic button — clear start/stop switch */}
    <button
      onClick={handleToggleTalk}
      disabled={disabled}
      className={cn(
        "mt-1 flex min-h-12 items-center gap-3 rounded-full border-2 px-6 py-3 text-sm font-semibold uppercase tracking-wider backdrop-blur-md transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 tablet:min-h-14 tablet:px-8 tablet:text-base",
        recording
          ? "border-destructive bg-destructive text-destructive-foreground shadow-[0_0_36px_-4px_hsl(var(--destructive)/0.8)] animate-pulse"
          : "border-primary bg-primary text-primary-foreground hover:brightness-110",
      )}
      aria-label={recording ? uiText("conversation.stopRecording") : uiText("conversation.startRecording")}
    >
      {audioState === "mic_starting" || audioState === "user_finalizing" || audioState === "max_thinking" ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : recording ? (
        <Square className="h-5 w-5 fill-current" />
      ) : (
        <Mic className="h-5 w-5" />
      )}
      <span>{recording ? uiText("conversation.stop") : uiText("conversation.start")}</span>
    </button>
    </>
    )}
    </>
  );

  if (callLayout) {
    const callStatus = audioState === "max_speaking" ? uiText("conversation.statusSpeaking")
      : audioState === "max_thinking" ? uiText("conversation.statusThinking")
      : audioState === "user_speaking" || handsFreeListening ? uiText("conversation.statusListening")
      : uiText("conversation.statusOnline");
    return (
      <div
        data-layout="call"
        data-cinematic-overlay={cinematicOverlay ? "true" : undefined}
        className={cn("relative flex min-h-[100svh] flex-col overflow-hidden transition-colors duration-500", cinematicOverlay ? "bg-transparent" : "bg-background")}
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingBottom: "env(safe-area-inset-bottom)",
          paddingLeft: "env(safe-area-inset-left)",
          paddingRight: "env(safe-area-inset-right)",
        }}
      >
        {/* Top left: call shortcut and cinematic capsule; top right: Terminer l'appel, timer below. */}
        <header className={cn("relative z-10 flex items-start justify-between gap-3 px-4 pt-4", whoIsWho && "z-20")}>
          <div data-call-slot="characters" className="flex w-44 min-w-0 max-w-[60%] flex-col items-stretch gap-2">
            {headerExtras}
          </div>
          <div data-call-slot="hang-up" className="flex shrink-0 flex-col items-end gap-2">
            <button
              onClick={onHangUp}
              className="flex min-h-11 items-center gap-2 rounded-full border border-border/40 bg-background/60 px-4 py-2 text-sm text-foreground/80 transition-colors hover:bg-destructive/20 hover:text-destructive"
            >
              <PhoneOff className="h-4 w-4" />
              {uiText("conversation.hangUp")}
            </button>
            <span
              aria-label={uiText("conversation.timeLeft")}
              className="rounded-full border border-border/40 bg-background/60 px-3 py-1.5 font-mono text-xs text-foreground/70"
            >
              {sessionTimeRemaining}
            </span>
            {whoIsWhoPanel}
          </div>
        </header>

        <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 px-4 py-6 text-center">
          <img
            src={portrait}
            alt={uiText("conversation.portrait", name)}
            data-testid="call-portrait"
            className={cn(
              "h-36 w-36 rounded-full border-2 object-cover transition-[box-shadow,opacity] duration-500",
              audioState === "max_speaking" ? "border-primary shadow-[0_0_40px_-6px_hsl(var(--primary)/0.8)]" : "border-border",
              cinematicOverlay && "opacity-0",
            )}
          />
          {/* Cinematic overlay: only the player's current words are written over the image. */}
          <h1 className={cn("font-serif text-3xl text-foreground", cinematicOverlay && "invisible")}>{displayName}</h1>
          <p data-testid="call-status" aria-live="polite" className={cn("text-xs uppercase tracking-[0.18em] text-muted-foreground", cinematicOverlay && "invisible")}>
            {callStatus}
          </p>
          {shownUser && (
            <p data-testid="player-words" className={cn("mt-4 max-w-sm text-base italic leading-snug", cinematicOverlay ? overImage : "text-foreground/90")} aria-live="polite">
              {uiText("conversation.playerQuote", { text: shownUser })}
            </p>
          )}
        </main>

        <section className="relative z-10 px-4 pb-6 pt-4">
          <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3">
            {talkControls}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      data-touch-first={touchFirst ? "true" : undefined}
      data-cinematic-overlay={cinematicOverlay ? "true" : undefined}
      className={cn("relative flex flex-col overflow-hidden transition-colors duration-500", cinematicOverlay ? "bg-transparent" : "bg-background", touchFirst ? "min-h-[100svh]" : "min-h-screen")}
    >
      {/* Background photo (Max plein cadre) — masquée dès qu'une image vidéo existe */}
      <div
        className={cn(
          "absolute inset-0 bg-cover bg-center transition-opacity duration-500",
          photoVisible && !cinematicOverlay ? "opacity-100" : "opacity-0",
        )}
        style={{ backgroundImage: `url(${backgroundPortrait})` }}
        aria-hidden
      />
      {streamingAvatarActive && (
        <canvas
          ref={canvasRef}
          className={cn(
            "absolute inset-0 h-full w-full transition-opacity duration-300",
            avatarVideoFit === "contain" ? "object-contain" : "object-cover",
            frozenVisible && !cinematicOverlay ? "opacity-100" : "opacity-0",
          )}
          aria-hidden
        />
      )}
      {streamingAvatarActive && (
        <video
          ref={attachVideo}
          autoPlay
          playsInline
          muted={false}
          onLoadedData={handleVideoLive}
          onPlaying={handleVideoLive}
          onCanPlay={handleVideoLive}
          onWaiting={handleVideoStall}
          onStalled={handleVideoStall}
          onEmptied={handleVideoStall}
          className={cn(
            "absolute inset-0 h-full w-full transition-opacity duration-300",
            avatarVideoFit === "contain" ? "object-contain" : "object-cover",
            videoVisible && !cinematicOverlay ? "opacity-100" : "opacity-0",
          )}
          aria-label={uiText("conversation.liveVideo", name)}
        />
      )}


      {/* Dark gradients to keep face area clear and bottom legible */}
      <div
        className={cn("pointer-events-none absolute inset-0", cinematicOverlay && "opacity-0")}
        style={{
          background:
            "linear-gradient(to bottom, hsl(var(--background)/0.55) 0%, hsl(var(--background)/0.08) 22%, hsl(var(--background)/0.05) 45%, hsl(var(--background)/0.75) 78%, hsl(var(--background)/0.97) 100%)",
        }}
        aria-hidden
      />

      {/* HUD top */}
      <header className={cn("relative z-10 flex flex-wrap items-start justify-between gap-3 p-4 md:p-6", whoIsWho && "z-20")}>
        <div className="flex w-40 max-w-full flex-col items-stretch gap-2">
          <div data-character-capsule="current" className={cn(characterCapsuleClass, "border-border/40")}>
            <img src={portrait} alt={uiText("conversation.portrait", name)} className="h-8 w-8 rounded-full border border-border object-cover" />
            <div className="pr-2">
              <p className="text-xs font-medium leading-none text-foreground">{displayName}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{uiText("conversation.statusOnline")}</p>
            </div>
          </div>
          {headerExtras}
        </div>
        {streamingAvatarActive && (streamingAvatarState === "connecting" || warming) && (
          <div className="flex items-center gap-2 rounded-full border border-border/40 bg-background/60 px-3 py-2 text-xs text-muted-foreground backdrop-blur-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {uiText("conversation.videoConnecting")}
          </div>
        )}
        {streamingAvatarActive && (streamingAvatarState === "failed" || streamingAvatarState === "disconnected") && (
          <div className="flex items-center gap-2 rounded-full border border-border/40 bg-background/60 px-3 py-2 text-xs text-muted-foreground backdrop-blur-md">
            <VideoOff className="h-3.5 w-3.5" />
            {uiText("conversation.voiceMode")}
          </div>
        )}
        {/* Touch screens: Terminer on top, timer below (DOM order kept for desktop). */}
        <div className={cn("flex items-center gap-2", touchFirst && "flex-col-reverse items-end")}>
          {whoIsWhoPanel}
          <span
            aria-label={uiText("conversation.timeLeft")}
            className="rounded-full border border-border/40 bg-background/60 px-3 py-2 font-mono text-xs text-foreground/70 backdrop-blur-md"
          >
            {sessionTimeRemaining}
          </span>
          <button
            onClick={onHangUp}
            className={cn(
              "flex items-center gap-2 rounded-full border border-border/40 bg-background/60 px-3 py-2 text-sm text-foreground/80 backdrop-blur-md transition-colors hover:bg-destructive/20 hover:text-destructive",
              touchFirst && "min-h-11 px-4",
            )}
          >
            <PhoneOff className="h-4 w-4" />
            {uiText("conversation.hangUp")}
          </button>
        </div>
      </header>

      <div className="flex-1" />

      {/* Bottom: live user transcription, then the exact submitted line */}
      <section className="relative z-10 px-4 pb-6 md:px-8 md:pb-8 tablet:pb-10">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3 tablet:gap-4">

          {shownUser && (
            <p
              data-testid="player-words"
              className={cn("text-center text-base italic leading-snug md:text-lg", cinematicOverlay ? overImage : "text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]")}
              aria-live="polite"
            >
              {uiText("conversation.playerQuote", { text: shownUser })}
            </p>
          )}

          {talkControls}
        </div>
      </section>
    </div>
  );
};

export default ConversationScreen;
