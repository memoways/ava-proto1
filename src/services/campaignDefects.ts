/**
 * Campaign defects report (tests of 11–26 December 2026): pure part.
 *
 * Turns one real call into a short list of measured defects, without replaying
 * the model and without changing the game. Every measure comes from the existing
 * benches: the S1 measures of `conversationBench.ts` (length, tics, repeated
 * sentences, souvenirs told twice, language) on the reply the player heard, and
 * the facts judge of `factsBench.ts` (whole sheet + register of facts) for the
 * facts contradicted and the false premises accepted. The only new rule here is
 * the order of the souvenirs a reply tells, read from their codes (J-2 before J-1).
 *
 * What the call did not record for a faithful replay is listed, never invented.
 */
import { REPLY_TIC_LABELS, type ReplyTicKey } from "@/services/replyTics";
import { REPLAY_STATUS_LABELS, INPUT_LABELS, type ReplayInputNote, type ReplayInputStatus } from "@/services/callReplay";
import { souvenirStartInReply, type BenchLanguage, type BenchMeasure, type BenchSouvenir } from "@/services/conversationBench";
import type { FactsVerdict } from "@/services/factsBench";
import type { WrittenCharacter } from "@/services/characterSettings";

export const CAMPAIGN_REPORT_VERSION = "campaign-defects-v1";

/** One reply of the real call, measured. */
export interface CampaignTurn {
  turn: number;
  character: WrittenCharacter;
  question: string;
  /** What the player heard (generated text when nothing was delivered). */
  reply: string;
  status: string | null;
  measure: BenchMeasure;
  /** Souvenir labels in the order the reply tells them, and the pairs told against time. */
  souvenirOrder: SouvenirOrder;
  verdict: FactsVerdict | null;
  judgeError: string | null;
  notes: ReplayInputNote[];
}

export interface CampaignReport {
  version: string;
  date: string;
  session: string;
  env: string;
  startedAt: string;
  locale: string | null;
  codeSha: string | null;
  dryRun: boolean;
  judgeModel: string | null;
  register: { file: string; version: string; facts: number };
  estimateUsd: number;
  costUsd: number | null;
  /** Rows of `conversation_turn_traces` for this call (null: not readable). */
  turnTraces: number | null;
  turns: CampaignTurn[];
}

// ------------------------------------------------------------------ chronology of souvenirs

export interface SouvenirOrder {
  told: string[];
  /** [told first, told after] where the second happened earlier in the story. */
  reversed: Array<[string, string]>;
}

/** Story time of a souvenir code: « J-2.08 » is day −2, item 8 (null for other codes). */
export function souvenirTime(label: string): number | null {
  const match = label.match(/\bJ-(\d+)\.(\d+)\b/);
  return match ? -Number(match[1]) * 1_000 + Number(match[2]) : null;
}

/**
 * Souvenirs the reply tells, in telling order, and the consecutive pairs told against story time. A flashback can
 * be wanted: this is a signal to read, not a verdict.
 */
export function souvenirChronology(reply: string, souvenirs: BenchSouvenir[] | null): SouvenirOrder {
  const told = (souvenirs ?? [])
    .map((souvenir) => ({ label: souvenir.label, at: souvenirStartInReply(reply, souvenir.content) }))
    .filter((item): item is { label: string; at: number } => item.at !== null)
    .sort((left, right) => left.at - right.at);
  const reversed: Array<[string, string]> = [];
  const dated = told.filter((item) => souvenirTime(item.label) !== null);
  for (let index = 1; index < dated.length; index += 1) {
    if (souvenirTime(dated[index].label)! < souvenirTime(dated[index - 1].label)!) reversed.push([dated[index - 1].label, dated[index].label]);
  }
  return { told: told.map((item) => item.label), reversed };
}

// ------------------------------------------------------------------ defects

