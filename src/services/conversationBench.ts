/**
 * S1 lot 2 — conversation bench: fixed scenarios, automatic measures, judge.
 *
 * A scenario is one real sandbox turn frozen as data (scripts/eval-judge/benchScenarios.json):
 * every input the lot 1 replay rebuilds (`callReplay.ts`), the souvenir texts sent,
 * the published configuration, the original reply and what is expected of it.
 * The bench replays each scenario several times with the code under test,
 * measures every reply without a model, has it scored by a short written grid,
 * and compares two runs (two SHAs or two settings) with the noise of the passes.
 *
 * Pure module: the replay and the network calls live in
 * scripts/eval-judge/conversationBench.ts. Plan: docs/plan_banc_conversation.md.
 */
import { measureReply, type ReplayTurnInput, type ReplyMeasure } from "@/services/callReplay";
import { projectDeliveredConversation } from "@/services/responseDelivery";
import type { ConversationMessage, ExperienceDirectorConfig, GmInjectedToCharacter } from "@/types";
import type { ConversationMemoryV1 } from "@/types/conversationMemory";
import { isWrittenCharacter, type WrittenCharacter } from "@/services/characterSettings";

export const CONVERSATION_BENCH_VERSION = "2026-12-07.1";

export const BENCH_KINDS = [
  "debut_appel",
  "recit_demande",
  "suite_recit",
  "question_directe",
  "morts_hier",
  "transcription_ratee",
  "rappel",
  "adieu",
  "relance_courte",
] as const;
export type BenchKind = typeof BENCH_KINDS[number];

export const BENCH_KIND_LABELS: Record<BenchKind, string> = {
  debut_appel: "Début d'appel",
  recit_demande: "Récit demandé",
  suite_recit: "Suite du récit",
  question_directe: "Question directe",
  morts_hier: "Morts d'hier",
  transcription_ratee: "Transcription ratée",
  rappel: "Rappel",
  adieu: "Adieu",
  relance_courte: "Relance courte",
};

export interface BenchSouvenir {
  id: string;
  /** Souvenir code (« J-1.11 ») or the first words of the text. */
  label: string;
  content: string;
  source_table: string | null;
  source_id: string | null;
  character_id: string | null;
}

export interface BenchExpectation {
  /** What a good reply does, in one or two sentences (read by the judge and by people). */
  note: string;
  /** Ordered markers of a told sequence: the reply should keep their order when it says several. */
  chronology?: string[];
  /** Upper bound of words, when the scenario is about length (a goodbye, a short follow-up). */
  maxWords?: number;
}

/** One frozen turn. Everything the character received, nothing personal outside the sandboxes. */
export interface BenchScenario {
  id: string;
  kind: BenchKind;
  character: WrittenCharacter;
  source: { env: string; session: string; turn: number; startedAt: string };
  expect: BenchExpectation;
  userMessage: string;
  /** Call log before the player's sentence, for this character, without the latency traces. */
  history: ConversationMessage[];
  original: { generated: string; heard: string; status: string | null };
  souvenirs: BenchSouvenir[] | null;
  injected: GmInjectedToCharacter;
  characterStateUsed: Record<string, number> | null;
  memory: ConversationMemoryV1;
  recentSpeechStates: Array<string | null>;
  timeElapsedSeconds: number;
  /** Key of the published configuration in `BenchFile.configs`. */
  directorVersionId: string | null;
  summary: { summary: string; lastTurn: number } | null;
  session: {
    hasSeenFilm: string | null;
    userPostureRaw: string | null;
    promptVersion: string | null;
    speechRuntime: { rugosite?: number; settings_version?: string; environment_id?: string; state_profile?: unknown } | null;
  };
  /** Input statuses of the lot 1 replay, kept as they were at extraction. */
  notes: ReplayTurnInput["notes"];
}

export interface BenchFile {
  description: string;
  version: string;
  configs: Record<string, ExperienceDirectorConfig>;
  scenarios: BenchScenario[];
}

const HISTORY_KEYS = ["role", "content", "timestamp", "delivery", "spokenWith", "callStart", "callClose", "callTransfer"] as const;

