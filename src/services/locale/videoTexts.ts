/**
 * Texts of the videos in a non-French session (multilingual plan, section 3.6, lot M6).
 *
 * The overlay selector and the film-extract selector read a video by its title, Contexte, description
 * (human, else AI) and, for a spoken extract, its transcription; the concrete-link check then looks for a
 * word shared by what was heard and those texts. In English the player and the character speak English and
 * the video texts are French: the check concluded almost only through a souvenir (lot M5).
 *
 * Rows of `translations_global`, scope `video`, `entity_id` the video's Notion id (its row id without one),
 * `field` the text name and the hash of its French (`description.<hash>`): one translation for every
 * environment, and a text rewritten in Notion simply has no translation until it gets one, so a stale
 * translation never describes another scene. French stays as written and needs no read. A missing
 * translation keeps the French text, reported once (alert in a sandbox, error in production).
 *
 * Only the selection reads these translations. What is played, shown in the admin, told to the character
 * after a video (`buildExtractPostVideoContext`) or given to the Game Master stays French: the caller maps
 * the chosen id back to its own row.
 */
import { supabase } from "@/integrations/supabase/client";
import { getRuntimeContext } from "@/services/environmentContext";
import type { VideoTriggerRow } from "@/services/videoTriggerService";
import { DEFAULT_LOCALE, type Locale } from "./locales";
import { sourceHash } from "./catalog";
import { getSessionLocale } from "./runtime";
import { isTranslatableLocale, type TranslatableLocale, type TranslationOrigin, type TranslationRow } from "./translations";

export const VIDEO_TEXT_SCOPE = "video";
/** The texts a selector reads, in the order the admin shows them. */
export const VIDEO_TEXT_FIELDS = ["title", "context", "description", "ai_description", "transcription"] as const;
export type VideoTextField = (typeof VIDEO_TEXT_FIELDS)[number];

export const VIDEO_TEXT_FIELD_LABELS: Record<VideoTextField, string> = {
  title: "Titre",
  context: "Contexte",
  description: "Description",
  ai_description: "Description IA",
  transcription: "Transcription",
};

type VideoTexts = Pick<VideoTriggerRow, "id" | "title" | "context" | "description" | "ai_description" | "transcription" | "dialogue"> & { notion_id?: string | null };

const LOAD_TIMEOUT_MS = 3000;

export function videoTextEntity(video: Pick<VideoTriggerRow, "id"> & { notion_id?: string | null }): string {
  return video.notion_id?.trim() || video.id;
}

export function videoTextField(field: VideoTextField, french: string): string {
  return `${field}.${sourceHash(french.trim())}`;
}

/** The French texts of one video a translation can attach to; a silent video's transcription is not read. */
export function videoTextSources(video: VideoTexts): Array<{ field: VideoTextField; french: string }> {
  return VIDEO_TEXT_FIELDS.flatMap((field) => {
    if (field === "transcription" && video.dialogue !== "spoken") return [];
    const french = String(video[field] ?? "").trim();
    return french ? [{ field, french }] : [];
  });
}

const loaded = new Map<Locale, Map<string, string>>();
const pending = new Map<Locale, Promise<void>>();
const reported = new Set<string>();

async function read(locale: TranslatableLocale): Promise<void> {
  const { data, error } = await supabase
    .from("translations_global" as never)
    .select("entity_id,field,value")
    .eq("scope", VIDEO_TEXT_SCOPE)
    .eq("locale", locale);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Pick<TranslationRow, "entity_id" | "field" | "value">[];
  loaded.set(locale, new Map(rows.map((row) => [`${row.entity_id}:${row.field}`, row.value])));
}

/** Called when a non-French session starts. A slow or failed read never blocks: the French texts are read. */
export function loadVideoTexts(locale: Locale = getSessionLocale()): Promise<void> {
  if (!isTranslatableLocale(locale) || loaded.has(locale)) return Promise.resolve();
  let request = pending.get(locale);
  if (!request) {
    request = read(locale)
      .catch((error) => { console.warn("[traductions] Textes des vidéos illisibles :", error); })
      .finally(() => pending.delete(locale));
    pending.set(locale, request);
  }
  return Promise.race([request, new Promise<void>((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS))]);
}

function translated(video: VideoTexts, field: VideoTextField, french: string, locale: TranslatableLocale): string | null {
  const key = videoTextField(field, french);
  const value = loaded.get(locale)?.get(`${videoTextEntity(video)}:${key}`)?.trim();
  if (value) return value;
  // Reported once per text, and only once the language was read (a read still running is not a missing text).
  const report = `${locale}:${videoTextEntity(video)}:${key}`;
  if (loaded.has(locale) && !reported.has(report)) {
    reported.add(report);
    const environmentId = getRuntimeContext().environmentId;
    const message = `[traductions] ${VIDEO_TEXT_FIELD_LABELS[field]} de la vidéo « ${video.title} » sans traduction en ${locale} (${environmentId}) : texte français lu par le sélecteur.`;
    if (environmentId === "prod") console.error(message);
    else console.warn(message);
  }
  return null;
}

/**
 * The videos as the selectors read them in the session language: each text replaced by its translation,
 * French kept where none exists. French returns the same array. Ids, media, settings and every other field
 * are unchanged, so a chosen id maps back to the caller's own row.
 */
export function localizeVideoTexts<T extends VideoTexts>(videos: readonly T[], locale: Locale = getSessionLocale()): T[] {
  if (locale === DEFAULT_LOCALE || !isTranslatableLocale(locale)) return videos as T[];
  return videos.map((video) => {
    const patch: Partial<Record<VideoTextField, string>> = {};
    for (const { field, french } of videoTextSources(video)) {
      const value = translated(video, field, french, locale);
      if (value) patch[field] = value;
    }
    return Object.keys(patch).length ? { ...video, ...patch } : video;
  });
}

/** Row written when a translated video text is saved: always back to draft. */
export function videoTextRow(input: {
  video: Pick<VideoTriggerRow, "id"> & { notion_id?: string | null };
  field: VideoTextField;
  french: string;
  locale: TranslatableLocale;
  value: string;
  origin: TranslationOrigin;
}): TranslationRow {
  const french = input.french.trim();
  return {
    locale: input.locale,
    scope: VIDEO_TEXT_SCOPE,
    entity_id: videoTextEntity(input.video),
    field: videoTextField(input.field, french),
    value: input.value.trim(),
    source_text: french,
    source_hash: sourceHash(french),
    status: "draft",
    stale: false,
    origin: input.origin,
    reviewed_by: null,
    reviewed_at: null,
    validated_by: null,
    validated_at: null,
  };
}

/** Test helper. */
export function resetVideoTextsForTests(): void {
  loaded.clear();
  pending.clear();
  reported.clear();
}
