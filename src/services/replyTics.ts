import type { ConversationMessage } from "@/types";
import { isWrittenCharacter, type WrittenCharacter } from "@/services/characterSettings";
import { projectDeliveredConversation } from "./responseDelivery";

/**
 * Bible des réponses — outil de mesure des tics, lot 1 (28 November).
 *
 * Pure word-based detection of the "AI-sounding" habits of Max and Emma, with the
 * rules of `docs/bible_reponses_matiere.md` (section « Méthode de comptage »). It
 * counts formulas, not a tone: it can count wrongly (« je ne peux pas » said
 * rightly) and miss a variant. Every report must say so and give the version.
 *
 * Bump `REPLY_TICS_VERSION` whenever a rule changes: two measures only compare
 * when they share a version.
 */
export const REPLY_TICS_VERSION = "2026-11-28.1";

export const REPLY_TIC_KEYS = [
  "aveu_fin",
  "gabarit",
  "suspension",
  "recitation",
  "approbation",
  "repetition",
  "emotion",
  "reformulation",
  "accuse",
  "prudence",
  "meta",
  "relance",
] as const;
export type ReplyTicKey = (typeof REPLY_TIC_KEYS)[number];

export const REPLY_TIC_LABELS: Record<ReplyTicKey, string> = {
  aveu_fin: "Aveu d'impuissance en fin",
  gabarit: "Gabarit d'accroche « Et… je ne sais pas »",
  suspension: "Points de suspension",
  recitation: "Récitation du canon",
  approbation: "Approbation en tête",
  repetition: "Répétition dans l'appel",
  emotion: "Émotion nommée",
  reformulation: "Reformulation",
  accuse: "Accusé de réception",
  prudence: "Prudence affichée",
  meta: "Méta",
  relance: "Relance réflexe",
};

