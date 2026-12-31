/**
 * « Moments racontés sans image » (told moment, lot 4): the souvenirs a character told while no video could be shown, read
 * from the turn journal (`experience_events`). Admin only, read only. Only the title of a souvenir leaves this module.
 * A general image shown over such a moment (present state or fallback, `generalOverMoment`) does not give it an image of
 * its own: the turn stays in the list.
 */
import { supabase } from "@/integrations/supabase/client";
import { loadMemoryTexts, type MemoryTexts } from "@/services/memoryTexts";
import type { MissedCatalogVideo } from "@/services/cinematicMissedExplanation";
import { toCsv } from "@/services/cinematicFeedbackBoard";

/** The overlay line (told moment without image) and the extract line: the first is absent when a rhythm rule held every cinematic. */
export const TOLD_WITHOUT_IMAGE_REASONS = ["overlay_told_moment_no_image", "extract_selection_no_extract_for_memory"] as const;

export interface ToldJournalLine {
  sessionId: string;
  turnIndex: number | null;
  eventType: string;
  blockedReason: string | null;
  videoId: string | null;
  toldRefs: string[];
  /** A general video chosen over a moment that had no image of its own. */
  generalOverMoment?: boolean;
}

export interface MissingToldMoment {
  ref: string;
  character: string;
  /** « J-1.02 » */
  moment: string;
  title: string | null;
  turns: number;
  calls: number;
  /** Turns where no video carries this souvenir: to create. */
  withoutVideo: number;
  /** Turns where every video of this souvenir had already been shown in the call. */
  alreadyShown: number;
  /** Turns where a video existed, not shown yet, but was held (rhythm, film path, switched off). */
  held: number;
  videos: string[];
}

/** Pure: one row per souvenir, the most frequent first. A turn counts once per souvenir, and never when a video was chosen for it. */
export function missingToldMoments(input: {
  lines: readonly ToldJournalLine[];
  catalog: readonly MissedCatalogVideo[];
  titles: ReadonlyMap<string, string>;
}): MissingToldMoment[] {
  const chosen = new Set<string>();
  const coveredTurns = new Set(input.lines.filter((line) => line.generalOverMoment).map((line) => `${line.sessionId}:${line.turnIndex}`));
  const shown = new Map<string, Map<string, number>>();
  for (const line of input.lines) {
    if (line.turnIndex == null || (line.eventType !== "cinematic_played" && line.eventType !== "cinematic_recommended")) continue;
    if (!coveredTurns.has(`${line.sessionId}:${line.turnIndex}`)) chosen.add(`${line.sessionId}:${line.turnIndex}`);
    if (line.eventType !== "cinematic_played" || !line.videoId) continue;
    const ofSession = shown.get(line.sessionId) ?? new Map<string, number>();
    ofSession.set(line.videoId, Math.min(line.turnIndex, ofSession.get(line.videoId) ?? Infinity));
    shown.set(line.sessionId, ofSession);
  }
  const turnsOf = new Map<string, Map<string, { sessionId: string; turnIndex: number }>>();
  for (const line of input.lines) {
    if (line.turnIndex == null || !(line.generalOverMoment || (TOLD_WITHOUT_IMAGE_REASONS as readonly string[]).includes(line.blockedReason ?? ""))) continue;
    const turn = `${line.sessionId}:${line.turnIndex}`;
    if (chosen.has(turn)) continue;
    for (const ref of line.toldRefs) {
      const turns = turnsOf.get(ref) ?? new Map();
      turns.set(turn, { sessionId: line.sessionId, turnIndex: line.turnIndex });
      turnsOf.set(ref, turns);
    }
  }
  return [...turnsOf].map(([ref, turns]) => {
    const carrying = input.catalog.filter((video) => (video.memory_refs ?? []).includes(ref));
    const list = [...turns.values()];
    const alreadyShown = carrying.length
      ? list.filter((turn) => carrying.every((video) => (shown.get(turn.sessionId)?.get(video.id) ?? Infinity) < turn.turnIndex)).length : 0;
    const [who, moment] = ref.split(":", 2);
    return {
      ref, character: who.charAt(0).toUpperCase() + who.slice(1), moment: moment ?? ref, title: input.titles.get(ref) ?? null,
      turns: list.length, calls: new Set(list.map((turn) => turn.sessionId)).size,
      withoutVideo: carrying.length ? 0 : list.length, alreadyShown, held: carrying.length ? list.length - alreadyShown : 0,
      videos: carrying.map((video) => `${video.title}${video.nature === "extract" ? " (extrait)" : ""}`),
    };
  }).sort((a, b) => b.turns - a.turns || b.calls - a.calls || a.ref.localeCompare(b.ref, undefined, { numeric: true }));
}

/** « SOUVENIR MAX J-1.02 — Anne comprend » → « Anne comprend »: the reference has its own column. */
export function shortMemoryTitle(title: string): string {
  return title.replace(/^SOUVENIR\b.*?\s[—–-]\s+/i, "").trim() || title;
}

export function memoryTitles(texts: MemoryTexts): Map<string, string> {
  if (texts.status !== "ready") return new Map();
  return new Map([...texts.byRef].flatMap(([ref, fragments]) => fragments[0]?.title ? [[ref, shortMemoryTitle(fragments[0].title)] as [string, string]] : []));
}

