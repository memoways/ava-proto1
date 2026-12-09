/**
 * Translations of the player interface (multilingual plan, section 3.2): the
 * `translations_global` table holds every language except French, which stays
 * in `catalog.ts`. One row per text, the same for every sandbox and for
 * production (lot M3c); only the opening of a language is per environment.
 *
 * Runtime: one read per language, cached. What a player may read is decided by
 * the database (RLS): validated rows, plus reviewed rows for invited testers.
 *
 * A missing text shows French. In a sandbox this is reported as an alert (the
 * team is checking a language in progress). In production a language reaches
 * players only once all its texts are validated (publication gate, lot M3b),
 * so a missing text there is an error, reported as such.
 */
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from "./locales";
import { UI_CATALOG, UI_TEXT_KEYS, fillPlaceholders, frenchUiText, isUiTextKey, placeholdersOf, sourceHash, type UiTextKey } from "./catalog";

export const TRANSLATION_STATUSES = ["draft", "reviewed", "validated"] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];

export const TRANSLATION_STATUS_LABELS: Record<TranslationStatus, string> = {
  draft: "Brouillon",
  reviewed: "Relu",
  validated: "Validé",
};

export const TRANSLATION_ORIGINS = ["llm", "human", "import"] as const;
export type TranslationOrigin = (typeof TRANSLATION_ORIGINS)[number];

/** Languages a translation can be written in: every known language except French. */
export const TRANSLATABLE_LOCALES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE) as Exclude<Locale, "fr">[];
export type TranslatableLocale = (typeof TRANSLATABLE_LOCALES)[number];

export function isTranslatableLocale(value: unknown): value is TranslatableLocale {
  return isLocale(value) && value !== DEFAULT_LOCALE;
}

const PRODUCTION = "prod";
const TABLE = "translations_global";

export interface TranslationRow {
  id?: string;
  locale: TranslatableLocale;
  /** Interface text (`ui`), a scripted line of a character (`character`, lot M4), a questionnaire question (lot M8), a video text (`video`, lot M6). */
  scope: "ui" | "character" | "questionnaire" | "video";
  entity_id: string;
  field: string;
  value: string;
  source_text: string;
  source_hash: string;
  status: TranslationStatus;
  stale: boolean;
  origin: TranslationOrigin;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  validated_by?: string | null;
  validated_at?: string | null;
  updated_at?: string | null;
}

const ROW_COLUMNS = "id,locale,scope,entity_id,field,value,source_text,source_hash,status,stale,origin,reviewed_by,reviewed_at,validated_by,validated_at,updated_at";

/** A translation is stale when its French source is no longer the catalogue's (or was marked so). */
export function isTranslationStale(row: Pick<TranslationRow, "field" | "source_hash" | "stale">): boolean {
  if (row.stale) return true;
  return isUiTextKey(row.field) && row.source_hash !== sourceHash(frenchUiText(row.field));
}

export interface MissingUiText {
  key: UiTextKey;
  locale: Locale;
  environmentId: string;
  severity: "alert" | "error";
}

export type UiTextLookup = (key: UiTextKey, values?: Record<string, string>) => string;

/**
 * Text lookup for one language. French reads the catalogue. Another language
 * reads its translation; a missing one (or one that lost a `{marker}`) shows
 * French and is reported once per key: an alert in a sandbox, an error in
 * production.
 */
export function createUiTextLookup(input: {
  locale: Locale;
  environmentId: string;
  translations: ReadonlyMap<string, string>;
  onMissing?: (missing: MissingUiText) => void;
}): UiTextLookup {
  const reported = new Set<string>();
  return (key, values) => {
    const french = frenchUiText(key);
    if (input.locale === DEFAULT_LOCALE) return fillPlaceholders(french, values);
    const translated = input.translations.get(key);
    if (translated && translated.trim() && samePlaceholders(french, translated)) return fillPlaceholders(translated, values);
    if (!reported.has(key)) {
      reported.add(key);
      input.onMissing?.({
        key,
        locale: input.locale,
        environmentId: input.environmentId,
        severity: input.environmentId === PRODUCTION ? "error" : "alert",
      });
    }
    return fillPlaceholders(french, values);
  };
}

export function samePlaceholders(french: string, translated: string): boolean {
  return placeholdersOf(french).join(",") === placeholdersOf(translated).join(",");
}

/** Default report of a missing text: the browser console, visible to the team. */
export function reportMissingUiText(missing: MissingUiText): void {
  const message = `[traductions] Texte manquant « ${missing.key} » en ${missing.locale} (${missing.environmentId}) : français affiché.`;
  if (missing.severity === "error") console.error(message);
  else console.warn(message);
}