/** Lower case, typographic apostrophes folded, accents removed, spaces collapsed. */
export function normalizeTicText(value: string): string {
  return value
    .replace(/[’‘ʼ`´]/g, "'")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sentences cut on `.`, `!`, `?` and `…` (a run of marks is one cut), marks kept. */
export function splitTicSentences(text: string): string[] {
  const parts = text.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [];
  return parts.map((part) => part.trim()).filter((part) => /[\p{L}\p{N}]/u.test(part));
}

/** Letter runs (« l'abri » gives « l », « abri »): content words and question overlap. */
const words = (normalized: string) => normalized.split(/[^a-z0-9]+/).filter(Boolean);
/** Written words (« j'ai » is one word): length and repeated runs. */
export const spokenWords = (normalized: string) => normalized.split(" ")
  .map((word) => word.replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "")).filter((word) => /[a-z0-9]/.test(word));

// --------------------------------------------------------------- rules

/** Admission of helplessness (normalized text). */
const AVEU = new RegExp([
  "je ne sais (?:(?:toujours|meme) )?(?:pas|plus)\\b",
  "je sais pas\\b",
  "je n'arrive (?:(?:toujours|meme) )?(?:pas|plus)\\b",
  "je n'ai (?:pas|jamais) (?:su|pu|reussi|ose)\\b",
  "je n'ai pas (?:les mots|la force|le courage)\\b",
  "je ne peux (?:(?:toujours|meme) )?(?:pas|plus)\\b",
  "je ne trouve (?:(?:toujours|meme) )?(?:pas|plus)\\b",
  "je ne comprends pas\\b",
].join("|"));

const GABARIT_START = /^(?:et|mais|maintenant|depuis)\b/;
const APPROBATION_START = /^(?:oui|ouais|si|tu as raison|c'est juste|exactement|c'est vrai|absolument|bien sur|effectivement|en effet)\b/;
const ACCUSE_START = /^(?:je comprends|je vois|je t'entends|je vous entends|d'accord|ok|okay|je sais)\b/;
const REFORMULATION_START = /^(?:(?:je comprends|je vois|d'accord|oui|ok)\s*[:,]?\s*)?(?:tu me demandes|vous me demandez|tu parles d|vous parlez d|si je comprends|si je te comprends|je parle d|tu veux savoir|vous voulez savoir)/;
const ADDRESS = /\b(?:tu|toi|te|t'|ton|ta|tes|vous|votre|vos)(?:\b|(?=[a-z]))/;
const EMOTION = new RegExp([
  "je ressens\\b",
  "je me sens\\b",
  "j'ai (?:si |tellement |tres )?(?:peur|honte|mal)\\b",
  "je suis (?:si |tellement |tres )?(?:perdue?|terrifiee?|desesperee?)\\b",
  // « ça me ronge », « cette incertitude me ronge », « ce qui me déchire »: any subject.
  "\\bme (?:broie|ronge|detruit|dechire|hante|terrifie|donne le vertige)\\b",
].join("|"));
const META = /\b(?:test|tester|une ia|intelligence artificielle|un programme|un robot|personnage|un film|cette conversation|je te reponds|en direct|phrases propres)\b/;
const PRUDENCE = new RegExp([
  "je ne veux pas (?:l'|le |la |les )?(?:inventer|transformer|affirmer)",
  "sans inventer",
  "je n'y etais pas",
  "je ne sais pas exactement",
  "je ne peux pas (?:te |vous )?dire precisement",
].join("|"));

/** Story landmarks (normalized prefixes or words); a reply reciting 3+ absent from the question. */
export const CANON_MARKERS: Array<{ key: string; pattern: RegExp }> = [
  { key: "contaminé·e", pattern: /\bcontamin/ },
  { key: "Mona", pattern: /\bmona\b/ },
  { key: "camp", pattern: /\bcamps?\b/ },
  { key: "fusil", pattern: /\bfusils?\b/ },
  { key: "Peter", pattern: /\bpeter\b/ },
  { key: "Lise", pattern: /\blise\b/ },
  { key: "chalet", pattern: /\bchalets?\b/ },
  { key: "abri", pattern: /\babris?\b/ },
  { key: "Léo", pattern: /\bleo\b/ },
  { key: "transformation", pattern: /\btransformations?\b/ },
  { key: "police", pattern: /\bpolice\b/ },
  { key: "ligoté", pattern: /\bligot/ },
  { key: "Anne", pattern: /\banne\b/ },
  { key: "Ava", pattern: /\bava\b/ },
];

/** Function words and very common verbs left out of the "content words" of a question. */
const STOPWORDS = new Set(`
a ai aie aient aies ait as au aux avec avez avais avait avoir avons ben bon c ca ce ceci cela celle celui ces cet cette ceux chez ci comme comment d dans de des deja depuis donc dont du elle elles en encore es est et etais etait etes etre eu eux fait faire fais fait j je juste l la le les leur leurs lui m ma mais me meme mes moi mon n ne ni non nos notre nous o on ont ou oui ouais par pas peu peut peux plus pour pourquoi qu quand que quel quelle quelles quels qui quoi s sa sais sait sans se ses si sien son sont sur t ta te tes toi ton tous tout toute toutes tres tu un une va vais vas vers voila vont vos votre vous vu y alors aussi bien dit dire est-ce estce parce puis rien tellement trop vraiment ici la-bas maintenant aujourd hui hier
`.trim().split(/\s+/));

/** First run of `size` question words (with a content word) found as is in `said`. */
function sharedRun(asked: string[], said: string[], size: number): string | null {
  const haystack = ` ${said.join(" ")} `;
  for (let index = 0; index + size <= asked.length; index += 1) {
    const run = asked.slice(index, index + size);
    if (run.some((word) => word.length > 2 && !STOPWORDS.has(word)) && haystack.includes(` ${run.join(" ")} `)) return run.join(" ");
  }
  return null;
}

function contentWords(normalized: string): string[] {
  return [...new Set(words(normalized).filter((word) => word.length > 2 && !STOPWORDS.has(word)))];
}

/** Admission formulas removed before looking for repeated 5-word runs. */
const AVEU_GLOBAL = new RegExp(AVEU.source, "g");

export function ngrams(text: string, size: number): Set<string> {
  const out = new Set<string>();
  // "|" marks a removed formula: no run crosses it.
  const runs = normalizeTicText(text).replace(AVEU_GLOBAL, " | ").split("|").map((run) => spokenWords(run));
  for (const run of runs) {
    for (let index = 0; index + size <= run.length; index += 1) out.add(run.slice(index, index + size).join(" "));
  }
  return out;
}

export interface ReplyTicInput {
  /** The reply as heard. */
  text: string;
  /** What the player said since the previous character line. */
  question: string;
  /** Earlier replies of the same call (heard text, openings excluded). */
  previousReplies: string[];
}

export interface ReplyTicDetection {
  tics: ReplyTicKey[];
  /** Short excerpt that triggered each tic, for reading the report. */
  evidence: Partial<Record<ReplyTicKey, string>>;
}

export function detectReplyTics(input: ReplyTicInput): ReplyTicDetection {
  const sentences = splitTicSentences(input.text);
  const first = normalizeTicText(sentences[0] ?? "");
  const lastRaw = sentences.at(-1) ?? "";
  const last = normalizeTicText(lastRaw);
  const whole = normalizeTicText(input.text);
  const question = normalizeTicText(input.question);
  const evidence: Partial<Record<ReplyTicKey, string>> = {};
  const mark = (key: ReplyTicKey, excerpt: string) => { evidence[key] = excerpt.slice(0, 120); };

  const aveu = last.match(AVEU);
  if (aveu) {
    mark("aveu_fin", aveu[0]);
    if (GABARIT_START.test(last)) mark("gabarit", last);
  }
  const approbation = first.match(APPROBATION_START);
  if (approbation) mark("approbation", approbation[0]);
  const accuse = first.match(ACCUSE_START);
  if (accuse) mark("accuse", accuse[0]);

  const reformulationStart = first.match(REFORMULATION_START);
  if (reformulationStart) mark("reformulation", reformulationStart[0]);
  else {
    const asked = contentWords(question);
    const said = words(first);
    const saidSet = new Set(said);
    const shared = asked.filter((word) => saidSet.has(word));
    if (asked.length >= 3 && shared.length / asked.length >= 0.6) mark("reformulation", shared.join(" "));
    else if (said.length <= 12) {
      // A short first sentence that takes back 3 words in a row of the question (« … depuis le retour »).
      const run = sharedRun(words(question), said, 3);
      if (run) mark("reformulation", run);
    }
  }

  if (lastRaw.trim().endsWith("?") && ADDRESS.test(last)) mark("relance", last);
  if (/…|\.\.\./.test(input.text)) mark("suspension", "…");
  const emotion = whole.match(EMOTION);
  if (emotion) mark("emotion", emotion[0]);
  const meta = whole.match(META);
  if (meta) mark("meta", meta[0]);
  const prudence = whole.match(PRUDENCE);
  if (prudence) mark("prudence", prudence[0]);

  const recited = CANON_MARKERS.filter((marker) => marker.pattern.test(whole) && !marker.pattern.test(question)).map((marker) => marker.key);
  if (recited.length >= 3) mark("recitation", recited.join(", "));

  if (input.previousReplies.length) {
    const before = new Set<string>();
    for (const reply of input.previousReplies) for (const gram of ngrams(reply, 5)) before.add(gram);
    const repeated = [...ngrams(input.text, 5)].find((gram) => before.has(gram));
    if (repeated) mark("repetition", repeated);
  }

  return { tics: REPLY_TIC_KEYS.filter((key) => key in evidence), evidence };
}

// ------------------------------------------------- call moment and question type

export type CallMoment = "1-2" | "3-6" | "7+";
export const CALL_MOMENTS: CallMoment[] = ["1-2", "3-6", "7+"];
export const callMomentOf = (turn: number): CallMoment => (turn <= 2 ? "1-2" : turn <= 6 ? "3-6" : "7+");

export const QUESTION_TYPES = ["ouverte", "remarque", "etat", "fermee", "passage", "verification"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  ouverte: "Question ouverte",
  remarque: "Simple remarque ou relance",
  etat: "État intérieur",
  fermee: "Question fermée",
  passage: "Demande de passage",
  verification: "Vérification ou contradiction",
};

/** Word-based, approximate: first matching family wins, in this order. */
export function classifyQuestion(raw: string): QuestionType {
  const q = normalizeTicText(raw);
  if (/\b(?:(?:me|nous) (?:la |le )?passer|passe[rz]?-moi|me (?:la|le) passe[rz]?|passer (?:emma|max)|parler (?:a|avec) (?:emma|max))/.test(q)) return "passage";
  if (/\b(?:comment (?:tu te sens|vous vous sentez|tu vas|vous allez|ca va|tu vis|vous vivez)|tu te sens|vous vous sentez|tes emotions|tu as peur|t'effraie|ca va)\b/.test(q)) return "etat";
  if (/\b(?:contradictoire|pourtant|tu (?:as|viens de) dit|tu m'as dit|dans le rapport|c'est faux|tu mens|c'est toi qui|confus)\b|,? non\s*\??$/.test(q)) return "verification";
  if (/\b(?:racont|expliqu|qu'est-ce|que s'est)|\b(?:pourquoi|comment|quoi|quel|quelle|quels|quelles|quand|combien|a qui|de qui|qui est)\b/.test(q)) return "ouverte";
  if (/\b(?:est-ce que|est ce que)\b/.test(q) || q.endsWith("?")) return "fermee";
  return "remarque";
}

// --------------------------------------------------------- call extraction

export interface CallLine {
  character: WrittenCharacter;
  /** Player messages heard so far in the call (1 = first question), as in `turnReplay`; 0 for an opening. */
  turn: number;
  kind: "reply" | "opening";
  /** Player words since the previous character line (empty for most openings). */
  question: string;
  text: string;
  timestamp: number;
}

/**
 * Heard lines of one call. A reply answers a player message; an opening is a
 * character line with no player message before it, or one that starts a call
 * (`callStart`): openings come from fixed lists of the code and are counted apart.
 */
export function extractCallLines(log: ConversationMessage[]): CallLine[] {
  const heard = projectDeliveredConversation(Array.isArray(log) ? log : []);
  const lines: CallLine[] = [];
  let pending: string[] = [];
  let turn = 0;
  for (const message of heard) {
    if (message.role === "user") {
      turn += 1;
      if (message.content.trim()) pending.push(message.content.trim());
      continue;
    }
    // The measures compare Max and Emma only.
    if (!isWrittenCharacter(message.role)) { pending = []; continue; }
    const opening = !pending.length || Boolean(message.callStart);
    lines.push({
      character: message.role,
      turn: opening ? 0 : turn,
      kind: opening ? "opening" : "reply",
      question: pending.join(" "),
      text: message.content,
      timestamp: message.timestamp,
    });
    pending = [];
  }
  return lines;
}

export interface MeasuredLine extends CallLine {
  env: string;
  session: string;
  /** Sheet level played, when known (see `eval:tics`). */
  sheetLevel?: string | null;
  sheetLevelCertain?: boolean;
  questionType: QuestionType;
  moment: CallMoment | null;
  tics: ReplyTicKey[];
  evidence: Partial<Record<ReplyTicKey, string>>;
}

/** Detects the tics of every line of one call (repetition looks at earlier replies only). */
export function measureCallLines(
  lines: CallLine[],
  meta: { env: string; session: string; sheetLevelFor?: (character: WrittenCharacter) => { level: string | null; certain: boolean } },
): MeasuredLine[] {
  const previous: string[] = [];
  return lines.map((line) => {
    const detection = detectReplyTics({ text: line.text, question: line.question, previousReplies: [...previous] });
    if (line.kind === "reply") previous.push(line.text);
    const sheet = meta.sheetLevelFor?.(line.character);
    return {
      ...line,
      env: meta.env,
      session: meta.session,
      ...(sheet ? { sheetLevel: sheet.level, sheetLevelCertain: sheet.certain } : {}),
      questionType: classifyQuestion(line.question),
      moment: line.kind === "reply" ? callMomentOf(line.turn) : null,
      tics: detection.tics,
      evidence: detection.evidence,
    };
  });
}

// ------------------------------------------------------------- sheet level

/** Facts of the sheet level history: PR #321 created the setting, PR #327 made « Fiche entière » the default. */
export const SHEET_SETTING_CREATED_AT = Date.parse("2026-11-28T16:31:25Z");
export const SHEET_DEFAULT_FULL_AT = Date.parse("2026-11-28T20:57:41Z");

/** `admin_settings` row of `ava_character_sheet_compression` (only its last value is known). */
export interface SheetSettingRow { environment_id: string; value: unknown; updated_at: string }

/**
 * Sheet level a character most likely played in a call that started at
 * `startedAt`: the saved setting when it predates the call, else the default of
 * that time. Uncertain when the setting changed after the call (its value then is
 * unknown) or when the call relies on the « Fiche entière » default (Lovable sync).
 */
export function attributeSheetLevel(rows: SheetSettingRow[], env: string, character: WrittenCharacter, startedAt: number): { level: string; certain: boolean; reason: string } {
  if (startedAt < SHEET_SETTING_CREATED_AT) return { level: "current", certain: true, reason: "avant le réglage (#321)" };
  const defaultLevel = startedAt < SHEET_DEFAULT_FULL_AT ? "current" : "full";
  const row = rows.find((item) => item.environment_id === env) ?? rows.find((item) => item.environment_id === "prod");
  const saved = row ? (row.value as { byCharacter?: Record<string, string> } | null)?.byCharacter?.[character] : undefined;
  if (row && Date.parse(row.updated_at) > startedAt) {
    return { level: defaultLevel, certain: false, reason: `réglage modifié après l'appel (${row.updated_at.slice(0, 16)}) : valeur d'alors inconnue, défaut supposé` };
  }
  if (saved) return { level: saved, certain: true, reason: `réglage enregistré (${row!.updated_at.slice(0, 16)})` };
  return startedAt < SHEET_DEFAULT_FULL_AT
    ? { level: "current", certain: true, reason: "défaut d'alors (Actuel)" }
    : { level: "full", certain: false, reason: "défaut « Fiche entière » (#327), selon la synchronisation Lovable" };
}

// --------------------------------------------------------------- aggregate

export interface TicCount { count: number; total: number }
export interface TicsGroup { total: number; tics: Record<ReplyTicKey, number> }
export interface TicsSummary {
  version: string;
  calls: number;
  replies: Record<WrittenCharacter, TicsGroup>;
  /** Both characters together (repetition is read here in the matière). */
  all: TicsGroup;
  openings: Record<WrittenCharacter, TicsGroup>;
  byMoment: Record<CallMoment, TicsGroup>;
  byQuestionType: Record<QuestionType, TicsGroup>;
  medianWords: Record<WrittenCharacter, number>;
}

const emptyGroup = (): TicsGroup => ({ total: 0, tics: Object.fromEntries(REPLY_TIC_KEYS.map((key) => [key, 0])) as Record<ReplyTicKey, number> });
const add = (group: TicsGroup, line: MeasuredLine) => {
  group.total += 1;
  for (const tic of line.tics) group.tics[tic] += 1;
};

export function aggregateTics(lines: MeasuredLine[]): TicsSummary {
  const summary: TicsSummary = {
    version: REPLY_TICS_VERSION,
    calls: new Set(lines.filter((line) => line.kind === "reply").map((line) => `${line.env}/${line.session}`)).size,
    replies: { max: emptyGroup(), emma: emptyGroup() },
    all: emptyGroup(),
    openings: { max: emptyGroup(), emma: emptyGroup() },
    byMoment: { "1-2": emptyGroup(), "3-6": emptyGroup(), "7+": emptyGroup() },
    byQuestionType: Object.fromEntries(QUESTION_TYPES.map((type) => [type, emptyGroup()])) as Record<QuestionType, TicsGroup>,
    medianWords: { max: 0, emma: 0 },
  };
  for (const line of lines) {
    if (line.kind === "opening") { add(summary.openings[line.character], line); continue; }
    add(summary.replies[line.character], line);
    add(summary.all, line);
    if (line.moment) add(summary.byMoment[line.moment], line);
    add(summary.byQuestionType[line.questionType], line);
  }
  for (const character of ["max", "emma"] as const) {
    const counts = lines.filter((line) => line.kind === "reply" && line.character === character)
      .map((line) => spokenWords(normalizeTicText(line.text)).length).sort((a, b) => a - b);
    summary.medianWords[character] = counts.length ? counts[Math.floor((counts.length - 1) / 2)] : 0;
  }
  return summary;
}

// ---------------------------------------------------------------- compare

export interface TicComparisonRow {
  scope: WrittenCharacter | "all";
  tic: ReplyTicKey;
  before: TicCount;
  after: TicCount;
  /** Difference in replies, scaled to the smaller side when totals differ. */
  delta: number;
  noise: boolean;
}

/** Below this many replies of difference (on the smaller side), a change is noise. */
export const TIC_NOISE_REPLIES = 3;

export function compareTicsSummaries(before: TicsSummary, after: TicsSummary): { rows: TicComparisonRow[]; versionMismatch: boolean } {
  const rows: TicComparisonRow[] = [];
  const scopes: Array<[WrittenCharacter | "all", TicsGroup, TicsGroup]> = [
    ["max", before.replies.max, after.replies.max],
    ["emma", before.replies.emma, after.replies.emma],
    ["all", before.all, after.all],
  ];
  for (const [scope, a, b] of scopes) {
    if (!a.total && !b.total) continue;
    for (const tic of REPLY_TIC_KEYS) {
      if (scope === "all" && tic !== "repetition") continue;
      const base = Math.min(a.total || b.total, b.total || a.total);
      const rate = (group: TicsGroup) => (group.total ? group.tics[tic] / group.total : 0);
      const delta = Math.round((rate(b) - rate(a)) * base * 10) / 10;
      rows.push({
        scope, tic,
        before: { count: a.tics[tic], total: a.total },
        after: { count: b.tics[tic], total: b.total },
        delta,
        noise: Math.abs(delta) < TIC_NOISE_REPLIES,
      });
    }
  }
  return { rows, versionMismatch: before.version !== after.version };
}

// ----------------------------------------------------------------- report

const pct = (count: number, total: number) => (total ? `${Math.round((count / total) * 100)} %` : "–");
const cell = (count: number, total: number) => `${count} (${pct(count, total)})`;

export interface TicsReportInput {
  title: string;
  date: string;
  mode: "appels" | "controle";
  corpus: string[];
  sheetLevels: string[];
  costUsd: number | null;
  summary: TicsSummary;
  comparison?: { label: string; rows: TicComparisonRow[]; versionMismatch: boolean } | null;
  notes?: string[];
  examples?: MeasuredLine[];
}

export function formatTicsReport(input: TicsReportInput): string {
  const { summary } = input;
  const max = summary.replies.max;
  const emma = summary.replies.emma;
  const out: string[] = [
    `# ${input.title}`,
    "",
    `- Date : ${input.date} · mode : ${input.mode} · règles \`${summary.version}\` (src/services/replyTics.ts).`,
    "- **Repérage par mots, approximatif** : il compte des formules, pas un ton ; il peut compter à tort (« je ne peux pas » dit avec justesse) et manquer une variante.",
    ...input.corpus.map((line) => `- ${line}`),
    `- Niveau de fiche : ${input.sheetLevels.join(" ; ") || "inconnu"}.`,
    `- Coût : ${input.costUsd === null ? "aucun appel au modèle" : `${input.costUsd.toFixed(4)} $`}.`,
    "",
    `## Répliques (Max ${max.total}, Emma ${emma.total}, ${summary.calls} appels)`,
    "",
    "| Tic | Max | Emma |",
    "|---|---|---|",
    ...REPLY_TIC_KEYS.map((tic) => `| ${REPLY_TIC_LABELS[tic]} | ${cell(max.tics[tic], max.total)} | ${cell(emma.tics[tic], emma.total)} |`),
    "",
    `Répétition dans l'appel, deux personnages réunis : ${cell(summary.all.tics.repetition, summary.all.total)}. Longueur médiane : ${summary.medianWords.max} mots (Max), ${summary.medianWords.emma} (Emma).`,
    "",
    "### Selon le moment de l'appel",
    "",
    `| Tic | ${CALL_MOMENTS.map((moment) => `Tours ${moment} (${summary.byMoment[moment].total})`).join(" | ")} |`,
    `|---|${CALL_MOMENTS.map(() => "---").join("|")}|`,
    ...(["aveu_fin", "approbation", "recitation", "accuse", "reformulation"] as ReplyTicKey[]).map((tic) =>
      `| ${REPLY_TIC_LABELS[tic]} | ${CALL_MOMENTS.map((moment) => pct(summary.byMoment[moment].tics[tic], summary.byMoment[moment].total)).join(" | ")} |`),
    "",
    "### Selon le type de question (classement approximatif)",
    "",
    "| Type | Répliques | Aveu en fin | Approbation | Émotion | Récitation |",
    "|---|---|---|---|---|---|",
    ...QUESTION_TYPES.map((type) => {
      const group = summary.byQuestionType[type];
      return `| ${QUESTION_TYPE_LABELS[type]} | ${group.total} | ${pct(group.tics.aveu_fin, group.total)} | ${pct(group.tics.approbation, group.total)} | ${pct(group.tics.emotion, group.total)} | ${pct(group.tics.recitation, group.total)} |`;
    }),
    "",
    `## Ouvertures, à part (Max ${summary.openings.max.total}, Emma ${summary.openings.emma.total})`,
    "",
    "Tirées des listes fixes du code (`characterConversationContinuity.ts`), pas du modèle.",
    "",
    ...(summary.openings.max.total + summary.openings.emma.total === 0
      ? ["Aucune ouverture dans ce corpus (le mode contrôle ne rejoue que des répliques)."]
      : [
          "| Tic | Max | Emma |",
          "|---|---|---|",
          ...REPLY_TIC_KEYS.filter((tic) => summary.openings.max.tics[tic] || summary.openings.emma.tics[tic])
            .map((tic) => `| ${REPLY_TIC_LABELS[tic]} | ${cell(summary.openings.max.tics[tic], summary.openings.max.total)} | ${cell(summary.openings.emma.tics[tic], summary.openings.emma.total)} |`),
        ]),
  ];
  if (input.comparison) {
    out.push("", `## Comparaison avec ${input.comparison.label}`, "");
    if (input.comparison.versionMismatch) out.push("**Attention : versions des règles différentes, comparaison non valable.**", "");
    out.push(
      `Écart en répliques (ramené au plus petit corpus) ; moins de ${TIC_NOISE_REPLIES} répliques = bruit.`,
      "",
      "| Tic | Portée | Avant | Après | Écart | Lecture |",
      "|---|---|---|---|---|---|",
      ...input.comparison.rows.map((row) => `| ${REPLY_TIC_LABELS[row.tic]} | ${row.scope === "all" ? "les deux" : row.scope === "max" ? "Max" : "Emma"} | ${cell(row.before.count, row.before.total)} | ${cell(row.after.count, row.after.total)} | ${row.delta > 0 ? "+" : ""}${row.delta} | ${row.noise ? "bruit" : row.delta < 0 ? "**baisse**" : "**hausse**"} |`),
    );
  }
  if (input.notes?.length) out.push("", "## Notes", "", ...input.notes.map((note) => `- ${note}`));
  if (input.examples?.length) {
    out.push("", "## Répliques jouées", "");
    for (const line of input.examples) {
      out.push(`- **${line.character === "max" ? "Max" : "Emma"}** (\`${line.session.slice(0, 8)}\`, tour ${line.turn}) — « ${line.question.slice(0, 160)} » → « ${line.text.replace(/\s+/g, " ").slice(0, 400)} » · tics : ${line.tics.map((tic) => REPLY_TIC_LABELS[tic]).join(", ") || "aucun"}`);
    }
  }
  return `${out.join("\n")}\n`;
}
