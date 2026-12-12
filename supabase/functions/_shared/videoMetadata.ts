// Mapping of the "🎬 Vidéos AVA" selection fields (Nature, Personnages) to
// video_triggers columns. Pure functions shared by sync-notion and unit tests.

export type VideoNature = "extract" | "transformed";

/** Current online videos are all transformed: empty or unknown → transformed. */
export const DEFAULT_VIDEO_NATURE: VideoNature = "transformed";

/** "Tous" or an empty Personnages field means the video is available to everyone. */
export const ALL_CHARACTERS = "all";

function normalizeLabel(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function mapVideoNature(value: string | null | undefined): VideoNature {
  const label = normalizeLabel(value ?? "");
  if (label === "extract" || label.startsWith("extrait")) return "extract";
  return DEFAULT_VIDEO_NATURE;
}

export function mapVideoCharacters(values: readonly string[] | null | undefined): string[] {
  const ids: string[] = [];
  for (const value of values ?? []) {
    const id = normalizeLabel(value).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    if (!id) continue;
    if (id === "tous" || id === ALL_CHARACTERS) return [ALL_CHARACTERS];
    if (!ids.includes(id)) ids.push(id);
  }
  return ids.length ? ids : [ALL_CHARACTERS];
}

export const VIDEO_METADATA_COLUMNS = ["nature", "characters", "ai_description"] as const;

/**
 * True when a write failed only because the additive migration adding the
 * metadata columns is not applied yet; the caller then retries without them.
 */
export function isMissingVideoMetadataColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error || (error.code !== "PGRST204" && error.code !== "42703")) return false;
  const message = error.message ?? "";
  return VIDEO_METADATA_COLUMNS.some((column) => message.includes(column));
}

// ---- Film extracts: transcription and dialogue (extracts lot 1) ----

export type VideoDialogue = "spoken" | "silent";

/** Notion select « Dialogue » → column. Empty or unknown → null (not filled in). */
export function mapVideoDialogue(value: string | null | undefined): VideoDialogue | null {
  const label = normalizeLabel(value ?? "");
  if (label === "parle" || label === "spoken") return "spoken";
  if (label === "silencieux" || label === "silent") return "silent";
  return null;
}

/** Notion property holding the real Gumlet length of a video, in seconds. */
export const VIDEO_DURATION_PROPERTY = "Durée (s)";

/**
 * Notion « Durée (s) » → `video_triggers.duration_seconds` (integer column, default 10 never
 * synchronised before cinematics lot 1). Positive number → rounded seconds, at least 1; absent,
 * empty, zero or invalid → null, so the stored value is kept (see syncPreservation).
 */
export function mapVideoDurationSeconds(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return Math.max(1, Math.round(value));
}

/** Notion « Transcription »: trimmed; absent or cleared → null so a deletion reaches the database. */
export function mapVideoTranscription(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text ? text : null;
}

export const EXTRACT_METADATA_COLUMNS = ["transcription", "dialogue", "transcription_verified"] as const;

/** True when a write failed only because the transcription migration is not applied yet. */
export function isMissingExtractColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error || (error.code !== "PGRST204" && error.code !== "42703")) return false;
  const message = error.message ?? "";
  return EXTRACT_METADATA_COLUMNS.some((column) => message.includes(column));
}

export type ExtractTranscriptStatus =
  /** No dialogue: can be layered over the character's voice. */
  | "silent"
  /** Spoken, transcription present and checked by a human: usable. */
  | "spoken_verified"
  /** Spoken, transcription present but not checked: not a reliable basis. */
  | "spoken_unverified"
  /** Spoken, no transcription. */
  | "spoken_missing"
  /** Dialogue not filled in: treated as unreliable, never as silent. */
  | "unknown";

export interface ExtractTranscriptFields {
  dialogue?: VideoDialogue | string | null;
  transcription?: string | null;
  transcription_verified?: boolean | null;
}

export function extractTranscriptStatus(video: ExtractTranscriptFields): ExtractTranscriptStatus {
  const dialogue = mapVideoDialogue(video.dialogue);
  if (dialogue === "silent") return "silent";
  if (dialogue !== "spoken") return "unknown";
  if (!mapVideoTranscription(video.transcription)) return "spoken_missing";
  return video.transcription_verified === true ? "spoken_verified" : "spoken_unverified";
}

/** A spoken extract is usable for selection only with a verified transcription. */
export function isExtractTranscriptReliable(video: ExtractTranscriptFields): boolean {
  const status = extractTranscriptStatus(video);
  return status === "silent" || status === "spoken_verified";
}

// ---- Film extracts: memories shown by a video (memories lot 1) ----

export interface MemoryRefParse {
  /** Normalised « character:identifier » references, Notion order, without duplicates. */
  refs: string[];
  /** Non-blank lines that name no reference: ignored and reported. */
  unreadable: string[];
}