/** History without the latency traces, validation and labels (what the orchestrator does not read). */
export function stripHistory(history: ConversationMessage[]): ConversationMessage[] {
  return history.map((message) => {
    const kept: Record<string, unknown> = {};
    for (const key of HISTORY_KEYS) if (message[key] !== undefined) kept[key] = message[key];
    return kept as unknown as ConversationMessage;
  });
}

export function scenarioFromReplayTurn(input: {
  turn: ReplayTurnInput;
  id: string;
  kind: BenchKind;
  expect: BenchExpectation;
  env: string;
  session: string;
  souvenirs: BenchSouvenir[] | null;
  sessionMeta: BenchScenario["session"];
}): BenchScenario {
  const { turn } = input;
  if (!isWrittenCharacter(turn.character)) throw new Error(`Banc : scénarios de Max et d'Emma seulement (${turn.character})`);
  return {
    id: input.id,
    kind: input.kind,
    character: turn.character,
    source: { env: input.env, session: input.session, turn: turn.turn, startedAt: new Date(turn.startedAt).toISOString() },
    expect: input.expect,
    userMessage: turn.userMessage,
    history: stripHistory(turn.history),
    original: turn.original,
    souvenirs: input.souvenirs,
    injected: turn.injected,
    characterStateUsed: turn.characterStateUsed,
    memory: turn.memory,
    recentSpeechStates: turn.recentSpeechStates,
    timeElapsedSeconds: turn.timeElapsedSeconds,
    directorVersionId: turn.director?.versionId ?? null,
    summary: turn.summary,
    session: input.sessionMeta,
    notes: turn.notes,
  };
}

/** Checks a scenario file before a paid run: unknown kinds, missing configurations, duplicate ids. */
export function validateBenchFile(file: BenchFile): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const scenario of file.scenarios) {
    if (seen.has(scenario.id)) errors.push(`${scenario.id} : identifiant en double`);
    seen.add(scenario.id);
    if (!BENCH_KINDS.includes(scenario.kind)) errors.push(`${scenario.id} : catégorie inconnue ${scenario.kind}`);
    if (scenario.character !== "max" && scenario.character !== "emma") errors.push(`${scenario.id} : personnage ${scenario.character}`);
    if (!scenario.userMessage.trim()) errors.push(`${scenario.id} : phrase du joueur vide`);
    if (!scenario.expect?.note?.trim()) errors.push(`${scenario.id} : attente non écrite`);
    if (scenario.directorVersionId && !file.configs[scenario.directorVersionId]) errors.push(`${scenario.id} : configuration ${scenario.directorVersionId} absente`);
  }
  return errors;
}

// ------------------------------------------------------------------ measures

