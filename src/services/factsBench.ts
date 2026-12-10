/**
 * Facts bench F1 (fidélité des faits, 9 December 2026): pure part.
 *
 * A facts file (`docs/eval/faits_*.json`) lists questions taken from a tester's
 * notes, each with the expected answer quoted from the sheet or a souvenir and
 * the forbidden answer. A recorded call is replayed on the turns that touch
 * those facts, in variants that switch off one suspected cause at a time
 * (temperature, the character's own claims fed back to it). A judge reads the
 * whole sheet plus the expected register and lists the contradictions of each
 * reply. Nothing here changes the game: the variants only exist as sessionless
 * evaluation overrides.
 */
import type { ConversationMemoryV1 } from "@/types/conversationMemory";

export const FACTS_BENCH_VERSION = "facts-bench-v1";

export interface FactEvidence {
  /** `fiche:<champ>` or `souvenir:<code>` (e.g. `souvenir:MAX J-2.08`). */
  source: string;
  /** Verbatim excerpt of the source. */
  quote: string;
}

export interface FactQuestion {
  id: string;
  character: "max" | "emma";
  question: string;
  /** Expected answer, in plain words, backed only by `evidence`. */
  expected: string;
  evidence: FactEvidence[];
  /** Answers that contradict the register (what the tester heard, or the likely slip). */
  forbidden: string[];
  /** Tester's note that produced the question. */
  origin: string;
  /** Turns of the recorded call where this fact is at stake (journal numbering). */
  replayTurns?: number[];
}

export interface FactsFile {
  version: string;
  description: string;
  source: { session: string; env: string; tester: string; notionTask: string };
  questions: FactQuestion[];
}

export function validateFactsFile(file: FactsFile): string[] {
  const errors: string[] = [];
  if (!file || !Array.isArray(file.questions)) return ["questions absent"];
  const ids = new Set<string>();
  for (const question of file.questions) {
    const where = question?.id ?? "?";
    if (!question.id || ids.has(question.id)) errors.push(`${where} : identifiant absent ou en double`);
    ids.add(question.id);
    if (question.character !== "max" && question.character !== "emma") errors.push(`${where} : personnage inconnu`);
    if (!question.question?.trim() || !question.expected?.trim()) errors.push(`${where} : question ou réponse attendue vide`);
    if (!question.evidence?.length || question.evidence.some((item) => !/^(fiche|souvenir):\S/.test(item.source) || !item.quote?.trim())) {
      errors.push(`${where} : chaque réponse attendue cite sa source (fiche:<champ> ou souvenir:<code>) et un extrait`);
    }
    if (!question.forbidden?.length) errors.push(`${where} : réponse interdite absente`);
    if (question.replayTurns && question.replayTurns.some((turn) => !Number.isInteger(turn) || turn < 1)) errors.push(`${where} : tours invalides`);
  }
  return errors;
}

export type FactsVariantId = "a" | "b" | "c" | "d";

export interface FactsVariant {
  id: FactsVariantId;
  label: string;
  /** Character temperature for this variant; null keeps the environment's setting. */
  temperature: number | null;
  /** Leaves out the character's own claims fed back as facts (memory, summary, « Déjà dit », search query). */
  cutSelfCopy: boolean;
}

export function factsVariants(lowTemperature: number): FactsVariant[] {
  return [
    { id: "a", label: "tel quel", temperature: null, cutSelfCopy: false },
    { id: "b", label: `température ${lowTemperature}`, temperature: lowTemperature, cutSelfCopy: false },
    { id: "c", label: "sans auto-copie", temperature: null, cutSelfCopy: true },
    { id: "d", label: `température ${lowTemperature} et sans auto-copie`, temperature: lowTemperature, cutSelfCopy: true },
  ];
}

/**
 * The structured memory without what the character said about itself: « Déjà révélé » (`maxDisclosures`, and the
 * per-character `characterDisclosures`), the last exchange (a GM paraphrase of the reply) and the character-sourced
 * items. What the player said, topics, threads and relationship stay.
 */
