/** Microphone before the call: permission, test and refusal (`docs/plan_micro_pret_avant_appel.md`). */
import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  isMicVerified, isWebKitBrowser, listMics, onMicPermissionChange, preferredMicId, readMicPermission, requestMic,
  setMicVerified, setPreferredMicId, stopMicStream, streamMicId, type MicDevice, type MicPermission,
} from "@/services/micAccess";
import { startMicMeter } from "@/services/micLevel";
import { describeMicStartError, type MicStartErrorInfo } from "@/services/micStartError";
import type { UiTextKey } from "@/services/locale/catalog";
import { useUiText } from "@/services/locale/uiText";

/** Silence before the player is told and offered another microphone. */
const SILENT_AFTER_MS = 6_000;
/** A meter that does not start is given up; the microphone stays allowed. */
const METER_START_MS = 3_000;
/** No question is shown when the browser already knows the answer: avoids a flash before the call. */
const GATE_DELAY_MS = 400;

/** `untested`: allowed, but no voice was ever heard on this device. `granted` and `heard`: ready to start. */
export type MicSetupStatus = "checking" | "ask" | "waiting" | "listening" | "silent" | "heard" | "untested" | "granted" | "problem";

export interface MicSetup {
  status: MicSetupStatus;
  level: number;
  error: MicStartErrorInfo | null;
  /** From a click: asks the browser, then listens. */
  start: () => void;
  /** Closes a running test without touching the screen. */
  close: () => void;
  /** Input used by the test, when the browser says it. */
  deviceId: string | null;
  /** Releases the microphone; the permission stays. */
  release: () => void;
}