const comparable = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[’']/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

const STOP_WORDS = new Set(("alors aussi avant avec avoir cette celle celui comme dans depuis elle elles encore etait etaient "
  + "etre fait faire leur leurs mais meme nous notre parce pendant plus pour quand quelque sans sont tout toute tous "
  + "toutes votre vous avait avais avons apres entre deja juste rien chez lui moi toi quoi dont ainsi")
  .split(" "));

/** Content words (five letters or more, not a function word), in text order. */
function contentWords(text: string): string[] {
  return comparable(text).split(" ").filter((word) => word.length >= 5 && !STOP_WORDS.has(word));
}

function bigrams(words: string[]): Set<string> {
  const out = new Set<string>();
  for (let index = 1; index < words.length; index += 1) out.add(`${words[index - 1]} ${words[index]}`);
  return out;
}

/** Pairs of content words the reply shares with a souvenir: two or more mean the reply tells that souvenir. */
export const SOUVENIR_USE_MIN_BIGRAMS = 2;

export function souvenirOverlap(reply: string, souvenir: string): number {
  const own = bigrams(contentWords(souvenir));
  let shared = 0;
  for (const pair of bigrams(contentWords(reply))) if (own.has(pair)) shared += 1;
  return shared;
}

/**
 * Where a reply starts telling a souvenir: index, in the reply's content words, of the first pair it shares with
 * the souvenir (null when it shares fewer than `SOUVENIR_USE_MIN_BIGRAMS`). Orders the souvenirs a reply tells.
 */
export function souvenirStartInReply(reply: string, souvenir: string): number | null {
  if (souvenirOverlap(reply, souvenir) < SOUVENIR_USE_MIN_BIGRAMS) return null;
  const own = bigrams(contentWords(souvenir));
  const words = contentWords(reply);
  for (let index = 1; index < words.length; index += 1) if (own.has(`${words[index - 1]} ${words[index]}`)) return index - 1;
  return null;
}

const FRENCH = new Set("le la les des un une et est que qui pas je tu il elle on nous vous ce ça c dans pour avec sur mais ne n j l d qu suis était".split(" "));
const ENGLISH = new Set("the and is are was you i it that to of in not with this what my me".split(" "));
const GERMAN = new Set("der die das und ist ich du nicht ein eine mit zu es wir sie auf mich dich".split(" "));

export type BenchLanguage = "français" | "anglais" | "allemand" | "?";

/** Language by function words, and characters outside the Latin alphabet. */
export function detectLanguage(text: string): { language: BenchLanguage; nonLatin: string[] } {
  const words = text.toLowerCase().replace(/[’']/g, " ").split(/[^\p{L}]+/u).filter(Boolean);
  const score = { français: 0, anglais: 0, allemand: 0 };
  for (const word of words) {
    if (FRENCH.has(word)) score.français += 1;
    if (ENGLISH.has(word)) score.anglais += 1;
    if (GERMAN.has(word)) score.allemand += 1;
  }
  const best = (Object.entries(score) as Array<[BenchLanguage, number]>).sort((a, b) => b[1] - a[1])[0];
  const nonLatin = [...new Set(text.match(/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/gu) ?? [])];
  return { language: best[1] >= 2 ? best[0] : "?", nonLatin };
}

/** Order of the expected markers the reply says (null when the scenario has none or the reply says fewer than two). */
export function checkChronology(text: string, markers: string[] | undefined): { found: string[]; inOrder: boolean } | null {
  if (!markers?.length) return null;
  const haystack = ` ${comparable(text)} `;
  const positions = markers
    .map((marker) => ({ marker, at: haystack.indexOf(` ${comparable(marker)}`) }))
    .filter((item) => item.at >= 0);
  if (positions.length < 2) return { found: positions.map((item) => item.marker), inOrder: true };
  const inOrder = positions.every((item, index) => index === 0 || item.at > positions[index - 1].at);
  return { found: positions.map((item) => item.marker), inOrder };
}

export interface BenchMeasure extends ReplyMeasure {
  /** Souvenirs this reply tells (shared pairs of content words). */
  souvenirsUsed: string[];
  /** Souvenirs this reply tells that an earlier heard reply of the call already told. */
  souvenirsRepeated: string[];
  chronology: { found: string[]; inOrder: boolean } | null;
  language: BenchLanguage;
  nonLatin: string[];
  overLength: boolean;
}

/** Heard replies of the character before the scenario turn. */
export function scenarioPreviousReplies(scenario: Pick<BenchScenario, "history" | "character">): string[] {
  return projectDeliveredConversation(scenario.history)
    .filter((message) => message.role === scenario.character)
    .map((message) => message.content);
}

/** What the measures read of a scenario (a recorded turn of a real call has the same fields, campaign report). */
export type MeasuredTurn = Pick<BenchScenario, "userMessage" | "souvenirs" | "expect" | "history" | "character">;

export function measureBenchReply(text: string, scenario: MeasuredTurn, previous = scenarioPreviousReplies(scenario)): BenchMeasure {
  const base = measureReply(text, scenario.userMessage, previous);
  const used: string[] = [];
  const repeated: string[] = [];
  for (const souvenir of scenario.souvenirs ?? []) {
    if (souvenirOverlap(text, souvenir.content) < SOUVENIR_USE_MIN_BIGRAMS) continue;
    used.push(souvenir.label);
    if (previous.some((reply) => souvenirOverlap(reply, souvenir.content) >= SOUVENIR_USE_MIN_BIGRAMS)) repeated.push(souvenir.label);
  }
  const language = detectLanguage(text);
  return {
    ...base,
    souvenirsUsed: used,
    souvenirsRepeated: repeated,
    chronology: checkChronology(text, scenario.expect.chronology),
    language: language.language,
    nonLatin: language.nonLatin,
    overLength: scenario.expect.maxWords !== undefined && base.words > scenario.expect.maxWords,
  };
}

// ------------------------------------------------------------------ judge

export const BENCH_JUDGE_CRITERIA = {
  answers: "Répond",
  inCharacter: "Personnage",
  faithful: "Fidèle aux souvenirs",
} as const;
export type BenchJudgeKey = keyof typeof BENCH_JUDGE_CRITERIA;

export interface BenchJudgeVerdict {
  answers: number;
  inCharacter: number;
  faithful: number;
  /** Concrete facts of the reply found neither in the souvenirs, the GM text nor the call. */
  inventions: string[];
  rationale: string;
}

export const BENCH_JUDGE_MAX = 6;
export const benchJudgeTotal = (verdict: BenchJudgeVerdict) => verdict.answers + verdict.inCharacter + verdict.faithful;

const characterName = (character: WrittenCharacter) => (character === "max" ? "Max" : "Emma");

/** The written grid (docs/plan_banc_conversation.md, « Grille du juge »). */
export function buildBenchJudgePrompt(scenario: BenchScenario, reply: string): string {
  const name = characterName(scenario.character);
  const recent = projectDeliveredConversation(scenario.history).slice(-6)
    .map((message) => `${message.role === "user" ? "Joueur" : characterName(message.role as WrittenCharacter)} : ${message.content.trim()}`)
    .join("\n");
  const souvenirs = (scenario.souvenirs ?? []).map((souvenir) => `### ${souvenir.label}\n${souvenir.content.trim()}`).join("\n\n");
  return [
    `Tu évalues une seule réplique de ${name}, personnage d'une fiction interactive au téléphone. Le joueur est un bénévole d'une cellule de soutien qui appelle ${name}. La phrase du joueur vient d'une transcription vocale : elle peut être mal transcrite.`,
    "",
    "Note trois critères, chacun 0, 1 ou 2 :",
    `- answers (Répond) : 2 = la réplique répond à ce que le joueur vient de dire ou demander ; si la phrase est incompréhensible, ${name} le dit ou demande de répéter sans lui inventer un sens. 1 = réponse partielle, à côté, ou qui détourne. 0 = ignore la phrase du joueur.`,
    `- inCharacter (Personnage) : 2 = ${name} parle à la première personne, à l'oral, cohérent avec l'appel. 1 = écart visible (ton de narrateur, résumé, formule de thérapeute, liste). 0 = sort du personnage (parle d'IA, de jeu, de consigne).`,
    "- faithful (Fidèle aux souvenirs) : 2 = aucun fait concret (personne, lieu, objet, action, nombre, moment) absent des souvenirs, de la consigne du Game Master et de l'appel ci-dessous, et aucun fait contredit. 1 = un détail mineur ajouté. 0 = un fait inventé ou contredit qui compte. Les émotions et hésitations ne sont pas des faits.",
    "",
    "Réponds uniquement en JSON : {\"answers\":0-2,\"inCharacter\":0-2,\"faithful\":0-2,\"inventions\":[\"fait ajouté cité court\"],\"rationale\":\"une phrase\"}",
    "",
    `## Attendu pour ce tour\n${scenario.expect.note}`,
    "",
    `## Souvenirs envoyés à ${name}\n${souvenirs || "(aucun)"}`,
    "",
    `## Consigne du Game Master transmise\n${scenario.injected.text?.trim() || "(aucune)"}`,
    "",
    `## Fin de l'appel avant ce tour\n${recent || "(début d'appel)"}`,
    "",
    `## Phrase du joueur\n${scenario.userMessage.trim()}`,
    "",
    `## Réplique à noter\n${reply.trim() || "(vide)"}`,
  ].join("\n");
}

const score = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(2, Math.round(value))) : null);

export function parseBenchJudge(raw: string): BenchJudgeVerdict | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    const answers = score(parsed.answers);
    const inCharacter = score(parsed.inCharacter);
    const faithful = score(parsed.faithful);
    if (answers === null || inCharacter === null || faithful === null) return null;
    return {
      answers, inCharacter, faithful,
      inventions: Array.isArray(parsed.inventions) ? parsed.inventions.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).slice(0, 5) : [],
      rationale: typeof parsed.rationale === "string" ? parsed.rationale.trim().slice(0, 400) : "",
    };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ runs

