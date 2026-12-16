/**
 * Conversation mains libres : détection de fin de parole et interruption
 * (barge-in). Logique pure, indépendante du fournisseur de reconnaissance
 * vocale : elle ne regarde que le texte reconnu et le temps écoulé.
 */
import { getLexicon } from "@/services/lexicon";

export interface HandsFreeVoiceSettings {
  /** Micro ouvert en continu : aucun bouton à presser pour parler ou finir. */
  enabled: boolean;
  /** Silence avant que le personnage réponde, compté selon `endOfSpeechFrom`. */
  endOfSpeechMs: number;
  /**
   * D'où se compte ce silence. `words` (défaut, absent) : après le dernier mot reconnu, comme avant.
   * `voice` : après la fin réelle de la voix entendue par le détecteur local ; repli sur `words` si le
   * détecteur n'a pas entendu la voix qui a produit les derniers mots.
   */
  endOfSpeechFrom?: "words" | "voice";
  /** Attente supplémentaire quand la phrase semble inachevée (« euh », « et… », virgule). */
  hesitationExtraMs: number;
  /** Le joueur peut couper la parole au personnage en parlant. */
  bargeInEnabled: boolean;
  /** Nombre de mots reconnus nécessaires pour interrompre (évite toux, bruits, écho). */
  bargeInMinWords: number;
  interruptionStrategy?: "text" | "acoustic_confirmed";
  /**
   * Interruption douce (voix seule) : au lieu d'un arrêt net, la phrase entendue va jusqu'à sa fin,
   * au plus ce nombre de millisecondes, puis la voix s'éteint en fondu. 0 = arrêt net (défaut).
   */
  softInterruptMs?: number;
}

export const SOFT_INTERRUPT_MAX_MS = 5_000;
/** An audible voice holds the decision at most this long after the words silence elapsed (noise guard). */
export const END_OF_SPEECH_VOICE_HOLD_MAX_MS = 4_000;
/** Recheck interval while the voice is still heard. */
export const END_OF_SPEECH_VOICE_POLL_MS = 100;
/** Voice that stopped this long before the latest words is still the voice behind them (recognition lag). */
export const VOICE_BEHIND_WORDS_MAX_MS = 1_500;

export const END_OF_SPEECH_MIN_MS = 300;
export const END_OF_SPEECH_MAX_MS = 3_000;
export const HESITATION_EXTRA_MAX_MS = 3_000;
export const BARGE_IN_MIN_WORDS_MIN = 1;
export const BARGE_IN_MIN_WORDS_MAX = 6;

export const HANDS_FREE_DEFAULTS: HandsFreeVoiceSettings = {
  enabled: false,
  endOfSpeechMs: 900,
  endOfSpeechFrom: "words",
  hesitationExtraMs: 700,
  bargeInEnabled: true,
  bargeInMinWords: 2,
  interruptionStrategy: "text",
  softInterruptMs: 0,
};

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function normalizeHandsFreeSettings(raw: Partial<HandsFreeVoiceSettings> | null | undefined): HandsFreeVoiceSettings {
  const value = raw ?? {};
  return {
    enabled: value.enabled === true,
    endOfSpeechMs: clamp(value.endOfSpeechMs, END_OF_SPEECH_MIN_MS, END_OF_SPEECH_MAX_MS, HANDS_FREE_DEFAULTS.endOfSpeechMs),
    endOfSpeechFrom: value.endOfSpeechFrom === "voice" ? "voice" : "words",
    hesitationExtraMs: clamp(value.hesitationExtraMs, 0, HESITATION_EXTRA_MAX_MS, HANDS_FREE_DEFAULTS.hesitationExtraMs),
    bargeInEnabled: value.bargeInEnabled !== false,
    bargeInMinWords: clamp(value.bargeInMinWords, BARGE_IN_MIN_WORDS_MIN, BARGE_IN_MIN_WORDS_MAX, HANDS_FREE_DEFAULTS.bargeInMinWords),
    interruptionStrategy: value.interruptionStrategy === "acoustic_confirmed" ? "acoustic_confirmed" : "text",
    softInterruptMs: clamp(value.softInterruptMs, 0, SOFT_INTERRUPT_MAX_MS, 0),
  };
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** La phrase semble inachevée : mot de liaison, hésitation, virgule ou points de suspension. */
export function isHesitantEnding(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/(,|…|\.\.\.|-)$/.test(trimmed)) return true;
  if (/[.!?]$/.test(trimmed)) return false;
  const list = words(trimmed);
  const last = list[list.length - 1];
  if (!last) return false;
  const { hesitantLastWords } = getLexicon().speech;
  const lastAccentless = last.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return hesitantLastWords.has(last) || hesitantLastWords.has(lastAccentless) || last === "a";
}