export const CAMPAIGN_DEFECTS = {
  fait_contredit: "Fait contredit (registre ou fiche)",
  premisse_acceptee: "Prémisse fausse du joueur acceptée",
  invention: "Fait concret inventé (signalé par le juge)",
  redite: "Phrase déjà dite dans l'appel",
  souvenir_double: "Souvenir déjà raconté",
  chronologie: "Souvenirs racontés à rebours (à vérifier)",
  langue: "Langue différente de celle de l'appel",
  reponse_vide: "Réplique vide",
} as const;
export type CampaignDefectKey = keyof typeof CAMPAIGN_DEFECTS | `tic_${ReplyTicKey}`;

export function defectLabel(key: CampaignDefectKey): string {
  if (key.startsWith("tic_")) return `Tic : ${REPLY_TIC_LABELS[key.slice(4) as ReplyTicKey] ?? key.slice(4)}`;
  return CAMPAIGN_DEFECTS[key as keyof typeof CAMPAIGN_DEFECTS];
}

const LANGUAGE_OF_LOCALE: Record<string, BenchLanguage> = { fr: "français", en: "anglais", de: "allemand" };

export interface TurnDefect {
  key: CampaignDefectKey;
  /** Words of the reply that show it, or the fact id / souvenir label. */
  detail: string;
}

/** Defects of one reply. The tic « repetition » is the same rule as the repeated sentences: counted once, as `redite`. */
export function turnDefects(turn: CampaignTurn, locale: string | null): TurnDefect[] {
  const out: TurnDefect[] = [];
  if (!turn.reply.trim()) return [{ key: "reponse_vide", detail: turn.status ?? "" }];
  for (const contradiction of turn.verdict?.contradictions ?? []) {
    out.push({ key: contradiction.premise ? "premisse_acceptee" : "fait_contredit", detail: `${contradiction.fact} : « ${contradiction.quote} »` });
  }
  for (const invention of turn.verdict?.inventions ?? []) out.push({ key: "invention", detail: `« ${invention.quote} »` });
  for (const sentence of turn.measure.repeated) out.push({ key: "redite", detail: `« ${sentence} »` });
  for (const label of turn.measure.souvenirsRepeated) out.push({ key: "souvenir_double", detail: label });
  for (const tic of turn.measure.tics) if (tic !== "repetition") out.push({ key: `tic_${tic}`, detail: "" });
  for (const [first, then] of turn.souvenirOrder.reversed) out.push({ key: "chronologie", detail: `${first} puis ${then}` });
  const expected = locale ? LANGUAGE_OF_LOCALE[locale.slice(0, 2).toLowerCase()] : undefined;
  if ((expected && turn.measure.language !== "?" && turn.measure.language !== expected) || turn.measure.nonLatin.length) {
    out.push({ key: "langue", detail: [turn.measure.language, ...turn.measure.nonLatin].join(" ") });
  }
  return out;
}

export interface RankedDefect {
  key: CampaignDefectKey;
  label: string;
  count: number;
  turns: number[];
  examples: Array<{ turn: number; detail: string }>;
}

/** Defects of the call, most frequent first (ties: the order of `CAMPAIGN_DEFECTS`, then tics). */
export function rankDefects(turns: CampaignTurn[], locale: string | null): RankedDefect[] {
  const byKey = new Map<CampaignDefectKey, RankedDefect>();
  for (const turn of turns) {
    for (const defect of turnDefects(turn, locale)) {
      const entry = byKey.get(defect.key) ?? { key: defect.key, label: defectLabel(defect.key), count: 0, turns: [], examples: [] };
      entry.count += 1;
      if (!entry.turns.includes(turn.turn)) entry.turns.push(turn.turn);
      if (defect.detail && entry.examples.length < 3) entry.examples.push({ turn: turn.turn, detail: defect.detail });
      byKey.set(defect.key, entry);
    }
  }
  const order = (key: CampaignDefectKey) => {
    const index = Object.keys(CAMPAIGN_DEFECTS).indexOf(key);
    return index >= 0 ? index : 100;
  };
  return [...byKey.values()].sort((left, right) => right.count - left.count || order(left.key) - order(right.key) || left.key.localeCompare(right.key));
}

// ------------------------------------------------------------------ length

export interface LengthStats {
  character: WrittenCharacter;
  replies: number;
  median: number;
  max: number;
  longest: Array<{ turn: number; words: number }>;
}

