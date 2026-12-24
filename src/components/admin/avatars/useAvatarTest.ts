import { useCallback, useEffect, useRef, useState } from "react";
import {
  createResponseOutput,
  loadStreamingAvatarSettingsFromDB,
  type ResponseOutput,
  type StreamingAvatarSettings,
} from "@/services/streamingAvatar";
import { describeWarmUp } from "@/services/streamingAvatar/networkPath";
import { createPRD4Session } from "@/services/prd4Session";
import { supabase } from "@/integrations/supabase/client";

export const TEST_PHRASE =
  "Bonjour, c'est Max. Ceci est un test privé de l'avatar vidéo, personne d'autre ne l'entend.";

export interface TestLogEntry {
  at: number;
  label: string;
  tone?: "info" | "ok" | "error";
}

export interface TestSummary {
  provider: string;
  finalMode: "video" | "tts";
  sessionId: string | null;
  externalSessionId: string | null;
  connectionMs: number | null;
  firstPlaybackMs: number | null;
  playbackTotalMs: number | null;
  totalMs: number;
  error: string | null;
  /** Interrupted by the person, or by leaving. */
  stopped: boolean;
}

/** What the new admin adds: a failed read opens nothing, and the paid session is asked about first. */
export interface AvatarTestGuards {
  load: () => Promise<StreamingAvatarSettings>;
  ask: (settings: StreamingAvatarSettings) => boolean | Promise<boolean>;
}