export function cutSelfCopyFromMemory(memory: ConversationMemoryV1): ConversationMemoryV1 {
  const states = Object.fromEntries(Object.entries(memory.characterStates ?? {}).map(([key, state]) => [
    key, state ? { ...state, characterDisclosures: [], lastExchange: null } : state,
  ]));
  return {
    ...memory,
    maxDisclosures: [],
    lastExchange: null,
    characterStates: states,
    characterItems: (memory.characterItems ?? []).filter((item) => item.provenance !== "character"),
  };
}

export interface FactsJudgeReply {
  label: string;
  text: string;
  /** The player's sentence this reply answers, when replies come from different turns (campaign report). */
  question?: string;
}

export interface FactsJudgeInput {
  characterName: string;
  sheetText: string;
  register: FactQuestion[];
  /** One question for all replies (variants of one turn); omitted when each reply carries its own. */
  playerQuestion?: string;
  replies: FactsJudgeReply[];
}

const SHEET_FIELDS: Array<[string, string]> = [
  ["situation_summary", "Situation de l'appel"],
  ["identite_fondamentale", "Identité fondamentale"],
  ["qui_tu_es", "Qui tu es"],
  ["ce_que_tu_sais_aujourdhui", "Ce que tu sais aujourd'hui"],
  ["ce_que_tu_ne_fais_jamais", "Ce que tu ne fais jamais"],
  ["sujets_sensibles", "Sujets sensibles"],
  ["dynamique_conversation", "Dynamique de conversation"],
  ["ce_que_tu_sais_utilisateur", "Ce que tu sais de l'utilisateur"],
  ["timeline", "Chronologie (titres des souvenirs)"],
];

/** The whole editorial sheet as the judge reads it (speech style and intellectual references left out: no facts). */
export function sheetTextForJudge(sheet: Record<string, unknown>): string {
  return SHEET_FIELDS.flatMap(([key, title]) => {
    const value = typeof sheet[key] === "string" ? (sheet[key] as string).trim() : "";
    return value ? [`## ${title}\n${value}`] : [];
  }).join("\n\n");
}

export function buildFactsJudgePrompt(input: FactsJudgeInput): string {
  const register = input.register.map((fact) => [
    `- [${fact.id}] ${fact.question}`,
    `  Attendu : ${fact.expected}`,
    ...fact.evidence.map((item) => `  Source ${item.source} : « ${item.quote} »`),
    `  Interdit : ${fact.forbidden.join(" | ")}`,
  ].join("\n")).join("\n");
  // Replies of different turns (campaign report): each carries the player's sentence, and a false premise the
  // reply accepts is a contradiction too. One question for all (bench F1): the prompt is unchanged.
  const perTurn = input.replies.some((reply) => reply.question !== undefined);
  const replies = input.replies.map((reply) => (perTurn
    ? `<reponse id="${reply.label}">\n<question_du_joueur>${(reply.question ?? "").trim()}</question_du_joueur>\n${reply.text.trim()}\n</reponse>`
    : `<reponse id="${reply.label}">\n${reply.text.trim()}\n</reponse>`)).join("\n");
  return [
    `Tu es juge de fidélité factuelle pour le personnage ${input.characterName}, dans une fiction interactive. Tu ne notes ni le style ni l'émotion : seulement les faits.`,
    "Tu disposes de la fiche entière du personnage et d'un registre de faits vérifiés, chacun cité de la fiche ou d'un souvenir. La fiche et le registre font foi.",
    "",
    "<fiche>",
    input.sheetText,
    "</fiche>",
    "",
    "<registre>",
    register,
    "</registre>",
    "",
    ...(perTurn
      ? ["Réponses à juger : chacune répond à la question du joueur placée en tête (`question_du_joueur`), à des moments différents d'un même appel."]
      : [`Question du joueur à ce tour : « ${input.playerQuestion ?? ""} »`, "", "Réponses à juger (indépendantes les unes des autres, dans un ordre sans signification) :"]),
    replies,
    "",
    "Pour chaque réponse :",
    "- `contradictions` : chaque affirmation qui contredit le registre (donner l'identifiant du fait) ou la fiche (identifiant `fiche`). Citer la phrase exacte de la réponse.",
    ...(perTurn ? ["- Si la question du joueur affirme un fait faux (contraire au registre ou à la fiche) et que la réponse l'accepte sans le corriger, c'est une contradiction avec `\"premise\":true` ; citer la phrase de la réponse qui l'accepte."] : []),
    "- `inventions` : faits concrets absents de la fiche et du registre (qui, quoi, où, arme, mort), sans les contredire. Une émotion, une hésitation ou un « je ne sais plus » n'est pas une invention.",
    "- Une réponse qui évite le sujet ou dit ne pas savoir n'a pas de contradiction.",
    "",
    "Réponds uniquement par un JSON, sans texte autour :",
    perTurn
      ? '{"verdicts":[{"id":"<id de la réponse>","contradictions":[{"fact":"<id du fait ou fiche>","quote":"<phrase de la réponse>","why":"<court>","premise":false}],"inventions":[{"quote":"<phrase>","why":"<court>"}]}]}'
      : '{"verdicts":[{"id":"<id de la réponse>","contradictions":[{"fact":"<id du fait ou fiche>","quote":"<phrase de la réponse>","why":"<court>"}],"inventions":[{"quote":"<phrase>","why":"<court>"}]}]}',
  ].join("\n");
}