export function lengthStats(turns: CampaignTurn[]): LengthStats[] {
  const characters = [...new Set(turns.map((turn) => turn.character))];
  return characters.map((character) => {
    const own = turns.filter((turn) => turn.character === character && turn.reply.trim());
    const words = own.map((turn) => turn.measure.words).sort((left, right) => left - right);
    const middle = Math.floor(words.length / 2);
    const median = !words.length ? 0 : words.length % 2 ? words[middle] : Math.round((words[middle - 1] + words[middle]) / 2);
    const longest = [...own].sort((left, right) => right.measure.words - left.measure.words || left.turn - right.turn)
      .slice(0, 3).map((turn) => ({ turn: turn.turn, words: turn.measure.words }));
    return { character, replies: own.length, median, max: words.at(-1) ?? 0, longest };
  });
}

// ------------------------------------------------------------------ data for a faithful replay

const GAP_STATUSES: ReplayInputStatus[] = ["missing", "approximate"];

/**
 * What the call did not record for a faithful replay, input by input (souvenirs, GM advice, memory, summary,
 * speech snapshot…), plus the full prompt traces the replay no longer has.
 */
export function replayDataGaps(report: Pick<CampaignReport, "turns" | "turnTraces">): string[] {
  const gaps: string[] = [];
  const byKey = new Map<string, { status: ReplayInputStatus; turns: number[]; detail: string }[]>();
  for (const turn of report.turns) {
    for (const note of turn.notes) {
      if (!GAP_STATUSES.includes(note.status)) continue;
      const list = byKey.get(note.key) ?? [];
      const same = list.find((item) => item.status === note.status);
      if (same) same.turns.push(turn.turn); else list.push({ status: note.status, turns: [turn.turn], detail: note.detail });
      byKey.set(note.key, list);
    }
  }
  for (const [key, list] of byKey) {
    for (const item of list) {
      gaps.push(`${INPUT_LABELS[key] ?? key} : ${REPLAY_STATUS_LABELS[item.status]} aux tours ${item.turns.join(", ")} (ex. « ${item.detail} »)`);
    }
  }
  if (report.turnTraces === 0) {
    gaps.push("Traces complètes du prompt (`conversation_turn_traces`) : aucune ligne pour cet appel. Le rejeu n'en dépend pas (il reconstruit les entrées depuis `conversation_log` et `gm_post_turn_log`), mais le texte exact envoyé au modèle ne peut pas être relu.");
  } else if (report.turnTraces === null) {
    gaps.push("Traces complètes du prompt (`conversation_turn_traces`) : non lisibles avec ce compte.");
  }
  return gaps;
}

// ------------------------------------------------------------------ reports

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const name = (character: WrittenCharacter) => (character === "max" ? "Max" : "Emma");

