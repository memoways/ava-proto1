/**
 * The hang-up marker. The sheets of Max and Emma ask for « [END_CALL] » after their closing sentence (field
 * `ce_que_tu_sais_utilisateur`), but nothing in Ava reads it: hanging up is an editorial choice (Romed) not made yet.
 * 18 Dec 2026, session 3e4b9d36: its brackets made the speech guard fail the whole turn, twice.
 * So it is a technical signal only: never spoken, shown, sent back to a model or exported as speech; it leaves
 * `pipeline.end_call_signal` on the message and never ends the call.
 */
const CORE = String.raw`\\?[\[(]\s*END(?:\\?[_\s-])*CALL\s*\\?[\])]`;
/** Emphasis the model may put around it: « **[END_CALL]** ». */
const EMPHASIS = String.raw`[*_~\x60]{0,3}`;
const MARKER = new RegExp(CORE, "i");
const MARKERS = new RegExp(String.raw`(?:${EMPHASIS}${CORE}${EMPHASIS}(\s*))+([.!?…]*)`, "gi");
/** « [ », « [EN », « [END_CAL »…: the start of the marker, left at the very end of an unfinished text. */
const UNFINISHED_MARKER = /[*_~`]{0,3}\\?\[\s*(?:E(?:N(?:D(?:[\\_\s-]*(?:C(?:A(?:L(?:L\s*\\?)?)?)?)?)?)?)?)?$/i;
/** Read on every chunk of a stream: only the tail is searched, whatever the length of the text. */
const UNFINISHED_MARKER_WINDOW = 40;
const ENDS_SENTENCE = /[.!?…]\s?[»”"“]?$/;

export function hasEndCallMarker(text: string): boolean {
  return MARKER.test(text);
}

/** Removes the marker, and its own punctuation when the sentence before it is already closed. Any other text is returned as it is. */
export function stripEndCallMarker(text: string): string {
  if (!hasEndCallMarker(text)) return text;
  let clean = "";
  let last = 0;
  for (const match of text.matchAll(MARKERS)) {
    const [whole, after, punctuation] = match;
    const raw = clean + text.slice(last, match.index);
    clean = raw.trimEnd();
    if (clean.trim() && !ENDS_SENTENCE.test(clean)) clean += punctuation;
    last = match.index! + whole.length;
    const next = text[last];
    if (next && !/\s/.test(next) && (raw !== raw.trimEnd() || after)) clean += " ";
  }
  clean += text.slice(last);
  return /^\s/.test(text) ? clean : clean.trimStart();
}

/** Same, for a text that may stop in the middle of the marker (interrupted or cut stream). */
export function stripPartialEndCallMarker(text: string): string {
  const clean = stripEndCallMarker(text);
  const from = Math.max(0, clean.length - UNFINISHED_MARKER_WINDOW);
  const tail = clean.slice(from);
  if (!tail.includes("[")) return clean;
  const cut = tail.replace(UNFINISHED_MARKER, "");
  return cut === tail ? clean : (clean.slice(0, from) + cut).trimEnd();
}

/**
 * The closing sentence the sheets ask to say « exactement », in French whatever the session language (« Écoute, j'ai
 * plus envie de discuter avec toi. »). Outside French it is said in the session language (`lexicon.speech.hangUpLine`).
 */
const FRENCH_HANG_UP_LINE = /(?:[ÉE]coute\s*[,…]*\s*)?j(?:e\s+n)?['’]ai\s+plus\s+envie\s+de\s+(?:discuter|parler)\s+avec\s+toi(?=\s*(?:[.!?…»”"]|$))/giu;

export function localizeHangUpLine(text: string, line: string | null): string {
  return line ? text.replace(FRENCH_HANG_UP_LINE, () => line) : text;
}

/** Messages as a model may read them: replies stored before 22 Dec 2026 can still carry the marker. Never written back. */
export function withoutEndCallMarkers<T extends { role?: unknown; content: string }>(messages: readonly T[]): T[] {
  return messages.flatMap((message) => {
    if (message.role === "user" || !hasEndCallMarker(message.content)) return [message];
    const content = stripEndCallMarker(message.content).trim();
    return content ? [{ ...message, content }] : [];
  });
}

/** Every string of a stored value, cleaned for display or export; the value itself is not modified. */
export function stripEndCallMarkersDeep<T>(value: T): T {
  if (typeof value === "string") return stripEndCallMarker(value) as T;
  if (Array.isArray(value)) return value.map(stripEndCallMarkersDeep) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, stripEndCallMarkersDeep(item)])) as T;
  }
  return value;
}

/** Back office line under a reply that asked to hang up. */
export const END_CALL_SIGNAL_LABEL = "Le personnage demandait à raccrocher (signal technique, l'appel n'est pas coupé).";

/** The trace written since 22 Dec 2026, or the marker still in the text of an older reply. */
export function repliedWithEndCall(message: { role?: unknown; content?: unknown; pipeline?: unknown }): boolean {
  if (message.role === "user") return false;
  return (message.pipeline as { end_call_signal?: unknown } | null | undefined)?.end_call_signal === true
    || typeof message.content === "string" && hasEndCallMarker(message.content);
}
