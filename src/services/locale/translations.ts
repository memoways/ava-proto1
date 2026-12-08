/**
 * Translations of the player interface (multilingual plan, section 3.2, lot
 * M3a): the `translations` table holds every language except French, which
 * stays in `catalog.ts`.
 *
 * Runtime: one read per language and environment, cached; the environment's
 * rows override production's (same inheritance as the settings). What a
 * player may read is decided by the database (RLS): validated production
 * rows, plus reviewed rows of a sandbox for its invited testers.
 *
 * A missing text shows French. In a sandbox this is reported as an alert (the
 * team is checking a language in progress). In production a language reaches
 * players only once all its texts are validated (publication gate, lot M3b),
 * so a missing text there is an error, reported as such.
 *
 * Lot M3a: no player screen reads these texts yet (lot M3b).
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

export interface TranslationRow {
  id?: string;
  environment_id: string;
  locale: TranslatableLocale;
  scope: "ui";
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

const ROW_COLUMNS = "id,environment_id,locale,scope,entity_id,field,value,source_text,source_hash,status,stale,origin,reviewed_by,reviewed_at,validated_by,validated_at,updated_at";

/** A translation is stale when its French source is no longer the catalogue's (or was marked so). */
export function isTranslationStale(row: Pick<TranslationRow, "field" | "source_hash" | "stale">): boolean {
  if (row.stale) return true;
  return isUiTextKey(row.field) && row.source_hash !== sourceHash(frenchUiText(row.field));
}