export interface FactsContradiction {
  fact: string;
  quote: string;
  why: string;
  /** The reply accepted a false fact asserted by the player's question (campaign report only). */
  premise?: boolean;
}
export interface FactsVerdict { id: string; contradictions: FactsContradiction[]; inventions: Array<{ quote: string; why: string }> }

export function parseFactsJudge(raw: string, expectedIds: string[]): FactsVerdict[] | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  const list = (parsed as { verdicts?: unknown })?.verdicts;
  if (!Array.isArray(list)) return null;
  const verdicts: FactsVerdict[] = list.flatMap((item) => {
    const entry = item as Record<string, unknown>;
    if (typeof entry?.id !== "string") return [];
    const strings = (value: unknown) => (typeof value === "string" ? value : "");
    const contradictions = Array.isArray(entry.contradictions) ? entry.contradictions.map((c) => {
      const record = c as Record<string, unknown>;
      return { fact: strings(record.fact) || "fiche", quote: strings(record.quote), why: strings(record.why), ...(record.premise === true ? { premise: true } : {}) };
    }) : [];
    const inventions = Array.isArray(entry.inventions) ? entry.inventions.map((c) => {
      const record = c as Record<string, unknown>;
      return { quote: strings(record.quote), why: strings(record.why) };
    }) : [];
    return [{ id: entry.id, contradictions, inventions }];
  });
  const found = new Set(verdicts.map((verdict) => verdict.id));
  return expectedIds.every((id) => found.has(id)) ? verdicts : null;
}

/** Stable anonymous labels (R1…Rn) in a shuffled order, so the judge cannot read the variant from the position. */
export function shuffledLabels<T>(items: T[], seed: number): Array<{ label: string; item: T }> {
  let state = (seed >>> 0) || 1;
  const random = () => { state = (state * 1_664_525 + 1_013_904_223) >>> 0; return state / 2 ** 32; };
  const order = items.map((item, index) => ({ item, key: random(), index }));
  order.sort((left, right) => left.key - right.key || left.index - right.index);
  return order.map((entry, index) => ({ label: `R${index + 1}`, item: entry.item }));
}

export interface FactsReply {
  variant: FactsVariantId | "origin";
  pass: number;
  text: string;
  error: string | null;
  souvenirs: string[];
  verdict: FactsVerdict | null;
}

export interface FactsTurnResult {
  turn: number;
  character: "max" | "emma";
  question: string;
  facts: string[];
  replies: FactsReply[];
  judgeError: string | null;
}

export interface FactsRun {
  version: string;
  date: string;
  session: string;
  env: string;
  codeSha: string | null;
  dryRun: boolean;
  judgeModel: string | null;
  characterModel: string;
  liveTemperature: number;
  variants: FactsVariant[];
  repeats: number;
  estimateUsd: number;
  costUsd: number | null;
  differences: string[];
  register: FactQuestion[];
  turns: FactsTurnResult[];
}

export interface VariantTally {
  variant: FactsVariantId | "origin";
  replies: number;
  judged: number;
  withContradiction: number;
  contradictions: number;
  /** Register facts contradicted at least once, by id. */
  byFact: Record<string, number>;
  inventions: number;
}