/** Délai de silence à attendre avant de considérer que le joueur a fini de parler. */
export function endOfSpeechDelayMs(text: string, settings: HandsFreeVoiceSettings): number {
  return settings.endOfSpeechMs + (isHesitantEnding(text) ? settings.hesitationExtraMs : 0);
}

export interface EndOfTurnInput {
  now: number;
  /** Words recognized so far (hesitant endings wait longer). */
  text: string;
  settings: HandsFreeVoiceSettings;
  /** The local voice detector is running for this capture. */
  detector: boolean;
  /** The detector hears the player's voice right now. */
  voiceActive: boolean;
  /** When the player's voice last stopped; -Infinity when not heard since the last decision. */
  voiceEndAt: number;
  /** When the recognized words last changed. */
  wordsAt: number;
}

export type EndOfTurnStep =
  | { decide: true; from: "voice" | "words"; forced: boolean; neededMs: number }
  | { decide: false; waitMs: number };

/**
 * Seule règle de fin de tour en mains libres : décider maintenant, ou dans combien de temps revoir la question.
 *
 * `words` (défaut) : le silence se compte depuis le dernier mot reconnu ; une voix encore entendue retient la
 * décision, au plus `END_OF_SPEECH_VOICE_HOLD_MAX_MS`, et la décision part dès que la voix s'arrête.
 * `voice` : le silence se compte depuis la fin réelle de la voix. Une pause plus courte que ce silence ne
 * lance jamais le tour ; la même garde contre le bruit s'applique.
 */
export function endOfTurnStep(input: EndOfTurnInput): EndOfTurnStep {
  const { now, settings } = input;
  const neededMs = endOfSpeechDelayMs(input.text, settings);
  const sinceWords = now - input.wordsAt;
  const fromVoice = settings.endOfSpeechFrom === "voice" && input.detector
    && Number.isFinite(input.voiceEndAt) && input.voiceEndAt >= input.wordsAt - VOICE_BEHIND_WORDS_MAX_MS;
  const from = fromVoice ? "voice" : "words";
  if (input.voiceActive) {
    if (sinceWords >= neededMs + END_OF_SPEECH_VOICE_HOLD_MAX_MS) return { decide: true, from, forced: true, neededMs };
    if (!fromVoice && sinceWords < neededMs) return { decide: false, waitMs: Math.ceil(neededMs - sinceWords) };
    return { decide: false, waitMs: END_OF_SPEECH_VOICE_POLL_MS };
  }
  const silence = fromVoice ? now - input.voiceEndAt : sinceWords;
  if (silence >= neededMs) return { decide: true, from, forced: false, neededMs };
  return { decide: false, waitMs: Math.max(1, Math.ceil(neededMs - silence)) };
}

/**
 * Le joueur coupe-t-il la parole au personnage ?
 * Ignore les bruits courts et l'écho : si presque tous les mots entendus
 * appartiennent à la réplique en cours du personnage, c'est le haut-parleur.
 */
export function shouldBargeIn(heardText: string, characterText: string, settings: HandsFreeVoiceSettings): boolean {
  if (!settings.enabled || !settings.bargeInEnabled) return false;
  const heard = words(heardText);
  if (heard.length < settings.bargeInMinWords) return false;
  const spoken = new Set(words(characterText));
  if (spoken.size === 0) return true;
  const echoed = heard.filter((word) => spoken.has(word)).length;
  return echoed / heard.length < 0.8;
}

/**
 * The player finishes the sentence whose turn was closed during a pause, while nothing of the reply was heard
 * yet. One real word is enough, unlike an interruption: the reply in preparation answers half a sentence.
 * The local detector must have heard the voice since the decision, so a noise taken for a word restarts nothing.
 */
export function continuesUnheardTurn(input: {
  heardText: string; settings: HandsFreeVoiceSettings; replyHeard: boolean; voiceSinceDecision: boolean;
}): boolean {
  const { settings } = input;
  if (!settings.enabled || !settings.bargeInEnabled || input.replyHeard || !input.voiceSinceDecision) return false;
  const { hesitantLastWords } = getLexicon().speech;
  // Letters of every script: listening is open to all languages.
  const heard = input.heardText.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return heard.some((word) => !hesitantLastWords.has(word));
}

