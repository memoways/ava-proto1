/**
 * Open microphone of the conversational questionnaire (v2 lot 7 ter): allowed
 * once from a gesture, kept for the whole questionnaire. Capture goes through
 * the STT facade only (`src/services/stt`): `listen()` opens a session,
 * `finish()` flushes the last words and closes it, `close()` releases
 * everything. The text is shown while the participant speaks and stays
 * editable; nothing is sent on its own. No audio is stored.
 *
 * The microphone stream stays here and each answer gets its own session on a
 * clone of it: no new permission request, and nothing leaves the device between
 * two answers. Sessions are not paused and resumed: in the 30 November 2026
 * trial (simulated microphone) resumed Deepgram streams were closed by the
 * provider, cause not established.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createConfiguredSTT, getSTTProviderDefinition, resolveRuntimeSTTProvider, type STTSession } from "@/services/stt";
import { micConstraints } from "@/services/micAccess";
import { describeMicStartError } from "@/services/micStartError";
import { trackEvent } from "@/services/posthogService";
import { sessionUiText } from "@/services/locale/uiText";

export type DictationStatus = "paused" | "starting" | "listening" | "finalizing";
/** Why the microphone is off until the participant asks for it again. */
export type DictationOff = "cut" | "error" | "background";

export const joinDictation = (current: string, addition: string): string =>
  [current.trim(), addition.trim()].filter(Boolean).join(" ");

/** Longest wait for the provider connection before the words are expected. */
const READY_TIMEOUT_MS = 10_000;

/** Read when the error happens, in the session language (lot M8). */
const micError = () => sessionUiText("voiceQuestionnaire.dictationUnavailable");

function stopTracks(stream: Promise<MediaStream> | null) {
  void stream?.then((s) => s.getTracks().forEach((track) => track.stop())).catch(() => {});
}

async function isBatchProvider(): Promise<boolean> {
  try {
    return getSTTProviderDefinition(await resolveRuntimeSTTProvider()).mode === "batch";
  } catch {
    return false;
  }
}