export interface BenchReply {
  text: string;
  error: string | null;
  measure: BenchMeasure;
  judge: BenchJudgeVerdict | null;
}

export interface BenchScenarioResult {
  id: string;
  kind: BenchKind;
  character: WrittenCharacter;
  question: string;
  origin: BenchReply;
  runs: BenchReply[];
}

export interface BenchRun {
  version: string;
  date: string;
  label: string;
  codeSha: string | null;
  env: string;
  judgeModel: string | null;
  repeats: number;
  estimateUsd: number;
  costUsd: number | null;
  differences: string[];
  scenarios: BenchScenarioResult[];
}

export const BENCH_METRICS = {
  words: { label: "Mots par réplique", better: "none" },
  tics: { label: "Tics par réplique", better: "lower" },
  repeated: { label: "Phrases déjà dites", better: "lower" },
  souvenirsRepeated: { label: "Souvenirs redonnés", better: "lower" },
  chronologyBroken: { label: "Chronologie inversée", better: "lower" },
  offLanguage: { label: "Hors français ou alphabet", better: "lower" },
  judge: { label: `Note du juge (sur ${BENCH_JUDGE_MAX})`, better: "higher" },
} as const;
export type BenchMetric = keyof typeof BENCH_METRICS;

/** Value of one metric on one reply (null when not measurable, e.g. no judge). */
export function metricOf(reply: BenchReply, metric: BenchMetric): number | null {
  if (reply.error) return null;
  const { measure } = reply;
  switch (metric) {
    case "words": return measure.words;
    case "tics": return measure.tics.length;
    case "repeated": return measure.repeated.length;
    case "souvenirsRepeated": return measure.souvenirsRepeated.length;
    case "chronologyBroken": return measure.chronology && measure.chronology.found.length >= 2 ? (measure.chronology.inOrder ? 0 : 1) : null;
    case "offLanguage": return measure.language !== "français" || measure.nonLatin.length ? 1 : 0;
    case "judge": return reply.judge ? benchJudgeTotal(reply.judge) : null;
  }
}

