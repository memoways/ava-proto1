/**
 * Publication gate kept over time (multilingual plan, lot M10b).
 *
 * `publicationCheck` (review.ts) only runs when an admin sets a language to
 * « Publique ». A language already public stays public when new texts arrive as
 * drafts (lot M8 added 97 screen texts while English was public in production):
 * players then read French. This module reads, at any time, what the gate would
 * say today, scope by scope, so the gap is shown; it never changes a status.
 *
 * Scopes, all in `translations_global` (one set for every environment):
 * - `ui`: screen texts of the catalogue (the gate of lot M3b, unchanged);
 * - `character`: scripted lines of the characters (lot M4);
 * - `questionnaire`: questions written in the back-office of the environment (lot M8);
 * - `video`: texts the video selectors read (lot M6).
 *
 * Which scopes refuse « Publique » is Ulrich's decision; until then only the
 * screens do (`BLOCKING_GATE_SCOPES`), the others are reported without blocking.
 */
import { LOCALE_ADMIN_NAMES } from "./locales";
import { sourceHash } from "./catalog";
import type { LocaleSettings } from "./settings";
import {
  TRANSLATABLE_LOCALES,
  translationEditorLines,
  type TranslatableLocale,
  type TranslationOrigin,
  type TranslationRow,
  type TranslationStatus,
} from "./translations";

export const GATE_SCOPES = ["ui", "character", "questionnaire", "video"] as const;
export type GateScope = (typeof GATE_SCOPES)[number];

export const GATE_SCOPE_LABELS: Record<GateScope, string> = {
  ui: "Écrans",
  character: "Répliques scriptées",
  questionnaire: "Questions du questionnaire",
  video: "Textes vidéo",
};

/** Scopes that refuse « Publique » today: screens only, until Ulrich decides otherwise (lot M10b). */
export const BLOCKING_GATE_SCOPES: readonly GateScope[] = ["ui"];

/** One French text a translation must exist for. */
export interface GateSource {
  scope: GateScope;
  entity_id: string;
  field: string;
  french: string;
  /** Where the admin finds it: catalogue key, character, video title. */
  label: string;
}

export type GateState = "missing" | TranslationStatus;

export interface GateItem {
  source: GateSource;
  state: GateState;
  stale: boolean;
  /** The translation found, `null` when missing. */
  row: TranslationRow | null;
}

/** What one scope holds for one language; `readable: false` when its texts or translations could not be read. */
export interface ScopeGate {
  scope: GateScope;
  label: string;
  blocking: boolean;
  readable: boolean;
  total: number;
  validated: number;
  reviewed: number;
  draft: number;
  missing: number;
  stale: number;
  /** Texts not validated or stale, in source order. */
  problems: GateItem[];
  ok: boolean;
}

export interface PublicationGateReport {
  locale: TranslatableLocale;
  scopes: ScopeGate[];
  /** The gate as it refuses « Publique » today: every blocking scope readable and clean. */
  ok: boolean;
  /** A blocking scope could not be read: the gate cannot conclude. */
  unknown: boolean;
  /** Every scope readable and clean, blocking or not. */
  complete: boolean;
}

/** Sources and translations of one scope; `null` when they could not be read. */
export interface ScopeGateInput {
  sources: readonly GateSource[];
  rows: readonly TranslationRow[];
}

export type PublicationGateInputs = Record<GateScope, ScopeGateInput | null>;

// ── Sources ──────────────────────────────────────────────────────────────────

/** Screen texts come from the catalogue: the editor lines decide, exactly as the M3b gate does. */
function uiItems(rows: readonly TranslationRow[], locale: TranslatableLocale): GateItem[] {
  return translationEditorLines(rows, locale).map((line) => ({
    source: { scope: "ui", entity_id: "", field: line.key, french: line.french, label: `${line.key} (${line.screen})` },
    state: line.state,
    stale: line.stale,
    row: line.row,
  }));
}

function sourceItems(sources: readonly GateSource[], rows: readonly TranslationRow[], locale: TranslatableLocale): GateItem[] {
  const byRef = new Map(rows.filter((row) => row.locale === locale).map((row) => [`${row.scope}:${row.entity_id}:${row.field}`, row]));
  return sources.map((source) => {
    const row = byRef.get(`${source.scope}:${source.entity_id}:${source.field}`) ?? null;
    return {
      source,
      row,
      state: row ? row.status : "missing",
      // Scripted lines hash the French as written, questions and video texts trimmed: either matches.
      stale: row !== null && (row.stale || ![sourceHash(source.french), sourceHash(source.french.trim())].includes(row.source_hash)),
    };
  });
}

/** Removes repeated texts (same owner and key), keeping the first. */
export function uniqueGateSources(sources: readonly GateSource[]): GateSource[] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    const ref = `${source.scope}:${source.entity_id}:${source.field}`;
    if (seen.has(ref)) return false;
    seen.add(ref);
    return true;
  });
}

// ── Report ───────────────────────────────────────────────────────────────────

function scopeGate(scope: GateScope, input: ScopeGateInput | null, locale: TranslatableLocale): ScopeGate {
  const blocking = BLOCKING_GATE_SCOPES.includes(scope);
  const base = { scope, label: GATE_SCOPE_LABELS[scope], blocking };
  if (!input) {
    return { ...base, readable: false, total: 0, validated: 0, reviewed: 0, draft: 0, missing: 0, stale: 0, problems: [], ok: false };
  }
  const items = scope === "ui"
    ? uiItems(input.rows.filter((row) => row.scope === "ui"), locale)
    : sourceItems(uniqueGateSources(input.sources), input.rows, locale);
  const count = (state: GateState) => items.filter((item) => item.state === state).length;
  const problems = items.filter((item) => item.state !== "validated" || item.stale);
  return {
    ...base,
    readable: true,
    total: items.length,
    validated: count("validated"),
    reviewed: count("reviewed"),
    draft: count("draft"),
    missing: count("missing"),
    stale: items.filter((item) => item.stale).length,
    problems,
    ok: problems.length === 0,
  };
}