// « SOUVENIR » (optional), name, identifier. Anything after a « / » or a dash is
// the rest of a pasted page title. Other trailing text rejects the line, so a
// second reference written on the same line is never silently lost.
const MEMORY_REF_LINE =
  /^(?:#+\s*)?(?:souvenir\s+)?(\p{L}[\p{L}\p{M}_-]*)\s+([jms]-\d+\.\d+|permanent\.\d+|aujourd['’]hui\.\d+)(?:\s*[/—–].*|\s+-\s.*)?$/iu;

function normalizeMemoryId(value: string): string {
  const id = value.toLowerCase().replace("’", "'");
  return /^[jms]-/.test(id) ? id[0].toUpperCase() + id.slice(1) : id;
}

/**
 * Reads the Notion « Timeline » text of a video, one memory reference per line.
 * Whether the memory exists is not checked here: the character pages may be
 * synchronised after the videos.
 */
export function parseVideoMemoryRefs(value: string | null | undefined): MemoryRefParse {
  const refs: string[] = [];
  const unreadable: string[] = [];
  for (const raw of (value ?? "").split(/[\r\n\u2028\u2029]+/)) {
    const line = raw.trim();
    if (!line) continue;
    const match = MEMORY_REF_LINE.exec(line);
    const name = match ? normalizeLabel(match[1]) : "";
    // « SOUVENIR J-1.11 » names nobody: the keyword is not a character.
    if (!match || !name || name === "souvenir") {
      unreadable.push(line);
      continue;
    }
    const ref = `${name}:${normalizeMemoryId(match[2])}`;
    if (!refs.includes(ref)) refs.push(ref);
  }
  return { refs, unreadable };
}

export const MEMORY_REF_COLUMN = "memory_refs";

/** True when a write failed only because the memory reference migration is not applied yet. */
export function isMissingMemoryRefColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error || (error.code !== "PGRST204" && error.code !== "42703")) return false;
  return (error.message ?? "").includes(MEMORY_REF_COLUMN);
}

export const AFTER_REPLY_PROPERTY = "Après la réplique";
export const AFTER_REPLY_COLUMN = "after_reply";

/** True when a write failed only because the « Après la réplique » migration is not applied yet. */
export function isMissingAfterReplyColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error || (error.code !== "PGRST204" && error.code !== "42703")) return false;
  return (error.message ?? "").includes(AFTER_REPLY_COLUMN);
}

// ---- Cinematics as memory images (cinematics-souvenirs lot 2) ----
// What a cinematic shows, filled in « Vidéos AVA » by Ulrich or Romed from the
// draft of `npm run eval:cinematic-memories`. The memories themselves stay in
// « Timeline » (memory_refs). Nothing here changes which video is chosen.

export const FILM_DAY_PROPERTY = "Jour du film";
export const PLACE_PROPERTY = "Lieu";
export const AMBIANCE_PROPERTY = "Ambiance";

/**
 * Notion « Jour du film » → `video_triggers.film_day`, in the memory code form
 * (`J-3`, `M-1`, `S-3`, `aujourd'hui`). Empty or unreadable → null.
 */
export function mapFilmDay(value: string | null | undefined): string | null {
  const label = (value ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, "");
  if (!label) return null;
  if (/^aujourd'hui$/i.test(label)) return "aujourd'hui";
  const match = /^([jms])-?(\d{1,2})$/i.exec(label);
  return match ? `${match[1].toUpperCase()}-${Number(match[2])}` : null;
}

/** Notion « Lieu » (select or text) → trimmed text; empty → null. */
export function mapVideoPlace(value: string | null | undefined): string | null {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text ? text : null;
}

/** Day of a memory reference (`max:J-1.11` → `J-1`); permanent memories have none. */
export function memoryRefDay(ref: string): string | null {
  const id = ref.slice(ref.indexOf(":") + 1);
  const day = id.slice(0, id.lastIndexOf("."));
  return mapFilmDay(day);
}

/** Order of two day codes in the story: negative when `a` comes first (`J-5` before `J-1`, `aujourd'hui` last). */
export function compareFilmDays(a: string, b: string): number {
  const rank = (day: string): number => {
    if (day === "aujourd'hui") return 0;
    const [, unit, count] = /^([JMS])-(\d+)$/.exec(day) ?? [];
    const days = { J: 1, S: 7, M: 30 }[unit as "J" | "S" | "M"] ?? 0;
    return -(days * Number(count ?? 0));
  };
  return rank(a) - rank(b);
}

export interface CinematicDescription {
  memory_refs?: readonly string[] | null;
  film_day?: string | null;
  place?: string | null;
  ambiance?: boolean | null;
}

/**
 * Day shown by a cinematic: « Jour du film » when filled in, otherwise the
 * earliest day of its memories (later days are retellings of that moment).
 */
export function cinematicFilmDay(video: CinematicDescription): string | null {
  const own = mapFilmDay(video.film_day);
  if (own) return own;
  const days = (video.memory_refs ?? []).map(memoryRefDay).filter((day): day is string => Boolean(day));
  return days.sort(compareFilmDays)[0] ?? null;
}

export type CinematicKind = "souvenir" | "ambiance";

/**
 * A cinematic anchored in the story (memory or day) is a « souvenir »; it is
 * also an « ambiance » only when « Ambiance » is ticked. A cinematic with
 * neither memory nor day is an abstract ambiance: no separate type property is
 * needed (lot 2 answer to the plan's question).
 */
export function cinematicKinds(video: CinematicDescription): CinematicKind[] {
  const anchored = (video.memory_refs ?? []).length > 0 || Boolean(mapFilmDay(video.film_day));
  if (!anchored) return ["ambiance"];
  return video.ambiance === true ? ["souvenir", "ambiance"] : ["souvenir"];
}

export const CINEMATIC_DESCRIPTION_COLUMNS = ["film_day", "place", "ambiance"] as const;

/** True when a write failed only because the lot 2 migration (film_day, place, ambiance) is not applied yet. */
export function isMissingCinematicDescriptionColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error || (error.code !== "PGRST204" && error.code !== "42703")) return false;
  const message = error.message ?? "";
  return CINEMATIC_DESCRIPTION_COLUMNS.some((column) => new RegExp(`\\b${column}\\b`).test(message));
}