const cache = new Map<TranslatableLocale, Promise<Map<string, string>>>();

/**
 * Player-side read: one call per language, then the cache. French needs no
 * call. A failed read is not cached (next screen retries) and yields no
 * translation, so French shows, reported as missing.
 */
export function loadUiTranslations(locale: Locale): Promise<Map<string, string>> {
  if (!isTranslatableLocale(locale)) return Promise.resolve(new Map());
  const cached = cache.get(locale);
  if (cached) return cached;
  const request = (async () => {
    const { data, error } = await supabase
      .from(TABLE as never)
      .select("field,value")
      .eq("scope", "ui")
      .eq("locale", locale);
    if (error) throw error;
    const rows = (data ?? []) as unknown as Pick<TranslationRow, "field" | "value">[];
    return new Map(rows.filter((row) => isUiTextKey(row.field)).map((row) => [row.field, row.value]));
  })();
  cache.set(locale, request);
  request.catch(() => cache.delete(locale));
  return request;
}

/** Test helper. */
export function resetUiTranslationsCacheForTests(): void {
  cache.clear();
}

// ── Back-office (Expérience › Langues › Traductions) ────────────────────────

/** One line of the editor: a catalogue key, its French, and its translation. */
export interface TranslationEditorLine {
  key: UiTextKey;
  french: string;
  screen: string;
  note?: string;
  row: TranslationRow | null;
  stale: boolean;
  state: "missing" | TranslationStatus;
}

export function translationEditorLines(rows: readonly TranslationRow[], locale: TranslatableLocale): TranslationEditorLine[] {
  const byField = new Map(rows.filter((row) => row.locale === locale && row.scope === "ui").map((row) => [row.field, row]));
  return UI_TEXT_KEYS.map((key) => {
    const entry: { fr: string; screen: string; note?: string } = UI_CATALOG[key];
    const row = byField.get(key) ?? null;
    return {
      key,
      french: entry.fr,
      screen: entry.screen,
      note: entry.note,
      row,
      stale: row !== null && isTranslationStale(row),
      state: row ? row.status : "missing",
    };
  });
}

export interface TranslationCounts {
  total: number;
  missing: number;
  draft: number;
  reviewed: number;
  validated: number;
  stale: number;
}

export function translationCounts(lines: readonly TranslationEditorLine[]): TranslationCounts {
  const counts: TranslationCounts = { total: lines.length, missing: 0, draft: 0, reviewed: 0, validated: 0, stale: 0 };
  for (const line of lines) {
    counts[line.state] += 1;
    if (line.stale) counts.stale += 1;
  }
  return counts;
}

/** Row written when a text is saved: the current French becomes its source, back to draft. */
export function draftRow(input: {
  key: UiTextKey;
  locale: TranslatableLocale;
  value: string;
  origin: TranslationOrigin;
}): TranslationRow {
  const french = frenchUiText(input.key);
  return {
    locale: input.locale,
    scope: "ui",
    entity_id: "",
    field: input.key,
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

/** Why a text cannot be saved as is, or `null`. */
export function translationValueProblem(key: UiTextKey, value: string): string | null {
  if (!value.trim()) return "Traduction vide.";
  if (!samePlaceholders(frenchUiText(key), value)) {
    return `Garder les repères ${placeholdersOf(frenchUiText(key)).map((name) => `{${name}}`).join(", ")} tels quels.`;
  }
  return null;
}

export async function loadTranslationRowsForAdmin(scope: TranslationRow["scope"] = "ui"): Promise<TranslationRow[]> {
  const { data, error } = await supabase
    .from(TABLE as never)
    .select(ROW_COLUMNS)
    .eq("scope", scope);
  if (error) throw error;
  return (data ?? []) as unknown as TranslationRow[];
}

const CONFLICT = "locale,scope,entity_id,field";
/** Keys per request, to keep the query URL short. */
const CHUNK = 60;

type TextRef = Pick<TranslationRow, "locale" | "scope" | "entity_id" | "field">;

function chunks<T>(items: readonly T[]): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += CHUNK) result.push(items.slice(index, index + CHUNK));
  return result;
}

const ownerOf = (row: TextRef) => `${row.locale}:${row.scope}:${row.entity_id}`;

/** One group of texts of the same language and owner per request. */
function byOwner<T extends TextRef>(rows: readonly T[]): [T, T[]][] {
  const owners = [...new Set(rows.map(ownerOf))];
  return owners.flatMap((owner) => chunks(rows.filter((row) => ownerOf(row) === owner)).map((group): [T, T[]] => [group[0], group]));
}