/** « aucune vidéo : à créer », « déjà montrée (2 tours) : … » */
export function missingVideoLabel(row: MissingToldMoment): string {
  if (!row.videos.length) return "aucune vidéo : à créer";
  const parts = [row.alreadyShown ? `déjà montrée dans l'appel (${row.alreadyShown})` : "", row.held ? `existe, retenue par les réglages (${row.held})` : ""].filter(Boolean);
  return `${parts.join(", ")} : ${row.videos.join(", ")}`;
}

const HEADER = ["Personnage", "Souvenir", "Titre", "Tours sans image", "Appels", "Vidéo"] as const;
const cells = (row: MissingToldMoment) => [row.character, row.moment, row.title ?? "titre illisible", row.turns, row.calls, missingVideoLabel(row)];

export function missingToldCsv(rows: readonly MissingToldMoment[]): string {
  return toCsv(HEADER, rows.map(cells));
}

export function missingToldMarkdown(rows: readonly MissingToldMoment[], periodLabel: string): string {
  const line = (values: readonly (string | number)[]) => `| ${values.map((value) => String(value).replace(/\|/g, "\\|")).join(" | ")} |`;
  return [`**Moments racontés sans image — ${periodLabel}**`, "", line(HEADER), line(HEADER.map(() => "---")), ...rows.map((row) => line(cells(row)))].join("\n");
}

// ── Read ───────────────────────────────────────────────────────────────────

interface JournalRow { session_id: string; turn_index: number | null; event_type: string; blocked: string | null; video: string | null; told_refs: unknown; general_over?: string | null }
type Page = Promise<{ data: JournalRow[] | null; error: { message: string } | null }>;

export interface MissingToldReader {
  /** Journal lines naming a moment told without image, since a date, one page at a time. */
  told(sinceIso: string, from: number, to: number): Page;
  /** General videos chosen over a moment told without image of its own, since a date. */
  covered(sinceIso: string, from: number, to: number): Page;
  /** Videos chosen or shown in these sessions. */
  shown(sessionIds: string[], from: number, to: number): Page;
  titles(): Promise<Map<string, string>>;
}

const PAGE_ROWS = 1_000;
const MAX_PAGES = 20;
const COLUMNS = "session_id, turn_index, event_type, blocked:payload->>blockedReason, video:payload->>videoId, told_refs:payload->toldMoment->refs, general_over:payload->>generalOverMoment";

export function supabaseMissingToldReader(): MissingToldReader {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON paths are not in the generated types
  const events = () => (supabase.from("experience_events" as never) as any).select(COLUMNS);
  return {
    told: (sinceIso, from, to) => events().gte("created_at", sinceIso).eq("event_type", "cinematic_blocked")
      .in("payload->>blockedReason", [...TOLD_WITHOUT_IMAGE_REASONS]).eq("payload->toldMoment->>status", "told")
      .order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
    covered: (sinceIso, from, to) => events().gte("created_at", sinceIso).eq("event_type", "cinematic_recommended")
      .not("payload->>generalOverMoment", "is", null).eq("payload->toldMoment->>status", "told")
      .order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
    shown: (ids, from, to) => events().in("session_id", ids).in("event_type", ["cinematic_recommended", "cinematic_played"])
      .order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to),
    titles: async () => memoryTitles(await loadMemoryTexts()),
  };
}

async function readAll(page: (from: number, to: number) => Page): Promise<ToldJournalLine[]> {
  const lines: ToldJournalLine[] = [];
  for (let index = 0; index < MAX_PAGES; index += 1) {
    const { data, error } = await page(index * PAGE_ROWS, (index + 1) * PAGE_ROWS - 1);
    if (error) throw new Error(error.message);
    for (const row of data ?? []) lines.push({ sessionId: row.session_id, turnIndex: row.turn_index, eventType: row.event_type, blockedReason: row.blocked,
      videoId: row.video, toldRefs: Array.isArray(row.told_refs) ? row.told_refs.filter((ref): ref is string => typeof ref === "string") : [],
      ...(row.general_over ? { generalOverMoment: true } : {}) });
    if ((data ?? []).length < PAGE_ROWS) return lines;
  }
  throw new Error("trop de lignes sur cette période : réduire le nombre de jours");
}

export interface MissingToldReading { lines: ToldJournalLine[]; titles: Map<string, string> }

/** Throws when the journal cannot be read; a missing title only leaves the row without its title. */
export async function loadMissingTold(options: { sinceDays: number; now?: Date; reader?: MissingToldReader }): Promise<MissingToldReading> {
  const reader = options.reader ?? supabaseMissingToldReader();
  const since = new Date((options.now ?? new Date()).getTime() - options.sinceDays * 86_400_000).toISOString();
  const told = (await Promise.all([readAll((from, to) => reader.told(since, from, to)), readAll((from, to) => reader.covered(since, from, to))])).flat();
  if (!told.length) return { lines: [], titles: new Map() };
  const ids = [...new Set(told.map((line) => line.sessionId))];
  const batches = Array.from({ length: Math.ceil(ids.length / 50) }, (_, index) => ids.slice(index * 50, index * 50 + 50));
  const [shown, titles] = await Promise.all([
    Promise.all(batches.map((batch) => readAll((from, to) => reader.shown(batch, from, to)))),
    reader.titles().catch(() => new Map<string, string>()),
  ]);
  return { lines: [...told, ...shown.flat()], titles };
}