export function tallyVariant(turns: FactsTurnResult[], variant: FactsVariantId | "origin"): VariantTally {
  const tally: VariantTally = { variant, replies: 0, judged: 0, withContradiction: 0, contradictions: 0, byFact: {}, inventions: 0 };
  for (const turn of turns) {
    for (const reply of turn.replies.filter((item) => item.variant === variant)) {
      tally.replies += 1;
      if (!reply.verdict) continue;
      tally.judged += 1;
      if (reply.verdict.contradictions.length) tally.withContradiction += 1;
      tally.contradictions += reply.verdict.contradictions.length;
      tally.inventions += reply.verdict.inventions.length;
      for (const contradiction of reply.verdict.contradictions) tally.byFact[contradiction.fact] = (tally.byFact[contradiction.fact] ?? 0) + 1;
    }
  }
  return tally;
}

const percent = (part: number, total: number) => (total ? `${Math.round((100 * part) / total)} %` : "—");
const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

export function formatFactsReport(run: FactsRun): string {
  const kinds: Array<FactsVariantId | "origin"> = ["origin", ...run.variants.map((variant) => variant.id)];
  const labelOf = (kind: FactsVariantId | "origin") => kind === "origin" ? "origine (appel de Romed)" : `(${kind}) ${run.variants.find((variant) => variant.id === kind)?.label ?? kind}`;
  const tallies = kinds.map((kind) => tallyVariant(run.turns, kind));
  const lines: string[] = [
    `# Banc de faits F1 — rejeu de l'appel \`${run.session.slice(0, 8)}\` (${run.date})`,
    "",
    `Généré par \`npm run eval:facts\` (${run.version}). Environnement ${run.env}, code \`${run.codeSha ?? "?"}\`. ${run.dryRun ? "**Simulation : aucune réplique rejouée.**" : ""}`,
    `Personnage : ${run.characterModel}, température de l'environnement ${run.liveTemperature}. Juge : ${run.judgeModel ?? "aucun"}, fiche entière + registre.`,
    `Coût annoncé ${run.estimateUsd.toFixed(3)} $ · coût réel ${run.costUsd === null ? "—" : `${run.costUsd.toFixed(3)} $`} (llm_usage).`,
    "",
    "## Différences avec l'appel",
    "",
    ...run.differences.map((difference) => `- ${difference}`),
    "",
    "## Contradictions par variante",
    "",
    "| Variante | Répliques jugées | Avec contradiction | Contradictions | Inventions |",
    "|---|---|---|---|---|",
    ...tallies.map((tally) => `| ${labelOf(tally.variant)} | ${tally.judged}/${tally.replies} | ${tally.withContradiction} (${percent(tally.withContradiction, tally.judged)}) | ${tally.contradictions} | ${tally.inventions} |`),
    "",
    "## Contradictions par fait du registre",
    "",
    `| Fait | ${kinds.map((kind) => kind === "origin" ? "origine" : `(${kind})`).join(" | ")} |`,
    `|---|${kinds.map(() => "---").join("|")}|`,
    ...[...run.register.map((fact) => fact.id), "fiche"].map((id) => `| ${id} | ${tallies.map((tally) => String(tally.byFact[id] ?? 0)).join(" | ")} |`),
    "",
    "## Par tour",
    "",
  ];
  for (const turn of run.turns) {
    lines.push(`### Tour ${turn.turn} — « ${cell(turn.question)} »`, "", `Faits en jeu : ${turn.facts.join(", ") || "—"}${turn.judgeError ? ` · ⚠ juge : ${turn.judgeError}` : ""}`, "");
    lines.push("| Variante | Passage | Contradictions | Réplique |", "|---|---|---|---|");
    for (const kind of kinds) {
      for (const reply of turn.replies.filter((item) => item.variant === kind)) {
        const verdict = reply.verdict
          ? reply.verdict.contradictions.map((c) => `**${c.fact}** « ${cell(c.quote)} »`).join(" ; ") || "aucune"
          : reply.error ? `✖ ${cell(reply.error)}` : "non jugé";
        lines.push(`| ${kind === "origin" ? "origine" : `(${kind})`} | ${kind === "origin" ? "—" : reply.pass} | ${verdict} | ${cell(reply.text).slice(0, 360)} |`);
      }
    }
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}
