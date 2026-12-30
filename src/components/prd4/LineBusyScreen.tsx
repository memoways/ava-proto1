/**
 * Every line is taken: the character is already on the phone (Soleure).
 * A countdown says about when to call again; the server is asked every few seconds, since a
 * conversation can end earlier. Nothing is reserved: the first to call gets the line.
 */
import { neutralPortrait } from "./neutralPortrait";
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { useEffect, useRef, useState } from "react";
import { Phone } from "lucide-react";
import maxImg from "@/assets/characters/max.jpg";
import emmaImg from "@/assets/characters/emma.jpg";
import { Button } from "@/components/ui/button";
import { useUiText } from "@/services/locale/uiText";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { LineStatus } from "@/services/conversationSeats";

interface Props {
  character: RuntimeCharacter;
  portraitUrl?: string | null;
  /** Estimated wait given with the refusal. */
  retryAfterSeconds: number;
  /** `null`: the server could not say; the countdown alone decides. */
  checkLine: () => Promise<LineStatus | null>;
  onCall: () => void;
  onBack: () => void;
}

const CHECK_MS = 8_000;
/** Smaller differences with the server estimate do not move the countdown. */
const RESYNC_SECONDS = 10;

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const LineBusyScreen = ({ character, portraitUrl, retryAfterSeconds, checkLine, onCall, onBack }: Props) => {
  const uiText = useUiText();
  const name = displayNameForCharacter(character);
  const portrait = portraitUrl ?? (character === "max" ? maxImg : character === "emma" ? emmaImg : neutralPortrait(character));
  const [readyAt, setReadyAt] = useState(() => Date.now() + retryAfterSeconds * 1000);
  const [now, setNow] = useState(() => Date.now());
  const [line, setLine] = useState<"busy" | "free" | "unknown">("busy");
  const checkLineRef = useRef(checkLine);
  useEffect(() => { checkLineRef.current = checkLine; }, [checkLine]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => {
      void checkLineRef.current().then((status) => {
        if (!active) return;
        setLine(status ? (status.free ? "free" : "busy") : "unknown");
        if (!status || status.free) return;
        const estimate = Date.now() + status.retryAfterSeconds * 1000;
        setReadyAt((kept) => Math.abs(estimate - kept) > RESYNC_SECONDS * 1000 ? estimate : kept);
      });
    }, CHECK_MS);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const remaining = Math.max(0, Math.ceil((readyAt - now) / 1000));
  const free = line === "free";
  const canRetry = line === "unknown" && remaining === 0;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-10 text-center max-sm:min-h-[100svh] max-sm:px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="relative mx-auto h-44 w-44">
          {free ? (
            <span
              className="absolute -inset-3 animate-ping rounded-full border-2 border-primary/40 motion-reduce:animate-none"
              style={{ animationDuration: "1.6s" }}
            />
          ) : null}
          <img
            src={portrait}
            alt={name}
            className={`relative h-full w-full rounded-full border-2 object-cover transition-all duration-700 ${
              free ? "border-primary" : "border-primary/30 opacity-70"
            }`}
          />
        </div>

        <div className="space-y-3" role="status">
          <h1 className="font-serif text-3xl font-light text-foreground">
            {free ? uiText("busy.freeTitle") : uiText("busy.title", { name })}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            {free ? uiText("busy.freeText") : uiText("busy.text")}
          </p>
        </div>

        {free ? null : (
          <div className="space-y-2">
            {remaining > 0 ? (
              <>
                <p className="text-sm text-muted-foreground">{uiText("busy.countdownLabel")}</p>
                <p role="timer" className="font-serif text-6xl font-light tabular-nums lining-nums text-foreground">{clock(remaining)}</p>
              </>
            ) : (
              <p className="font-serif text-xl font-light text-foreground">{uiText("busy.soon")}</p>
            )}
          </div>
        )}

        {free ? null : (
          <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>{uiText("busy.early")}</p>
            <p>{uiText("busy.notReserved")}</p>
          </div>
        )}

        <div className="flex flex-col items-center gap-3">
          {free || canRetry ? (
            <Button type="button" size="lg" className="h-12 w-full gap-2 sm:w-auto sm:px-10" onClick={onCall}>
              <Phone className="h-4 w-4" aria-hidden="true" />
              {free ? uiText("busy.call", { name }) : uiText("busy.retry", { name })}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" className="min-h-11" onClick={onBack}>{uiText("busy.back")}</Button>
        </div>
      </div>
    </div>
  );
};

export default LineBusyScreen;