/** What the database holds now for these texts, keyed by language and key. */
async function rereadRows(rows: readonly TextRef[]): Promise<Map<string, TranslationRow>> {
  const found = new Map<string, TranslationRow>();
  for (const [owner, group] of byOwner(rows)) {
    const { data, error } = await supabase
      .from(TABLE as never)
      .select(ROW_COLUMNS)
      .eq("locale", owner.locale)
      .eq("scope", owner.scope)
      .eq("entity_id", owner.entity_id)
      .in("field", group.map((row) => row.field));
    if (error) throw error;
    for (const row of (data ?? []) as unknown as TranslationRow[]) found.set(refOf(row), row);
  }
  return found;
}

const refOf = (row: TextRef) => `${ownerOf(row)}:${row.field}`;

/** Saves the texts (draft), then rereads them; a different readback is reported, never assumed saved. */
export async function saveTranslationDrafts(rows: readonly TranslationRow[]): Promise<TranslationRow[]> {
  if (rows.length === 0) return [];
  const { error } = await supabase.from(TABLE as never).upsert(rows as never, { onConflict: CONFLICT });
  if (error) throw error;
  const found = await rereadRows(rows);
  return rows.map((row) => {
    const confirmed = found.get(refOf(row));
    if (!confirmed || confirmed.value !== row.value || confirmed.status !== "draft") {
      throw new Error(`Relecture différente pour « ${row.field} » : traduction non confirmée. Rechargez la page.`);
    }
    return confirmed;
  });
}

export interface StatusChangeResult {
  /** Rows reread with the requested status. */
  confirmed: TranslationRow[];
  /** Keys that do not have it, to be shown to the admin. */
  failed: { key: string; reason: string }[];
}

/**
 * Moves texts to reviewed or validated, with who and when. A text that is
 * stale, or whose value changed since it was shown, is left as it is. Every
 * status is reread from the database; nothing is assumed saved.
 */
export async function setTranslationStatuses(
  rows: readonly TranslationRow[],
  status: Exclude<TranslationStatus, "draft">,
  userId: string | null,
): Promise<StatusChangeResult> {
  const result: StatusChangeResult = { confirmed: [], failed: [] };
  const before = await rereadRows(rows);
  const targets: TranslationRow[] = [];
  for (const row of rows) {
    const current = before.get(refOf(row));
    if (isTranslationStale(row)) result.failed.push({ key: row.field, reason: "traduction périmée : la mettre à jour d'abord" });
    else if (!current || current.value !== row.value) result.failed.push({ key: row.field, reason: "texte modifié entre-temps : le relire" });
    else targets.push(current);
  }

  const now = new Date().toISOString();
  const reviewed = { reviewed_by: userId, reviewed_at: now };
  const patches = status === "reviewed"
    ? [{ rows: targets, patch: { status, ...reviewed } }]
    : [
        { rows: targets.filter((row) => row.reviewed_at), patch: { status, validated_by: userId, validated_at: now } },
        { rows: targets.filter((row) => !row.reviewed_at), patch: { status, validated_by: userId, validated_at: now, ...reviewed } },
      ];
  let writeError: unknown = null;
  for (const { rows: group, patch } of patches) {
    for (const [owner, part] of byOwner(group)) {
      const { error } = await supabase
        .from(TABLE as never)
        .update(patch as never)
        .eq("locale", owner.locale)
        .eq("scope", owner.scope)
        .eq("entity_id", owner.entity_id)
        .in("field", part.map((row) => row.field));
      if (error) writeError = error;
    }
  }

  const after = await rereadRows(targets);
  for (const row of targets) {
    const confirmed = after.get(refOf(row));
    if (confirmed?.status === status && confirmed.value === row.value) result.confirmed.push(confirmed);
    else result.failed.push({ key: row.field, reason: "statut non enregistré" });
  }
  // A refused write with nothing confirmed keeps the database's own message.
  if (writeError && result.confirmed.length === 0) throw writeError;
  return result;
}

/** Records as stale the rows whose French changed (the game keeps showing them until updated). */
export async function markStaleTranslations(rows: readonly TranslationRow[]): Promise<number> {
  const targets = rows.filter((row) => !row.stale && isTranslationStale(row));
  for (const [owner, group] of byOwner(targets)) {
    const { error } = await supabase
      .from(TABLE as never)
      .update({ stale: true } as never)
      .eq("locale", owner.locale)
      .eq("scope", owner.scope)
      .eq("entity_id", owner.entity_id)
      .in("field", group.map((row) => row.field));
    if (error) throw error;
  }
  return targets.length;
}