/** Words refused as an interruption belong to the next sentence only if it follows them this closely. */
export const REJECTED_WORDS_KEEP_MS = 2_500;

/** What to remove from the front of a new sentence: words refused long before it, never a sentence in progress. */
export function staleRejectedWords(rejected: { text: string; at: number } | null, now: number): string {
  return rejected && now - rejected.at > REJECTED_WORDS_KEEP_MS ? rejected.text : "";
}

export function recognizedWordsChanged(previous: string, next: string): boolean {
  return words(previous).join(" ") !== words(next).join(" ");
}

/** Remove only a known rejected prefix, tolerating provider punctuation revisions. */
export function withoutRejectedPrefix(text: string, prefix: string): string {
  const rejected = words(prefix);
  if (!rejected.length) return text;
  const tokens = Array.from(text.matchAll(/[\p{L}\p{N}]+/gu));
  if (tokens.length < rejected.length || rejected.some((word, i) => words(tokens[i][0])[0] !== word)) return text;
  const last = tokens[rejected.length - 1];
  return text.slice((last.index ?? 0) + last[0].length).replace(/^[\s.,!?;:…]+/, "");
}

export interface ReversibleVoiceOutput {
  attenuate(): boolean;
  pause(): boolean;
  resume(): boolean;
  playedText(): string;
}
export type InterruptionEvent = "acoustic_candidate" | "attenuation" | "audio_suspended" | "interruption_confirmed" | "interruption_rejected" | "audio_resumed" | "interruption_recovery";
export interface InterruptionObservation { interruption_id: string; event: InterruptionEvent; at: number }

/** Application authority. STT and local VAD only supply evidence; neither commits a turn. */
export function createAcousticInterruptionController(hooks: {
  observe: (event: InterruptionObservation) => void;
  confirm: (text: string) => void;
  recover: () => void;
  discard?: (text: string) => void;
}) {
  let candidate: { id: string; start: number; lastVoice: number; voiced: boolean; paused: boolean;
    baseline: string; output: ReversibleVoiceOutput } | null = null;
  const event = (name: InterruptionEvent, at: number) => {
    if (candidate) hooks.observe({ interruption_id: candidate.id, event: name, at });
  };
  const reject = (at: number) => {
    if (!candidate) return;
    event("interruption_rejected", at);
    if (candidate.output.resume()) event("audio_resumed", at);
    candidate = null;
  };
  return {
    get pending() { return candidate !== null; },
    reset() { reject(performance.now()); },
    signal(voiced: boolean, at: number, output: ReversibleVoiceOutput | null, baseline: string) {
      if (!candidate && voiced && output) {
        candidate = { id: crypto.randomUUID(), start: at, lastVoice: at, voiced: true, paused: false, baseline, output };
        event("acoustic_candidate", at);
        if (!output.attenuate()) { candidate = null; return; }
        event("attenuation", at);
      }
      if (!candidate) return;
      candidate.voiced = voiced;
      if (voiced) candidate.lastVoice = at;
      if (voiced && !candidate.paused && at - candidate.start >= 120) {
        candidate.paused = candidate.output.pause();
        if (candidate.paused) event("audio_suspended", at);
      }
      if (at - candidate.start >= 8000) {
        if (voiced || at - candidate.lastVoice < 300) {
          event("interruption_recovery", at); candidate = null; hooks.recover();
        } else reject(at);
      } else if (!voiced && at - candidate.lastVoice >= 450 && at - candidate.start >= 1400) reject(at);
    },
    transcript(text: string, at: number): boolean {
      if (!candidate || at < candidate.start || at - candidate.lastVoice > 1400) return false;
      const heard = withoutRejectedPrefix(text.trim(), candidate.baseline).trim();
      if (!heard || !recognizedWordsChanged(candidate.baseline, text)) return false;
      const h = words(heard), played = words(candidate.output.playedText()).slice(-24);
      // Only a contiguous actually played phrase is echo evidence. Shared vocabulary
      // with the generated reply cannot veto a correction; short yes/no remain valid.
      const isEcho = h.length >= 3 && played.join(" ").includes(h.join(" "));
      if (isEcho) { hooks.discard?.(text); reject(at); return false; }
      event("interruption_confirmed", at);
      candidate = null;
      hooks.confirm(heard);
      return true;
    },
    sttFailed(at: number) {
      if (!candidate) return;
      if (candidate.voiced || at - candidate.lastVoice < 300) {
        event("interruption_recovery", at); candidate = null; hooks.recover();
      } else reject(at);
    },
  };
}