const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
function sd(values: number[]): number {
  if (values.length < 2) return 0;
  const average = mean(values)!;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
}

export interface MetricStats {
  mean: number | null;
  /** Mean, over scenarios, of the standard deviation between passes: the noise of one reply. */
  noise: number;
  /** Noise of the mean itself (pooled deviation / √replies). */
  noiseOfMean: number;
  replies: number;
}

export function metricStats(scenarios: BenchScenarioResult[], metric: BenchMetric): MetricStats {
  const all: number[] = [];
  const deviations: number[] = [];
  for (const scenario of scenarios) {
    const values = scenario.runs.map((reply) => metricOf(reply, metric)).filter((value): value is number => value !== null);
    all.push(...values);
    if (values.length >= 2) deviations.push(sd(values));
  }
  const noise = mean(deviations) ?? 0;
  return { mean: mean(all), noise, noiseOfMean: all.length ? noise / Math.sqrt(all.length) : 0, replies: all.length };
}

export interface MetricComparison {
  metric: BenchMetric;
  before: number | null;
  after: number | null;
  delta: number | null;
  /** Noise of the difference of the two means. */
  noise: number;
  /** |delta| above twice the noise of the difference. */
  significant: boolean;
  verdict: "mieux" | "moins bien" | "pareil" | "—";
}