export function publicationGateReport(inputs: PublicationGateInputs, locale: TranslatableLocale): PublicationGateReport {
  const scopes = GATE_SCOPES.map((scope) => scopeGate(scope, inputs[scope], locale));
  const blocking = scopes.filter((scope) => scope.blocking);
  return {
    locale,
    scopes,
    ok: blocking.every((scope) => scope.readable && scope.ok),
    unknown: blocking.some((scope) => !scope.readable),
    complete: scopes.every((scope) => scope.readable && scope.ok),
  };
}

export function publicationGateReports(inputs: PublicationGateInputs): Record<TranslatableLocale, PublicationGateReport> {
  return Object.fromEntries(TRANSLATABLE_LOCALES.map((locale) => [locale, publicationGateReport(inputs, locale)])) as Record<TranslatableLocale, PublicationGateReport>;
}

// ── Gap between the status and the gate ──────────────────────────────────────

/** A language « Publique » in this environment whose gate would refuse it today. */
export interface PublicGateGap {
  locale: TranslatableLocale;
  report: PublicationGateReport;
  /** Blocking texts not validated or stale. */
  blockingProblems: GateItem[];
  /** Texts of the other scopes not validated or stale (reported, not blocking today). */
  otherProblems: GateItem[];
}

export function publicGateGaps(
  settings: LocaleSettings,
  reports: Partial<Record<TranslatableLocale, PublicationGateReport>>,
): PublicGateGap[] {
  return TRANSLATABLE_LOCALES.flatMap((locale) => {
    const report = reports[locale];
    if (settings[locale] !== "public" || !report || report.ok || report.unknown) return [];
    return [{
      locale,
      report,
      blockingProblems: report.scopes.filter((scope) => scope.blocking).flatMap((scope) => scope.problems),
      otherProblems: report.scopes.filter((scope) => !scope.blocking).flatMap((scope) => scope.problems),
    }];
  });
}

function scopeCounts(scope: ScopeGate): string {
  const parts: string[] = [];
  const notValidated = scope.total - scope.validated;
  if (notValidated > 0) parts.push(`${notValidated} non validé(s)`);
  if (scope.stale > 0) parts.push(`${scope.stale} périmé(s)`);
  return `${scope.label.toLowerCase()} : ${parts.join(", ")}`;
}

/** Sentence for the admin: what the gate would refuse, and what is shown instead. */
export function publicGateGapMessage(gap: PublicGateGap): string {
  const name = LOCALE_ADMIN_NAMES[gap.locale];
  const blocking = gap.report.scopes.filter((scope) => scope.blocking && !scope.ok).map(scopeCounts).join(" ; ");
  return `${name} est « Publique » ici, mais la porte la refuserait aujourd'hui (${blocking}). `
    + "Un texte non validé s'affiche en français aux joueurs. Le statut n'est pas modifié automatiquement.";
}

/** Sentence for the other scopes, empty when they are clean. */
export function nonBlockingGapMessage(report: PublicationGateReport): string {
  const open = report.scopes.filter((scope) => !scope.blocking && scope.readable && !scope.ok).map(scopeCounts);
  const unreadable = report.scopes.filter((scope) => !scope.blocking && !scope.readable).map((scope) => scope.label.toLowerCase());
  const parts: string[] = [];
  if (open.length) parts.push(`Hors porte aujourd'hui (non bloquant) — ${open.join(" ; ")}.`);
  if (unreadable.length) parts.push(`Illisible : ${unreadable.join(", ")}.`);
  return parts.join(" ");
}

// ── Finishing a language (lot M10c) ──────────────────────────────────────────

/**
 * Row written for a generated or edited text of any scope: always a draft. Same
 * source text and hash as the scope's own builder (scripted lines keep the French
 * as written, the other scopes trim it).
 */
export function gateDraftRow(source: GateSource, locale: TranslatableLocale, value: string, origin: TranslationOrigin): TranslationRow {
  const french = source.scope === "character" ? source.french : source.french.trim();
  return {
    locale,
    scope: source.scope,
    entity_id: source.entity_id,
    field: source.field,
    value: value.trim(),
    source_text: french,
    source_hash: sourceHash(french),
    status: "draft",
    stale: false,
    origin,
    reviewed_by: null,
    reviewed_at: null,
    validated_by: null,
    validated_at: null,
  };
}

/** Texts of the report without any translation, by scope. */
export function missingGateItems(report: PublicationGateReport): GateItem[] {
  return report.scopes.flatMap((scope) => scope.problems.filter((item) => item.state === "missing"));
}

/** Translations that can be validated now: draft or reviewed, not stale. */
export function validatableGateRows(report: PublicationGateReport): TranslationRow[] {
  return report.scopes.flatMap((scope) => scope.problems)
    .flatMap((item) => item.row && item.row.status !== "validated" && !item.stale ? [item.row] : []);
}

/** Stale translations: they need a new draft before they can be validated. */
export function staleGateItems(report: PublicationGateReport): GateItem[] {
  return report.scopes.flatMap((scope) => scope.problems.filter((item) => item.stale));
}