export function useMicSetup(): MicSetup {
  const [status, setStatus] = useState<MicSetupStatus>("checking");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<MicStartErrorInfo | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const runRef = useRef(0);
  const cleanupRef = useRef<(() => void) | null>(null);

  const close = useCallback(() => {
    runRef.current += 1;
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(() => {
    let active = true;
    const apply = (permission: MicPermission) => {
      if (!active) return;
      // Only idle states follow the browser; a test in progress keeps its own result.
      setStatus((current) => {
        if (!["checking", "ask", "untested", "granted", "problem"].includes(current)) return current;
        const verified = isMicVerified();
        // A browser that cannot say: a microphone already heard here is checked again before the ringing.
        if (permission === "granted" || (permission === "unknown" && verified)) {
          return verified || current === "granted" ? "granted" : "untested";
        }
        if (current === "problem") return current;
        return "ask";
      });
    };
    void readMicPermission().then(apply);
    const unsubscribe = onMicPermissionChange(apply);
    return () => { active = false; unsubscribe(); close(); };
  }, [close]);

  const release = useCallback(() => {
    close();
    setLevel(0);
    setStatus((current) => current === "listening" || current === "silent" ? "untested" : current === "waiting" ? "ask" : current);
  }, [close]);

  const start = useCallback(() => {
    close();
    const run = runRef.current;
    const live = () => runRef.current === run;
    setError(null);
    setLevel(0);
    setStatus("waiting");
    // Directly in the click: some browsers refuse the question otherwise.
    requestMic().then((stream) => {
      if (!live()) { stopMicStream(stream); return; }
      setDeviceId(streamMicId(stream));
      // Already heard here, the browser only had to be asked again: no second test.
      if (isMicVerified()) { stopMicStream(stream); setStatus("granted"); return; }
      let measured = false;
      let meter: { stop(): void } | null = null;
      let silentTimer = 0;
      const giveUp = window.setTimeout(() => finish("granted"), METER_START_MS);
      let lastShown = 0;
      cleanupRef.current = () => {
        window.clearTimeout(giveUp); window.clearTimeout(silentTimer);
        meter?.stop(); stopMicStream(stream);
      };
      const finish = (next: MicSetupStatus) => {
        if (!live()) return;
        close();
        if (next === "heard") setMicVerified(true);
        setStatus(next);
      };
      startMicMeter(stream, (nextLevel, verdict) => {
        if (!live()) return;
        measured = true;
        if (verdict === "ok") { finish("heard"); return; }
        const now = performance.now();
        if (now - lastShown > 60) { lastShown = now; setLevel(nextLevel); }
      }).then((started) => {
        if (!live()) { started.stop(); return; }
        window.clearTimeout(giveUp);
        meter = started;
        setStatus("listening");
        // A meter that never receives sound cannot judge: the player is not blocked for it.
        silentTimer = window.setTimeout(() => {
          if (!live()) return;
          if (measured) setStatus("silent"); else finish("granted");
        }, SILENT_AFTER_MS);
      }).catch(() => finish("granted"));
    }, (cause) => {
      if (!live()) return;
      setError(describeMicStartError(cause));
      setStatus("problem");
    });
  }, [close]);

  // An unanswered question is left alone: only a running test is closed.
  const closeTest = useCallback(() => { if (cleanupRef.current) close(); }, [close]);

  return { status, level, error, deviceId, start, close: closeTest, release };
}

/** What to do about a microphone that did not open. */
export function micHelpKey(error: MicStartErrorInfo, webkit = isWebKitBrowser()): UiTextKey {
  if (error.kind !== "permission") return error.descriptionKey;
  if (/system/i.test(error.message)) return "micSetup.helpSystem";
  return webkit ? "micSetup.helpSafari" : "micSetup.helpAddress";
}

function MicProblem({ error }: { error: MicStartErrorInfo }) {
  const uiText = useUiText();
  return (
    <div role="alert" className="space-y-1">
      <p className="font-medium text-foreground">{uiText(error.titleKey)}</p>
      <p className="text-muted-foreground">{uiText(micHelpKey(error))}</p>
    </div>
  );
}

/** Shown only when there is a choice to make. */
export function MicPicker({ current, onPick }: { current: string | null; onPick: () => void }) {
  const uiText = useUiText();
  const [mics, setMics] = useState<MicDevice[]>([]);
  const [selected, setSelected] = useState(() => current ?? preferredMicId() ?? "");
  useEffect(() => {
    let active = true;
    void listMics().then((found) => { if (active) setMics(found); });
    return () => { active = false; };
  }, []);
  if (mics.length < 2) return null;
  return (
    <label className="block space-y-1 text-left">
      <span className="text-xs text-muted-foreground">{uiText("micSetup.device")}</span>
      <select
        className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground"
        value={mics.some((mic) => mic.id === selected) ? selected : ""}
        onChange={(event) => { setSelected(event.target.value); setPreferredMicId(event.target.value); onPick(); }}
      >
        {mics.some((mic) => mic.id === selected) ? null : <option value="" disabled>—</option>}
        {mics.map((mic) => <option key={mic.id} value={mic.id}>{mic.label}</option>)}
      </select>
    </label>
  );
}

/** Welcome screen: one block above the main button. */
export function MicSetupPanel({ mic }: { mic: MicSetup }) {
  const uiText = useUiText();
  const { status } = mic;
  if (status === "checking" || status === "granted" || status === "untested") return null;
  const testing = status === "listening" || status === "silent";
  return (
    <div className="mx-auto w-full max-w-md space-y-3 text-sm" data-testid="mic-setup" data-status={status}>
      {status === "problem" && mic.error ? <MicProblem error={mic.error} /> : null}
      <div role="status" className="space-y-3">
        {status === "ask" ? <p className="text-muted-foreground">{uiText("micSetup.why")}</p> : null}
        {status === "waiting" ? <p className="text-foreground">{uiText("micSetup.waiting")}</p> : null}
        {status === "listening" ? <p className="text-foreground">{uiText("micSetup.listening")}</p> : null}
        {status === "silent" ? <p className="text-foreground">{uiText("micSetup.silent")}</p> : null}
        {status === "heard" ? <p className="text-foreground">{uiText("micSetup.heard")}</p> : null}
      </div>
      {testing ? (
        <div className="flex items-center gap-3">
          <Mic className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div role="meter" aria-label={uiText("micSetup.level")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mic.level * 100)}
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full origin-left rounded-full bg-primary transition-transform duration-75 motion-reduce:transition-none"
              style={{ transform: `scaleX(${mic.level})` }} />
          </div>
        </div>
      ) : null}
      {status === "silent" ? (
        <>
          <MicPicker current={mic.deviceId} onPick={mic.start} />
          <Button type="button" variant="outline" onClick={mic.start} className="min-h-11">{uiText("micSetup.retry")}</Button>
        </>
      ) : null}
      {testing ? <p className="text-xs text-muted-foreground">{uiText("micSetup.onDevice")}</p> : null}
    </div>
  );
}

/** Before the ringing: nothing is reserved and no time is counted while this is on screen. */
export function MicGate({ error, onRetry, onBack }: { error: MicStartErrorInfo | null; onRetry: () => void; onBack: () => void }) {
  const uiText = useUiText();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), GATE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!shown && !error) return null;
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onBack(); }}>
    <Dialog.Content aria-describedby={undefined}
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 px-6 text-center">
      <div className="w-full max-w-md space-y-6 text-sm">
        <Mic className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
        <Dialog.Title className="font-serif text-2xl font-light text-foreground">{uiText("micSetup.gateTitle")}</Dialog.Title>
        {error ? <MicProblem error={error} /> : <p role="status" className="text-muted-foreground">{uiText("micSetup.waiting")}</p>}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          {error ? <Button type="button" size="lg" onClick={onRetry} className="min-h-12">{uiText("micSetup.retry")}</Button> : null}
          <Button type="button" size="lg" variant="outline" onClick={onBack} className="min-h-12">{uiText("micSetup.back")}</Button>
        </div>
      </div>
    </Dialog.Content>
    </Dialog.Root>
  );
}

/** During the call: the open microphone gives no signal at all. */
export function MicSilentNotice({ current, onPick, onClose }: { current: string | null; onPick: () => void; onClose: () => void }) {
  const uiText = useUiText();
  return (
    <div role="alert" data-testid="mic-silent" className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md space-y-3 rounded-lg border border-border bg-card p-4 text-sm text-foreground shadow-lg">
      <p>{uiText("micSetup.callSilent")}</p>
      <MicPicker current={current} onPick={onPick} />
      <Button type="button" variant="outline" onClick={onClose} className="min-h-11 w-full">{uiText("micSetup.close")}</Button>
    </div>
  );
}