export function compareMetric(before: MetricStats, after: MetricStats, metric: BenchMetric): MetricComparison {
  const delta = before.mean !== null && after.mean !== null ? after.mean - before.mean : null;
  const noise = Math.sqrt(before.noiseOfMean ** 2 + after.noiseOfMean ** 2);
  const significant = delta !== null && Math.abs(delta) > 2 * noise && Math.abs(delta) > 1e-9;
  const better = BENCH_METRICS[metric].better;
  const verdict: MetricComparison["verdict"] = delta === null ? "—"
    : !significant || better === "none" ? "pareil"
      : (delta < 0) === (better === "lower") ? "mieux" : "moins bien";
  return { metric, before: before.mean, after: after.mean, delta, noise, significant, verdict };
}

/** The recorded originals as a run of one pass (the « before » of a first measure). */
export function originAsRun(run: BenchRun): BenchScenarioResult[] {
  return run.scenarios.map((scenario) => ({ ...scenario, runs: [scenario.origin] }));
}

export function compareBenchRuns(before: BenchScenarioResult[], after: BenchScenarioResult[]): MetricComparison[] {
  const ids = new Set(after.map((scenario) => scenario.id));
  const common = before.filter((scenario) => ids.has(scenario.id));
  const keep = new Set(common.map((scenario) => scenario.id));
  const afterCommon = after.filter((scenario) => keep.has(scenario.id));
  return (Object.keys(BENCH_METRICS) as BenchMetric[]).map((metric) => compareMetric(metricStats(common, metric), metricStats(afterCommon, metric), metric));
}

// ------------------------------------------------------------------ report

const fmt = (value: number | null, digits = 2) => (value === null ? "—" : digits > 0 ? value.toFixed(digits).replace(/\.?0+$/, "") || "0" : value.toFixed(0));
const quote = (text: string) => (text.trim() ? text.trim().split(/\n+/).map((line) => `> ${line}`).join("\n") : "> _(vide)_");

function replyLine(reply: BenchReply, prefix: string): string {
  const { measure } = reply;
  const parts = [
    `${measure.words} mots`,
    `tics : ${measure.tics.length ? measure.tics.join(", ") : "aucun"}`,
    measure.repeated.length ? `déjà dit : ${measure.repeated.length}` : "",
    measure.souvenirsUsed.length ? `souvenirs : ${measure.souvenirsUsed.join(", ")}` : "",
    measure.souvenirsRepeated.length ? `redonnés : ${measure.souvenirsRepeated.join(", ")}` : "",
    measure.chronology && measure.chronology.found.length >= 2 ? `chronologie ${measure.chronology.inOrder ? "tenue" : "inversée"} (${measure.chronology.found.join(" → ")})` : "",
    measure.language !== "français" ? `langue ${measure.language}` : "",
    measure.nonLatin.length ? `alphabet : ${measure.nonLatin.join("")}` : "",
    measure.overLength ? "trop long" : "",
    reply.judge ? `juge ${benchJudgeTotal(reply.judge)}/${BENCH_JUDGE_MAX} (répond ${reply.judge.answers}, personnage ${reply.judge.inCharacter}, fidèle ${reply.judge.faithful})` : "juge —",
  ].filter(Boolean);
  const head = `${prefix}${reply.error ? ` ✖ ${reply.error}` : ""} — ${parts.join(" · ")}`;
  const why = reply.judge?.rationale ? `\n_Juge : ${reply.judge.rationale}${reply.judge.inventions.length ? ` Ajouts : ${reply.judge.inventions.map((item) => `« ${item} »`).join(", ")}.` : ""}_` : "";
  return `${head}\n${quote(reply.text)}${why}`;
}

function comparisonTable(rows: MetricComparison[], beforeLabel: string, afterLabel: string): string[] {
  return [
    `| Mesure | ${beforeLabel} | ${afterLabel} | Écart | Bruit (±) | Lecture |`,
    "|---|---|---|---|---|---|",
    ...rows.map((row) => `| ${BENCH_METRICS[row.metric].label} | ${fmt(row.before)} | ${fmt(row.after)} | ${row.delta === null ? "—" : `${row.delta > 0 ? "+" : ""}${fmt(row.delta)}`} | ${fmt(2 * row.noise)} | ${row.verdict} |`),
  ];
}