/** Rows of production, overridden by those of the environment (one per key). */
export function mergeEnvironmentRows<T extends Pick<TranslationRow, "environment_id" | "field">>(rows: readonly T[], environmentId: string): Map<string, T> {
  const merged = new Map<string, T>();
  for (const row of rows) if (row.environment_id === PRODUCTION) merged.set(row.field, row);
  if (environmentId !== PRODUCTION) for (const row of rows) if (row.environment_id === environmentId) merged.set(row.field, row);
  return merged;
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

const cache = new Map<string, Promise<Map<string, string>>>();

/**
 * Player-side read: one call per language and environment, then the cache.
 * French needs no call. A failed read is not cached (next screen retries)
 * and yields no translation, so French shows, reported as missing.
 */
export function loadUiTranslations(locale: Locale, environmentId: string): Promise<Map<string, string>> {
  if (!isTranslatableLocale(locale)) return Promise.resolve(new Map());
  const cacheKey = `${environmentId}:${locale}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const environments = environmentId === PRODUCTION ? [PRODUCTION] : [PRODUCTION, environmentId];
  const request = (async () => {
    const { data, error } = await supabase
      .from("translations" as never)
      .select("environment_id,field,value")
      .eq("scope", "ui")
      .eq("locale", locale)
      .in("environment_id", environments);
    if (error) throw error;
    const merged = mergeEnvironmentRows((data ?? []) as unknown as Pick<TranslationRow, "environment_id" | "field" | "value">[], environmentId);
    return new Map([...merged].filter(([key]) => isUiTextKey(key)).map(([key, row]) => [key, row.value]));
  })();
  cache.set(cacheKey, request);
  request.catch(() => cache.delete(cacheKey));
  return request;
}

/** Test helper. */
export function resetUiTranslationsCacheForTests(): void {
  cache.clear();
}

// ── Back-office (Expérience › Langues › Traductions) ────────────────────────

/** One line of the editor: a catalogue key, its French, and the translation shown for the environment. */
export interface TranslationEditorLine {
  key: UiTextKey;
  french: string;
  screen: string;
  note?: string;
  row: TranslationRow | null;
  /** The row shown comes from production (the environment has none of its own). */
  inherited: boolean;
  stale: boolean;
  state: "missing" | TranslationStatus;
}

export function translationEditorLines(rows: readonly TranslationRow[], locale: TranslatableLocale, environmentId: string): TranslationEditorLine[] {
  const merged = mergeEnvironmentRows(rows.filter((row) => row.locale === locale && row.scope === "ui"), environmentId);
  return UI_TEXT_KEYS.map((key) => {
    const entry: { fr: string; screen: string; note?: string } = UI_CATALOG[key];
    const row = merged.get(key) ?? null;
    return {
      key,
      french: entry.fr,
      screen: entry.screen,
      note: entry.note,
      row,
      inherited: row !== null && row.environment_id !== environmentId,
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
  environmentId: string;
  value: string;
  origin: TranslationOrigin;
}): TranslationRow {
  const french = frenchUiText(input.key);
  return {
    environment_id: input.environmentId,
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

export async function loadTranslationRowsForAdmin(environmentId: string): Promise<TranslationRow[]> {
  const environments = environmentId === PRODUCTION ? [PRODUCTION] : [PRODUCTION, environmentId];
  const { data, error } = await supabase
    .from("translations" as never)
    .select(ROW_COLUMNS)
    .eq("scope", "ui")
    .in("environment_id", environments);
  if (error) throw error;
  return (data ?? []) as unknown as TranslationRow[];
}

const CONFLICT = "environment_id,locale,scope,entity_id,field";

async function rereadRow(row: Pick<TranslationRow, "environment_id" | "locale" | "field">): Promise<TranslationRow> {
  const { data, error } = await supabase
    .from("translations" as never)
    .select(ROW_COLUMNS)
    .eq("environment_id", row.environment_id)
    .eq("locale", row.locale)
    .eq("scope", "ui")
    .eq("entity_id", "")
    .eq("field", row.field)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Relecture vide : traduction non confirmée. Rechargez la page.");
  return data as unknown as TranslationRow;
}

/** Saves the texts (draft), then rereads each; a different readback is reported, never assumed saved. */
export async function saveTranslationDrafts(rows: readonly TranslationRow[]): Promise<TranslationRow[]> {
  if (rows.length === 0) return [];
  const { error } = await supabase.from("translations" as never).upsert(rows as never, { onConflict: CONFLICT });
  if (error) throw error;
  const confirmed = await Promise.all(rows.map(rereadRow));
  confirmed.forEach((row, index) => {
    if (row.value !== rows[index].value || row.status !== "draft") {
      throw new Error(`Relecture différente pour « ${row.field} » : traduction non confirmée. Rechargez la page.`);
    }
  });
  return confirmed;
}

/** Moves one text of the environment to reviewed or validated, with who and when. */
export async function setTranslationStatus(row: TranslationRow, status: Exclude<TranslationStatus, "draft">, userId: string | null): Promise<TranslationRow> {
  if (isTranslationStale(row)) throw new Error("Traduction périmée : la mettre à jour avant de la relire ou la valider.");
  const now = new Date().toISOString();
  const patch = status === "reviewed"
    ? { status, reviewed_by: userId, reviewed_at: now }
    : { status, validated_by: userId, validated_at: now, ...(row.reviewed_at ? {} : { reviewed_by: userId, reviewed_at: now }) };
  const { error } = await supabase
    .from("translations" as never)
    .update(patch as never)
    .eq("environment_id", row.environment_id)
    .eq("locale", row.locale)
    .eq("scope", "ui")
    .eq("entity_id", "")
    .eq("field", row.field);
  if (error) throw error;
  const confirmed = await rereadRow(row);
  if (confirmed.status !== status) throw new Error(`Relecture différente pour « ${row.field} » : statut non confirmé. Rechargez la page.`);
  return confirmed;
}

/** Records as stale the rows whose French changed (the game keeps showing them until updated). */
export async function markStaleTranslations(rows: readonly TranslationRow[]): Promise<number> {
  const targets = rows.filter((row) => !row.stale && isTranslationStale(row));
  for (const row of targets) {
    const { error } = await supabase
      .from("translations" as never)
      .update({ stale: true } as never)
      .eq("environment_id", row.environment_id)
      .eq("locale", row.locale)
      .eq("scope", "ui")
      .eq("entity_id", "")
      .eq("field", row.field);
    if (error) throw error;
  }
  return targets.length;
}