/** `onFinal` receives text the provider finalizes outside of `finish()`. */
export function useDictation({ onFinal }: { onFinal: (text: string) => void }) {
  const [status, setStatus] = useState<DictationStatus>("paused");
  const [off, setOff] = useState<DictationOff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [partial, setPartialState] = useState("");
  const [batch, setBatch] = useState(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const streamRef = useRef<Promise<MediaStream> | null>(null);
  const sessionRef = useRef<STTSession | null>(null);
  const partialRef = useRef("");
  /** Final texts received while `finish()` runs (null = not finishing). */
  const finishingRef = useRef<{ texts: string[]; hidden: boolean } | null>(null);
  /** Bumped by `close()`: whatever was pending belongs to a released microphone. */
  const epochRef = useRef(0);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  /** Same as `off`, readable inside a queued operation. */
  const offRef = useRef<DictationOff | null>(null);

  const setPartial = useCallback((text: string) => {
    partialRef.current = text;
    setPartialState(finishingRef.current?.hidden ? "" : text);
  }, []);

  const release = useCallback((session: STTSession | null) => {
    if (!session) return;
    if (sessionRef.current === session) sessionRef.current = null;
    try { void Promise.resolve(session.stop()).catch(() => {}); } catch { /* already closed */ }
  }, []);

  const turnOff = useCallback((reason: DictationOff | null) => {
    offRef.current = reason;
    setOff(reason);
  }, []);

  /** Releases the session and the microphone. */
  const close = useCallback(() => {
    epochRef.current += 1;
    queueRef.current = Promise.resolve();
    release(sessionRef.current);
    stopTracks(streamRef.current);
    streamRef.current = null;
    finishingRef.current = null;
    setPartial("");
    setStatus("paused");
  }, [release, setPartial]);

  const fail = useCallback((message: string) => {
    // Keep what the participant saw.
    const seen = partialRef.current.trim();
    close();
    if (seen) onFinalRef.current(seen);
    turnOff("error");
    setError(message);
  }, [close, turnOff]);

  const failMic = useCallback((err: unknown) => {
    const info = describeMicStartError(err);
    fail(info.kind === "permission"
      ? sessionUiText("voiceQuestionnaire.dictationDenied")
      : sessionUiText("voiceQuestionnaire.dictationError", { title: sessionUiText(info.titleKey) }));
  }, [fail]);

  const acquire = useCallback((): Promise<MediaStream> => {
    if (streamRef.current) return streamRef.current;
    const request = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia(micConstraints({ channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }))
      : Promise.reject(new Error("getUserMedia unavailable"));
    streamRef.current = request;
    request.catch((err) => { if (streamRef.current === request) failMic(err); });
    return request;
  }, [failMic]);

  /** Must be called from a gesture (iOS): allows the microphone, or asks for it again. */
  const enable = useCallback(() => {
    turnOff(null);
    setError(null);
    void acquire().catch(() => { /* reported by acquire */ });
  }, [acquire, turnOff]);

  const run = useCallback(<T,>(operation: () => Promise<T>): Promise<T> => {
    const result = queueRef.current.then(operation);
    queueRef.current = result.catch(() => {});
    return result;
  }, []);

  const open = useCallback(async (epoch: number) => {
    setStatus("starting");
    let session: STTSession | null = null;
    try {
      const master = await acquire();
      if (epoch !== epochRef.current) return;
      // The session owns (and stops) its clone; the master stream stays allowed.
      const initialStream = typeof master.clone === "function" ? master.clone() : master;
      const isBatch = await isBatchProvider();
      session = await createConfiguredSTT(
        (text, isFinal) => {
          if (!session || sessionRef.current !== session) return;
          if (!isFinal) {
            setPartial(text);
            return;
          }
          const clean = text.trim();
          const finishing = finishingRef.current;
          if (finishing) {
            if (clean) finishing.texts.push(clean);
          } else if (clean) onFinalRef.current(clean);
          setPartial("");
        },
        {
          initialStream,
          onError: (err) => {
            if (!session || sessionRef.current !== session) return;
            console.warn("[Conversational questionnaire] dictation error:", err);
            fail(micError());
          },
        },
      );
      if (epoch !== epochRef.current) {
        release(session);
        return;
      }
      sessionRef.current = session;
      setBatch(isBatch);
      await session.start();
      session.setManualMode(true);
      // « Je vous écoute » only once the connection takes the audio.
      const deadline = Date.now() + READY_TIMEOUT_MS;
      while (!session.isActive && epoch === epochRef.current && sessionRef.current === session && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      if (epoch !== epochRef.current || sessionRef.current !== session) return;
      if (!session.isActive) {
        fail(micError());
        return;
      }
      setStatus("listening");
    } catch (err) {
      if (epoch !== epochRef.current) return;
      release(session);
      failMic(err);
    }
  }, [acquire, fail, failMic, release, setPartial]);

  const listen = useCallback(() => run(async () => {
    if (offRef.current || sessionRef.current) return;
    await open(epochRef.current);
  }), [open, run]);

  /**
   * Ends the current answer: resolves with the words not yet delivered through
   * `onFinal`, then the session is closed. `hidden` removes the live text at
   * once (the caller already copied it into the field).
   */
  const finish = useCallback((options: { hidden?: boolean } = {}): Promise<string> => {
    if (options.hidden) setPartialState("");
    return run(async () => {
      const session = sessionRef.current;
      if (!session) return "";
      const epoch = epochRef.current;
      const finishing = { texts: [] as string[], hidden: options.hidden === true };
      finishingRef.current = finishing;
      setStatus("finalizing");
      const partialAtStop = partialRef.current.trim();
      let flushFailed = false;
      try {
        await session.flush();
      } catch (err) {
        flushFailed = true;
        console.warn("[Conversational questionnaire] dictation flush failed:", err);
      }
      if (epoch !== epochRef.current) return "";
      const finalText = finishing.texts.join(" ");
      // The words already shown are kept when no final text comes back.
      const kept = finalText ? "" : partialRef.current.trim();
      release(session);
      finishingRef.current = null;
      setPartial("");
      setStatus("paused");
      trackEvent("conversational_dictation_finished", {
        partial_chars_at_stop: partialAtStop.length,
        final_chars: finalText.length,
        kept_partial_chars: kept.length,
        flush_failed: flushFailed,
      });
      return finalText || kept;
    });
  }, [release, run, setPartial]);

  /** The participant turns the microphone off: it stays off until `enable()`. */
  const cut = useCallback(async () => {
    const tail = await finish();
    close();
    turnOff("cut");
    return tail;
  }, [close, finish, turnOff]);

  // Backgrounded app: the microphone is released and comes back on request only.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "hidden" || !streamRef.current) return;
      const seen = partialRef.current.trim();
      close();
      if (seen) onFinalRef.current(seen);
      turnOff("background");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [close, turnOff]);

  useEffect(() => close, [close]);

  return { status, off, error, partial, batch, enable, listen, finish, cut, close };
}