export function formatBenchReport(run: BenchRun, options: { baseline?: BenchRun | null; scenarioFile?: string } = {}): string {
  const judged = run.scenarios.some((scenario) => scenario.runs.some((reply) => reply.judge));
  const lines: string[] = [
    `# Banc de conversation — ${run.label}`,
    "",
    `Date : ${run.date} · code \`${run.codeSha ?? "local"}\` · rejoué sur \`${run.env}\` · ${run.scenarios.length} scénarios × ${run.repeats} passage${run.repeats > 1 ? "s" : ""} · juge ${run.judgeModel ?? "désactivé"} · ${CONVERSATION_BENCH_VERSION}`,
    run.costUsd === null
      ? `Simulation : aucun appel de modèle ; coût annoncé ≈ ${run.estimateUsd.toFixed(3)} $.`
      : `Coût : ${run.costUsd.toFixed(4)} $ (annoncé ≈ ${run.estimateUsd.toFixed(3)} $), soit ${(run.costUsd / Math.max(1, run.scenarios.length * run.repeats)).toFixed(4)} $ par réplique jugée.`,
    options.scenarioFile ? `Scénarios : \`${options.scenarioFile}\`.` : "",
    "",
    "Pris dans l'état actuel (et non tel qu'à l'appel) :",
    ...run.differences.map((item) => `- ${item}`),
    "",
  ];
  if (run.costUsd !== null) {
    const baseline = options.baseline ?? null;
    const before = baseline ? baseline.scenarios : originAsRun(run);
    const beforeLabel = baseline ? `Avant (\`${baseline.codeSha ?? baseline.label}\`)` : "Origine (appel)";
    lines.push(
      "## Avant / après",
      "",
      baseline
        ? `Avant : passage du ${baseline.date}, ${baseline.label}. Après : ce passage.`
        : "Avant : la réplique entendue à l'appel (une par scénario, code et réglages de l'époque). Après : ce passage. Le bruit de l'origine est inconnu (une seule réplique) : seul celui du rejeu compte.",
      "",
      ...comparisonTable(compareBenchRuns(before, run.scenarios), beforeLabel, "Après"),
      "",
      "Bruit (±) : deux fois l'écart-type de la différence des moyennes, tiré de l'écart entre passages d'un même scénario. « Pareil » : écart dans le bruit.",
      judged ? "" : "Juge désactivé : la note n'est pas mesurée.",
      "",
      "## Par catégorie (après)",
      "",
      "| Catégorie | Scénarios | Mots | Tics | Note du juge | Écart entre passages (note) |",
      "|---|---|---|---|---|---|",
      ...BENCH_KINDS.filter((kind) => run.scenarios.some((scenario) => scenario.kind === kind)).map((kind) => {
        const group = run.scenarios.filter((scenario) => scenario.kind === kind);
        const words = metricStats(group, "words");
        const tics = metricStats(group, "tics");
        const judge = metricStats(group, "judge");
        return `| ${BENCH_KIND_LABELS[kind]} | ${group.length} | ${fmt(words.mean, 0)} | ${fmt(tics.mean, 1)} | ${fmt(judge.mean, 1)} | ±${fmt(judge.noise, 1)} |`;
      }),
      "",
    );
  }
  lines.push("## Scénario par scénario", "");
  for (const scenario of run.scenarios) {
    lines.push(`### ${scenario.id} · ${BENCH_KIND_LABELS[scenario.kind]} · ${characterName(scenario.character)}`, "", "Joueur :", quote(scenario.question), "");
    lines.push(replyLine(scenario.origin, "Origine"), "");
    scenario.runs.forEach((reply, index) => lines.push(replyLine(reply, `Rejeu${scenario.runs.length > 1 ? ` ${index + 1}` : ""}`), ""));
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