/** The private test of the video avatar, shared by the two admins: one paid session, always closed at the end. */
export function useAvatarTest(settings: StreamingAvatarSettings, guards?: AvatarTestGuards) {
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<TestLogEntry[]>([]);
  const [summary, setSummary] = useState<TestSummary | null>(null);
  /** Since when the service is called, until it is closed. */
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const outputRef = useRef<ResponseOutput | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  /** End of the session being closed: `dispose` answers at once when it is called again. */
  const closingRef = useRef<Promise<void> | null>(null);
  const [closing, setClosing] = useState(false);
  const guarded = useRef(guards);
  guarded.current = guards;

  const push = useCallback((label: string, tone: TestLogEntry["tone"] = "info") => {
    setLogs((current) => [...current, { at: Date.now(), label, tone }]);
  }, []);

  const cleanup = useCallback(async (sessionId: string | null) => {
    const output = outputRef.current;
    outputRef.current = null;
    if (output && !closingRef.current) closingRef.current = output.dispose().catch(() => {});
    await closingRef.current;
    if (sessionId) {
      const { error } = await supabase
        .from("sessions")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", sessionId);
      if (error && guarded.current) push(`Session Ava ${sessionId.slice(0, 8)}… non marquée comme terminée : ${error.message}`, "error");
    }
  }, [push]);

  useEffect(() => {
    const close = () => {
      abortRef.current?.abort();
      if (outputRef.current) closingRef.current ??= outputRef.current.dispose().catch(() => {});
      outputRef.current = null;
    };
    // Closing the tab unmounts nothing.
    if (guarded.current) window.addEventListener("pagehide", close);
    return () => {
      window.removeEventListener("pagehide", close);
      close();
    };
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    outputRef.current?.interrupt();
    // Also ends a connection still opening, which `interrupt` does not.
    if (guarded.current && outputRef.current && !closingRef.current) {
      closingRef.current = outputRef.current.dispose().catch(() => {});
      setClosing(true);
      push("Fermeture demandée : si le service ouvre encore la session, elle est fermée dès sa réponse.");
    }
  }, [push]);

  const run = useCallback(async () => {
    setRunning(true);
    setLogs([]);
    setSummary(null);
    const abort = new AbortController();
    abortRef.current = abort;
    closingRef.current = null;
    const startedAt = performance.now();
    let sessionId: string | null = null;
    let connectionMs: number | null = null;
    let firstPlaybackMs: number | null = null;
    let playbackTotalMs: number | null = null;
    let finalMode: TestSummary["finalMode"] = "tts";
    let errorMessage: string | null = null;
    let externalSessionId: string | null = null;

    let refused = false;
    let externalStarted = false;
    // Leaving or interrupting between two steps must not open what comes next.
    const goOn = () => { if (guarded.current && abort.signal.aborted) throw new Error("Essai interrompu"); };

    let effective = settings;
    try {
      push("Lecture de la configuration enregistrée…");
      effective = await (guarded.current?.load ?? loadStreamingAvatarSettingsFromDB)();
      push(`Fournisseur enregistré : ${effective.activeProvider}`, "ok");
      goOn();
      if (guarded.current && !await guarded.current.ask(effective)) {
        refused = true;
        return;
      }
      goOn();

      push("Création d'une session privée de test…");
      sessionId = await createPRD4Session(null, "max", {
        modalite_voix: "push_to_talk",
        output_mode: "streaming_avatar",
      } as never);
      push(`Session privée ${sessionId.slice(0, 8)}… créée`, "ok");
      goOn();

      const output = await createResponseOutput({
        mode: "streaming_avatar",
        avatarSettings: effective,
        callbacks: {
          onConnectionStateChange: (state) => push(`État connexion : ${state}`),
          onStreamReady: () => push("Flux média prêt (audio + vidéo)", "ok"),
          onMediaDiagnostics: diagnostics => {
            if (diagnostics.event === "tracks") push(`Pistes reçues : audio=${diagnostics.audioTracks}, vidéo=${diagnostics.videoTracks}`);
            if (diagnostics.event === "playback") push(`Lecture navigateur : ${diagnostics.playback}${diagnostics.errorName ? ` (${diagnostics.errorName})` : ""}`, diagnostics.playback === "playing" ? "ok" : "error");
            if (diagnostics.event === "cpu") push(`Charge locale Daily : ${diagnostics.cpuState} (${diagnostics.cpuReason})`, diagnostics.cpuState === "high" ? "error" : "info");
            if (diagnostics.event === "warm_up") push(describeWarmUp(diagnostics), diagnostics.warmUpComplete === false ? "error" : "info");
            if (diagnostics.event === "av_sync") push(`Synchro audio/vidéo : écart ${diagnostics.avOffsetMs ?? "—"} ms (image ${Number(diagnostics.avOffsetMs) > 0 ? "en avance" : "en retard"}), tampons audio ${diagnostics.audioPlayoutTargetMs} ms / vidéo ${diagnostics.videoPlayoutTargetMs} ms${diagnostics.avSyncState === "ineffective" ? " — correction sans effet, arrêtée" : ""}`, diagnostics.avSyncState === "ineffective" ? "error" : "info");
            if (diagnostics.event === "network") push(`Réseau : ${diagnostics.networkState}, audio ${diagnostics.audioBitrate ?? "—"} bit/s, vidéo ${diagnostics.videoBitrate ?? "—"} bit/s, pertes audio ${diagnostics.audioPacketLoss ?? "—"}, vidéo ${diagnostics.videoPacketLoss ?? "—"}, jitter audio ${diagnostics.audioJitter ?? "—"}, vidéo ${diagnostics.videoJitter ?? "—"}, RTT ${diagnostics.roundTripTime ?? "—"}`);
          },
          onDisconnected: (reason) => push(`Déconnexion : ${reason ?? "inconnue"}`, "error"),
          onSpeakStart: () => push("L'avatar commence à parler", "ok"),
          onSpeakEnd: () => push("L'avatar a fini de parler", "ok"),
        },
      });
      outputRef.current = output;
      goOn();

      push(`Connexion au fournisseur ${effective.activeProvider}…`);
      const connectStartedAt = performance.now();
      setOpenedAt(Date.now());
      externalStarted = true;
      // Aborting the start request would lose its answer, and with it the only way to end a session
      // the service still creates: without a signal, the disposed output ends it when the answer comes.
      await output.prepare(guarded.current ? { sessionId } : { sessionId, signal: abort.signal });
      connectionMs = Math.round(performance.now() - connectStartedAt);
      externalSessionId = output.externalSessionId;
      goOn();
      push(`Connexion établie en ${connectionMs} ms`, "ok");

      if (videoRef.current) {
        output.attachMedia(videoRef.current);
        push("Flux attaché à l'élément vidéo");
      }

      push("Envoi de la phrase de test…");
      const result = await output.renderText(TEST_PHRASE, {
        sessionId,
        turnId: "avatar-test",
        signal: abort.signal,
      });
      firstPlaybackMs = result.firstPlaybackStartMs;
      playbackTotalMs = result.playbackTotalMs;
      finalMode = result.started ? "video" : "tts";
      push(
        `Rendu ${result.status} — ${result.playedSegments}/${result.generatedSegments} segments`,
        result.status === "played" ? "ok" : "error",
      );
    } catch (error) {
      finalMode = "tts";
      if (guarded.current && abort.signal.aborted) push("Essai interrompu");
      else {
        errorMessage = error instanceof Error ? error.message : String(error);
        push(`Échec : ${errorMessage} → repli TTS en session réelle`, "error");
      }
    } finally {
      await cleanup(sessionId);
      setOpenedAt(null);
      if (refused) setLogs([]);
      else if (!guarded.current) push("Session de test fermée");
      // The providers keep a failed end to themselves: never claim that the session is closed.
      else if (externalStarted) push("Essai terminé : fermeture demandée au service, qui ne la confirme pas ici.");
      if (!refused) setSummary({
        provider: effective.activeProvider,
        finalMode,
        sessionId,
        externalSessionId,
        connectionMs,
        firstPlaybackMs,
        playbackTotalMs,
        totalMs: Math.round(performance.now() - startedAt),
        error: errorMessage,
        stopped: abort.signal.aborted,
      });
      abortRef.current = null;
      setRunning(false);
      setClosing(false);
    }
  }, [cleanup, push, settings]);

  return { running, closing, logs, summary, openedAt, videoRef, run, stop };
}

export function ms(value: number | null): string {
  return value === null ? "—" : `${value} ms`;
}
