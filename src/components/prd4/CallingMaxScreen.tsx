/** PRD4 — Écran d'appel (sonnerie + animation visio) */
import { neutralPortrait } from "./neutralPortrait";
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { useEffect, useRef, useState } from "react";
import { Phone } from "lucide-react";
import maxImg from "@/assets/characters/max.jpg";
import emmaImg from "@/assets/characters/emma.jpg";
import { useUiText } from "@/services/locale/uiText";
import { DEFAULT_LOCALE } from "@/services/locale/locales";
import { getSessionLocale } from "@/services/locale/runtime";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { getSharedAudioContext } from "@/services/audioPlayback";

interface Props {
  onAnswered: () => void;
  onHangUp?: () => void;
  character: RuntimeCharacter;
  situation?: string | null;
  portraitUrl?: string | null;
  /** The microphone opens by itself when the character picks up: nothing to press. */
  handsFree?: boolean;
}

const RING_MS = 1500;
const RINGS = 3;
const PICKUP_DELAY_MS = 500;

/** Synthesized classic phone ringtone via Web Audio API. */
function useRingtone(active: boolean, rings: number, intervalMs: number) {
  useEffect(() => {
    if (!active) return;
    // The shared context, unlocked by an earlier click: this screen can open after the browser's microphone
    // question, too late for a new context to be allowed to play (Safari).
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const output = ctx.createGain();
    output.connect(ctx.destination);

    const playRing = (startAt: number) => {
      // Classic dual-tone phone ring (~440/480 Hz) lasting ~0.9s
      const duration = 0.9;
      [440, 480].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const t0 = ctx.currentTime + startAt;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.05);
        // small tremolo for that classic ring shape
        g.gain.setValueAtTime(0.18, t0 + duration - 0.1);
        g.gain.linearRampToValueAtTime(0, t0 + duration);
        osc.connect(g).connect(output);
        osc.start(t0);
        osc.stop(t0 + duration);
      });
    };

    for (let i = 0; i < rings; i++) {
      playRing((i * intervalMs) / 1000);
    }

    return () => {
      output.disconnect();
    };
  }, [active, rings, intervalMs]);
}

function encounterFrame(value: string | null | undefined, maxChars = 260): string {
  const clean = value?.replace(/\s+/g, " ").trim() ?? "";
  if (clean.length <= maxChars) return clean;
  const candidate = clean.slice(0, maxChars - 1).trimEnd();
  const sentenceEnd = Math.max(candidate.lastIndexOf(". "), candidate.lastIndexOf("? "), candidate.lastIndexOf("! "));
  return `${(sentenceEnd > maxChars * 0.45 ? candidate.slice(0, sentenceEnd + 1) : candidate).trim()}…`;
}

const CallingMaxScreen = ({ onAnswered, onHangUp, character, situation, portraitUrl, handsFree }: Props) => {
  const [ring, setRing] = useState(1);
  const [pickingUp, setPickingUp] = useState(false);
  const onAnsweredRef = useRef(onAnswered);
  useEffect(() => {
    onAnsweredRef.current = onAnswered;
  }, [onAnswered]);
  useRingtone(true, RINGS, RING_MS);
  // The situation text comes from the French character sheet and has no translation: outside French it is not shown
  // (9 Dec 2026, German call test: a French paragraph on a German screen).
  const frame = getSessionLocale() === DEFAULT_LOCALE ? encounterFrame(situation) : "";
  const displayName = displayNameForCharacter(character);
  const uiText = useUiText();
  const portrait = portraitUrl ?? (character === "max" ? maxImg : character === "emma" ? emmaImg : neutralPortrait(character));

  useEffect(() => {
    const intervals: number[] = [];
    for (let i = 2; i <= RINGS; i++) {
      intervals.push(window.setTimeout(() => setRing(i), (i - 1) * RING_MS));
    }
    const pickup = window.setTimeout(() => setPickingUp(true), RINGS * RING_MS);
    // Parent timer renders must not restart the ringing sequence.
    const done = window.setTimeout(() => onAnsweredRef.current(), RINGS * RING_MS + PICKUP_DELAY_MS);
    return () => {
      intervals.forEach(clearTimeout);
      clearTimeout(pickup);
      clearTimeout(done);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center max-sm:min-h-[100svh] max-sm:px-4">
      <div className="space-y-8">
        {onHangUp && <button type="button" onClick={onHangUp}
          className="rounded-full border px-5 py-3 text-sm focus-visible:outline focus-visible:outline-2 max-sm:min-h-11">{uiText("calling.hangUp")}</button>}
        <div className="relative mx-auto h-44 w-44">
          <span
            className="absolute inset-0 animate-ping rounded-full border-2 border-primary/40"
            style={{ animationDuration: "1.6s" }}
          />
          <span
            className="absolute -inset-3 animate-ping rounded-full border border-primary/25"
            style={{ animationDuration: "1.6s", animationDelay: "0.4s" }}
          />
          <span
            className="absolute -inset-6 animate-ping rounded-full border border-primary/15"
            style={{ animationDuration: "1.6s", animationDelay: "0.8s" }}
          />
          <img
            src={portrait}
            alt={displayName}
            className={`relative h-full w-full rounded-full border-2 border-primary/60 object-cover transition-transform duration-300 ${
              pickingUp ? "scale-105" : "scale-100"
            }`}
          />
        </div>

        <div className="space-y-2">
          <p className="font-serif text-2xl font-light text-foreground">
            {pickingUp ? uiText("calling.pickingUp", { name: displayName }) : uiText("calling.inProgress")}
          </p>
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Phone className="h-4 w-4" />
            {displayName}
            <span className="ml-2 tabular-nums text-xs text-muted-foreground/70">
              {ring}/{RINGS}
            </span>
          </p>
        </div>

        <p className="mx-auto max-w-md text-xs text-muted-foreground/80">
          {frame && (
            <span className="mb-3 block text-sm leading-relaxed text-foreground/75">
              {frame}
            </span>
          )}
          {handsFree ? uiText("calling.micHintHandsFree", { name: displayName }) : (
            <>
              <span className="max-sm:hidden">
                {uiText("calling.micHintDesktop")}
              </span>
              <span className="sm:hidden">
                {uiText("calling.micHintTouch")}
              </span>
            </>
          )}
        </p>
      </div>
    </div>
  );
};

export default CallingMaxScreen;
