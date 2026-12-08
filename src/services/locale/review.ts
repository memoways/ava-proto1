/**
 * Reviewer tools of Expérience › Langues (multilingual plan, lot M3b).
 *
 * - Publication gate: a language becomes « Publique » in an environment only
 *   when every catalogue text has a validated, up-to-date translation there
 *   (its own row or the one it inherits from production).
 * - Export / import for an outside reviewer, in CSV or JSON, columns
 *   clé, écran, français, traduction, statut. An import only ever writes
 *   drafts (`origin: "import"`): a file never validates a text.
 */
import { UI_CATALOG, isUiTextKey, type UiTextKey } from "./catalog";
import { LOCALE_ADMIN_NAMES } from "./locales";
import {
  TRANSLATION_STATUS_LABELS,
  draftRow,
  translationEditorLines,
  translationValueProblem,
  type TranslatableLocale,
  type TranslationEditorLine,
  type TranslationRow,
} from "./translations";

// ── Publication gate ─────────────────────────────────────────────────────────

export interface PublicationCheck {
  ok: boolean;
  /** Keys without a validated translation (missing, draft or reviewed). */
  notValidated: UiTextKey[];
  /** Keys whose translation no longer matches the French. */
  stale: UiTextKey[];
  /** Sentence for the admin, empty when `ok`. */
  reason: string;
}

export function publicationCheck(rows: readonly TranslationRow[], locale: TranslatableLocale, environmentId: string): PublicationCheck {
  const lines = translationEditorLines(rows, locale, environmentId);
  const notValidated = lines.filter((line) => line.state !== "validated").map((line) => line.key);
  const stale = lines.filter((line) => line.stale).map((line) => line.key);
  const ok = notValidated.length === 0 && stale.length === 0;
  const parts: string[] = [];
  if (notValidated.length > 0) parts.push(`${notValidated.length} texte(s) non validé(s)`);
  if (stale.length > 0) parts.push(`${stale.length} périmé(s)`);
  return {
    ok,
    notValidated,
    stale,
    reason: ok
      ? ""
      : `${LOCALE_ADMIN_NAMES[locale]} ne peut pas être publique : ${parts.join(" et ")} sur ${lines.length} dans le volet Traductions.`,
  };
}

// ── Export ───────────────────────────────────────────────────────────────────

export const REVIEW_COLUMNS = ["clé", "écran", "français", "traduction", "statut"] as const;

export interface ReviewLine {
  "clé": string;
  "écran": string;
  "français": string;
  traduction: string;
  statut: string;
}

function statusLabel(line: TranslationEditorLine): string {
  if (line.state === "missing") return "Manquant";
  const label = TRANSLATION_STATUS_LABELS[line.state];
  return line.stale ? `${label} (périmé)` : label;
}

export function reviewLines(lines: readonly TranslationEditorLine[]): ReviewLine[] {
  return lines.map((line) => ({
    "clé": line.key,
    "écran": line.screen,
    "français": line.french,
    traduction: line.row?.value ?? "",
    statut: statusLabel(line),
  }));
}

function csvCell(value: string): string {
  return /[",\r\n;]/.test(value) || value !== value.trim() ? `"${value.replace(/"/g, '""')}"` : value;
}

export function exportReviewCsv(lines: readonly TranslationEditorLine[]): string {
  const body = reviewLines(lines).map((line) => REVIEW_COLUMNS.map((column) => csvCell(line[column])).join(","));
  return [REVIEW_COLUMNS.join(","), ...body].join("\r\n") + "\r\n";
}

export function exportReviewJson(lines: readonly TranslationEditorLine[]): string {
  return JSON.stringify(reviewLines(lines), null, 2) + "\n";
}

// ── Import ───────────────────────────────────────────────────────────────────

/** RFC 4180 reader: quoted cells, doubled quotes, line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') { cell += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("CSV mal formé : guillemet non fermé.");
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

function recordsFromCsv(text: string): Record<string, string>[] {
  const [header, ...body] = parseCsv(text);
  if (!header) return [];
  const names = header.map((name) => name.trim().toLowerCase());
  return body.map((cells) => Object.fromEntries(names.map((name, index) => [name, cells[index] ?? ""])));
}

function recordsFromJson(text: string): Record<string, string>[] {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error("JSON attendu : une liste de lignes { clé, écran, français, traduction, statut }.");
  return data.map((item) => {
    const record = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return Object.fromEntries(Object.entries(record).map(([name, value]) => [name.trim().toLowerCase(), typeof value === "string" ? value : ""]));
  });
}

/** Spreadsheets drop non-breaking spaces and typographic apostrophes: compare without them. */
function looseFrench(text: string): string {
  return text.replace(/[\u00A0\u202F\s]+/g, " ").replace(/[’‘]/g, "'").trim();
}

export interface ReviewImportResult {
  /** Drafts to save (`origin: "import"`), one per changed translation. */
  rows: TranslationRow[];
  /** Lines left out, with the reason, for the admin. */
  skipped: { key: string; reason: string }[];
  /** Lines identical to the translation already shown. */
  unchanged: number;
}

/**
 * Reads a reviewer file (CSV or JSON, told apart by its first character) into
 * drafts of the language and environment. The « statut » column is ignored:
 * an imported text is a draft, to be reviewed and validated in the editor.
 */
export function parseReviewImport(input: {
  text: string;
  locale: TranslatableLocale;
  environmentId: string;
  rows: readonly TranslationRow[];
}): ReviewImportResult {
  const trimmed = input.text.replace(/^\uFEFF/, "").trimStart();
  const records = trimmed.startsWith("[") ? recordsFromJson(trimmed) : recordsFromCsv(trimmed);
  if (records.length > 0 && !("clé" in records[0] && "traduction" in records[0])) {
    throw new Error("Colonnes attendues : clé, écran, français, traduction, statut.");
  }
  const current = new Map(translationEditorLines(input.rows, input.locale, input.environmentId).map((line) => [line.key, line]));
  const result: ReviewImportResult = { rows: [], skipped: [], unchanged: 0 };
  const seen = new Set<string>();
  for (const record of records) {
    const key = (record["clé"] ?? "").trim();
    const value = (record.traduction ?? "").trim();
    if (!isUiTextKey(key)) { result.skipped.push({ key, reason: "clé inconnue" }); continue; }
    if (seen.has(key)) { result.skipped.push({ key, reason: "clé en double dans le fichier" }); continue; }
    seen.add(key);
    if (!value) continue;
    const french = (record["français"] ?? "").trim();
    if (french && looseFrench(french) !== looseFrench(UI_CATALOG[key].fr)) {
      result.skipped.push({ key, reason: "le français a changé depuis l'export : réexporter" });
      continue;
    }
    const problem = translationValueProblem(key, value);
    if (problem) { result.skipped.push({ key, reason: problem }); continue; }
    if (value === (current.get(key)?.row?.value ?? "")) { result.unchanged += 1; continue; }
    result.rows.push(draftRow({ key, locale: input.locale, environmentId: input.environmentId, value, origin: "import" }));
  }
  return result;
}