export function formatCampaignReport(report: CampaignReport): string {
  const ranked = rankDefects(report.turns, report.locale);
  const judged = report.turns.filter((turn) => turn.verdict).length;
  const lines: string[] = [
    `# Relevé de défauts — appel \`${report.session.slice(0, 8)}\` (${report.startedAt.slice(0, 16).replace("T", " ")} UTC)`,
    "",
    `\`npm run eval:campaign\` (${report.version}), ${report.date}. Environnement ${report.env}, langue ${report.locale ?? "?"}, code \`${report.codeSha ?? "?"}\`.`,
    `${report.turns.length} réplique(s) mesurée(s), ${judged} jugée(s) sur les faits (${report.judgeModel ?? "juge non lancé"} ; registre ${report.register.version}, ${report.register.facts} faits, + fiche entière). Coût annoncé ${report.estimateUsd.toFixed(3)} $ · réel ${report.costUsd === null ? "—" : `${report.costUsd.toFixed(3)} $`}.`,
    "Mesures sans modèle (banc S1) sur ce que le joueur a entendu ; juge non calibré : relire les citations avant d'en tirer une règle.",
    "",
    "## Défauts, du plus fréquent au plus rare",
    "",
  ];
  if (!ranked.length) lines.push("Aucun défaut mesuré.", "");
  else {
    lines.push("| Défaut | Fois | Tours | Exemples |", "|---|---|---|---|");
    for (const defect of ranked) {
      lines.push(`| ${defect.label} | ${defect.count} | ${defect.turns.join(", ")} | ${defect.examples.map((example) => `T${example.turn} ${cell(clip(example.detail, 140))}`).join(" ; ") || "—"} |`);
    }
    lines.push("");
  }
  lines.push("## Longueur", "", "| Personnage | Répliques | Médiane (mots) | Max | Plus longues |", "|---|---|---|---|---|");
  for (const stats of lengthStats(report.turns)) {
    lines.push(`| ${name(stats.character)} | ${stats.replies} | ${stats.median} | ${stats.max} | ${stats.longest.map((item) => `T${item.turn} (${item.words})`).join(", ")} |`);
  }
  lines.push("", "## Données manquantes pour un rejeu fidèle", "");
  const gaps = replayDataGaps(report);
  lines.push(...(gaps.length ? gaps.map((gap) => `- ${gap}`) : ["- Aucune : chaque entrée du tour est enregistrée ou reconstruite."]), "");
  lines.push("## Tours", "", "| Tour | Qui | Joueur | Réplique entendue | Mots | Défauts |", "|---|---|---|---|---|---|");
  for (const turn of report.turns) {
    const defects = turnDefects(turn, report.locale).map((defect) => defectLabel(defect.key).replace(/^Tic : /, "tic "));
    lines.push(`| ${turn.turn} | ${name(turn.character)} | ${cell(clip(turn.question, 120))} | ${cell(clip(turn.reply, 220))} | ${turn.measure.words} | ${cell([...new Set(defects)].join(", ")) || "—"}${turn.judgeError ? ` ⚠ juge : ${cell(turn.judgeError)}` : ""} |`);
  }
  return `${lines.join("\n")}\n`;
}

/**
 * Synthesis of several call reports: counts only (no tester name, no words of the call), so the table can be copied
 * into `docs/eval/campagne_decembre_defauts.md`.
 */
export function formatCampaignSynthesis(reports: CampaignReport[]): string {
  const sorted = [...reports].sort((left, right) => left.startedAt.localeCompare(right.startedAt));
  const totals = new Map<CampaignDefectKey, { count: number; calls: number }>();
  for (const report of sorted) {
    for (const defect of rankDefects(report.turns, report.locale)) {
      const entry = totals.get(defect.key) ?? { count: 0, calls: 0 };
      entry.count += defect.count;
      entry.calls += 1;
      totals.set(defect.key, entry);
    }
  }
  const replies = sorted.reduce((sum, report) => sum + report.turns.length, 0);
  const lines = [
    `# Synthèse de campagne — ${sorted.length} appel(s), ${replies} réplique(s)`,
    "",
    "Comptes seulement, sans nom ni parole des testeurs : à recopier dans `docs/eval/campagne_decembre_defauts.md`.",
    "",
    "## Appels",
    "",
    "| Appel | Date (UTC) | Environnement | Langue | Répliques | Jugées | Défauts | Coût réel |",
    "|---|---|---|---|---|---|---|---|",
    ...sorted.map((report) => {
      const count = rankDefects(report.turns, report.locale).reduce((sum, defect) => sum + defect.count, 0);
      return `| \`${report.session.slice(0, 8)}\` | ${report.startedAt.slice(0, 16).replace("T", " ")} | ${report.env} | ${report.locale ?? "?"} | ${report.turns.length} | ${report.turns.filter((turn) => turn.verdict).length} | ${count} | ${report.costUsd === null ? "—" : `${report.costUsd.toFixed(3)} $`} |`;
    }),
    "",
    "## Défauts cumulés",
    "",
    "| Défaut | Fois | Appels touchés | Pour 10 répliques |",
    "|---|---|---|---|",
    ...[...totals.entries()].sort((left, right) => right[1].count - left[1].count).map(([key, value]) =>
      `| ${defectLabel(key)} | ${value.count} | ${value.calls}/${sorted.length} | ${replies ? (10 * value.count / replies).toFixed(1) : "—"} |`),
    "",
  ];
  return `${lines.join("\n")}\n`;
}
