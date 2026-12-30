import type { WrittenCharacter } from "@/services/characterSettings";
import { detectReplyTics, ngrams, normalizeTicText, spokenWords, type CallLine, type ReplyTicKey } from "./replyTics";

/**
 * Model comparison, lot 1 (19 December) — how much a conversation repeats itself.
 *
 * Pure word-based measures on the heard replies of whole calls, next to the per-reply
 * tics of `replyTics.ts`. Every rate looks back over a fixed window (replies of the
 * call, calls of the corpus) so that two corpora of different sizes compare.
 * Openings and scripted lines of the app never enter: they are not the model's words.
 * It counts words, not meaning: the same idea said with other words is not seen.
 *
 * Bump `CONVERSATION_VARIETY_VERSION` whenever a rule changes.
 */
export const CONVERSATION_VARIETY_VERSION = "2026-12-19.1";

/** Words of a repeated run (same length as the « répétition » tic). */
export const RUN_WORDS = 5;
/** First words compared between two replies. */
export const START_WORDS = 3;
/** Earlier replies of the same call looked at. */
export const CALL_WINDOW = 10;
/** Earlier calls of the same character looked at. */
export const CROSS_CALL_WINDOW = 5;

/**
 * Formulas of `docs/bible_reponses_matiere.md` that make a reply sound « IA ». Left out: `gabarit`
 * (a subset of `aveu_fin`), `suspension` (nearly every reply) and `repetition` (measured here).
 */
export const AI_FORMULA_TICS: readonly ReplyTicKey[] = [
  "aveu_fin", "recitation", "approbation", "emotion", "reformulation", "accuse", "prudence", "meta", "relance",
];

/** Cases 10 and 12 of the matière: fixed images and the dodge, on normalized text. */
export const FIXED_IMAGES: ReadonlyArray<{ key: string; pattern: RegExp }> = [
  { key: "dans la cuisine", pattern: /\bdans la cuisine\b/ },
  { key: "je tiens debout", pattern: /\btiens (?:encore )?debout\b/ },
  { key: "je ne peux pas penser à ça", pattern: /\bje ne peux pas penser a (?:ca|cela)\b/ },
];

export interface VarietyCall {
  env: string;
  session: string;
  /** Epoch ms: orders the calls of the corpus. */
  startedAt: number;
  lines: CallLine[];
}

export interface Rate { count: number; total: number }
export const rateOf = (value: Rate): number | null => (value.total ? value.count / value.total : null);

export interface SharedFormula { run: string; calls: number; characters: WrittenCharacter[] }

export interface CharacterVariety {
  replies: number;
  /** Replies that start with the same words as one of the previous replies of the call. */
  sameStart: Rate;
  /** Replies that take back a run of words already said by the same character in the call. */
  repeatedInCall: Rate;
  /** Replies that take back a run said by the same character in one of the previous calls. */
  repeatedAcrossCalls: Rate;
  /** Replies that take back a run the other character said earlier in the call. */
  borrowedFromOther: Rate;
  /** Replies with at least one « IA » formula or fixed image, and formulas per reply. */
  aiFormula: Rate;
  aiFormulasPerReply: number;
}

export interface ConversationVariety {
  version: string;
  calls: number;
  byCharacter: Record<WrittenCharacter, CharacterVariety>;
  /** Distance between the two voices; null when one character has too few calls. */
  voices: VoiceDistance | null;
  /** Runs heard in the most distinct calls. */
  formulas: SharedFormula[];
  /** Most frequent reply starts, in distinct calls. */
  starts: SharedFormula[];
}

export interface VoiceDistance {
  /** Replies given back to the right character from their words alone, averaged over both (0.5 = same voice). */
  attribution: number;
  /** Closeness of the everyday words of Max and Emma (1 = identical). */
  similarity: number;
  /** Same closeness between two halves of one character's own calls: the value two identical voices would give. */
  selfSimilarity: number;
  replies: Record<WrittenCharacter, number>;
}

const CHARACTERS: WrittenCharacter[] = ["max", "emma"];
const other = (character: WrittenCharacter): WrittenCharacter => (character === "max" ? "emma" : "max");
const repliesOf = (call: VarietyCall) => call.lines.filter((line) => line.kind === "reply" && line.text.trim());

export function replyStart(text: string): string {
  return spokenWords(normalizeTicText(text)).slice(0, START_WORDS).join(" ");
}

/** « IA » formulas of one reply (keys), fixed images included. */
export function aiFormulasOf(text: string, question: string): string[] {
  const { tics } = detectReplyTics({ text, question, previousReplies: [] });
  const whole = normalizeTicText(text);
  return [
    ...tics.filter((tic) => AI_FORMULA_TICS.includes(tic)),
    ...FIXED_IMAGES.filter((image) => image.pattern.test(whole)).map((image) => image.key),
  ];
}

const intersects = (runs: Set<string>, seen: Iterable<Set<string>>): boolean => {
  for (const earlier of seen) for (const run of runs) if (earlier.has(run)) return true;
  return false;
};

/**
 * Words compared between the two voices: names, places, kinship and story words are left out,
 * since they say who speaks (or of what) and not how.
 */
const STORY_WORDS = /^(?:max|emma|ava|leo|mona|peter|lise|anne|agotha|louise|chalets?|abris?|camps?|fusils?|police|maris?|femmes?|peres?|meres?|papa|maman|filles?|fils|enfants?|contamin.*|transform.*|ligot.*)$/;

function voiceWords(text: string): string[] {
  return normalizeTicText(text).split(/[^a-z0-9]+/).filter((word) => word && !STORY_WORDS.test(word));
}

type Counts = Map<string, number>;
function countWords(texts: string[]): Counts {
  const counts: Counts = new Map();
  for (const text of texts) for (const word of voiceWords(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

function cosine(a: Counts, b: Counts): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  // Square roots: the most common words (« je », « de ») must not decide alone.
  for (const [word, count] of a) { normA += count; dot += Math.sqrt(count * (b.get(word) ?? 0)); }
  for (const count of b.values()) normB += count;
  return normA && normB ? dot / Math.sqrt(normA * normB) : 0;
}

/** Fewer calls or replies than this on one side: no voice distance. */
const MIN_VOICE_CALLS = 4;
const MIN_VOICE_REPLIES = 20;

/**
 * Both measures are taken between calls: a call is never compared with itself, and the
 * « own half » control has the same number of replies as the Max / Emma comparison.
 */
export function voiceDistance(calls: VarietyCall[]): VoiceDistance | null {
  const texts = { max: [] as string[][], emma: [] as string[][] };
  for (const call of [...calls].sort((a, b) => a.startedAt - b.startedAt)) {
    for (const character of CHARACTERS) {
      const own = repliesOf(call).filter((line) => line.character === character).map((line) => line.text);
      if (own.length) texts[character].push(own);
    }
  }
  if (CHARACTERS.some((character) => texts[character].length < MIN_VOICE_CALLS || texts[character].flat().length < MIN_VOICE_REPLIES)) return null;

  // Attribution: naive Bayes on words, the call being judged left out of both profiles.
  const all = { max: countWords(texts.max.flat()), emma: countWords(texts.emma.flat()) };
  const right = { max: 0, emma: 0 };
  for (const character of CHARACTERS) {
    for (const call of texts[character]) {
      const held = countWords(call);
      const profile = (who: WrittenCharacter) => (word: string) => (all[who].get(word) ?? 0) - (who === character ? held.get(word) ?? 0 : 0);
      const sizes = Object.fromEntries(CHARACTERS.map((who) => {
        const total = [...all[who].values()].reduce((sum, n) => sum + n, 0);
        return [who, who === character ? total - [...held.values()].reduce((sum, n) => sum + n, 0) : total];
      })) as Record<WrittenCharacter, number>;
      const vocabulary = new Set([...all.max.keys(), ...all.emma.keys()]).size;
      const mine = profile(character);
      const theirs = profile(other(character));
      for (const reply of call) {
        let score = 0;
        for (const word of voiceWords(reply)) {
          score += Math.log((mine(word) + 1) / (sizes[character] + vocabulary)) - Math.log((theirs(word) + 1) / (sizes[other(character)] + vocabulary));
        }
        right[character] += score > 0 ? 1 : score === 0 ? 0.5 : 0;
      }
    }
  }

  // Closeness: halves of alternate calls, all cut to the same number of replies.
  const half = (character: WrittenCharacter, parity: number) => texts[character].filter((_, index) => index % 2 === parity).flat();
  const halves = { max: [half("max", 0), half("max", 1)], emma: [half("emma", 0), half("emma", 1)] };
  const size = Math.min(...CHARACTERS.flatMap((character) => halves[character].map((list) => list.length)));
  const sample = (list: string[]) => countWords(Array.from({ length: size }, (_, index) => list[Math.floor(index * list.length / size)]));
  const [maxA, maxB, emmaA, emmaB] = [...halves.max, ...halves.emma].map(sample);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    attribution: mean(CHARACTERS.map((character) => right[character] / texts[character].flat().length)),
    similarity: mean([cosine(maxA, emmaA), cosine(maxA, emmaB), cosine(maxB, emmaA), cosine(maxB, emmaB)]),
    selfSimilarity: mean([cosine(maxA, maxB), cosine(emmaA, emmaB)]),
    replies: { max: texts.max.flat().length, emma: texts.emma.flat().length },
  };
}

/** Most shared runs, overlapping ones merged into the first listed. */
function topFormulas(index: Map<string, { calls: Set<string>; characters: Set<WrittenCharacter> }>, limit: number, merge: boolean): SharedFormula[] {
  const ranked = [...index.entries()].filter(([, value]) => value.calls.size >= 2)
    .sort((a, b) => b[1].calls.size - a[1].calls.size || a[0].localeCompare(b[0]));
  const out: SharedFormula[] = [];
  for (const [run, value] of ranked) {
    if (out.length >= limit) break;
    const words = run.split(" ");
    const overlaps = merge && out.some((kept) => {
      const keptWords = new Set(kept.run.split(" "));
      return words.filter((word) => keptWords.has(word)).length >= RUN_WORDS - 1;
    });
    if (!overlaps) out.push({ run, calls: value.calls.size, characters: CHARACTERS.filter((character) => value.characters.has(character)) });
  }
  return out;
}

export function measureVariety(input: VarietyCall[], topLimit = 15): ConversationVariety {
  const calls = input.filter((call) => repliesOf(call).length).sort((a, b) => a.startedAt - b.startedAt);
  const empty = (): CharacterVariety => ({
    replies: 0, sameStart: { count: 0, total: 0 }, repeatedInCall: { count: 0, total: 0 }, repeatedAcrossCalls: { count: 0, total: 0 },
    borrowedFromOther: { count: 0, total: 0 }, aiFormula: { count: 0, total: 0 }, aiFormulasPerReply: 0,
  });
  const byCharacter: Record<WrittenCharacter, CharacterVariety> = { max: empty(), emma: empty() };
  const formulaTotals = { max: 0, emma: 0 };
  const pastCalls: Record<WrittenCharacter, Array<Set<string>>> = { max: [], emma: [] };
  const runIndex = new Map<string, { calls: Set<string>; characters: Set<WrittenCharacter> }>();
  const startIndex = new Map<string, { calls: Set<string>; characters: Set<WrittenCharacter> }>();
  const remember = (index: typeof runIndex, key: string, call: string, character: WrittenCharacter) => {
    const entry = index.get(key) ?? { calls: new Set<string>(), characters: new Set<WrittenCharacter>() };
    entry.calls.add(call);
    entry.characters.add(character);
    index.set(key, entry);
  };
  const tally = (rate: Rate, hit: boolean) => { rate.total += 1; if (hit) rate.count += 1; };

  for (const call of calls) {
    const key = `${call.env}/${call.session}`;
    const said: Record<WrittenCharacter, Array<{ start: string; runs: Set<string> }>> = { max: [], emma: [] };
    for (const line of repliesOf(call)) {
      const stats = byCharacter[line.character];
      const runs = ngrams(line.text, RUN_WORDS);
      const start = replyStart(line.text);
      const mine = said[line.character].slice(-CALL_WINDOW);
      stats.replies += 1;
      // Only replies that had something to repeat count in a rate.
      if (mine.length) {
        tally(stats.sameStart, mine.some((reply) => reply.start === start));
        tally(stats.repeatedInCall, intersects(runs, mine.map((reply) => reply.runs)));
      }
      const before = pastCalls[line.character].slice(-CROSS_CALL_WINDOW);
      if (before.length === CROSS_CALL_WINDOW) tally(stats.repeatedAcrossCalls, intersects(runs, before));
      const theirs = said[other(line.character)].slice(-CALL_WINDOW);
      if (theirs.length) tally(stats.borrowedFromOther, intersects(runs, theirs.map((reply) => reply.runs)));
      const formulas = aiFormulasOf(line.text, line.question);
      tally(stats.aiFormula, formulas.length > 0);
      formulaTotals[line.character] += formulas.length;
      said[line.character].push({ start, runs });
      for (const run of runs) remember(runIndex, run, key, line.character);
      if (start.split(" ").length === START_WORDS) remember(startIndex, start, key, line.character);
    }
    for (const character of CHARACTERS) {
      if (said[character].length) pastCalls[character].push(new Set(said[character].flatMap((reply) => [...reply.runs])));
    }
  }
  for (const character of CHARACTERS) {
    const stats = byCharacter[character];
    stats.aiFormulasPerReply = stats.replies ? formulaTotals[character] / stats.replies : 0;
  }
  return {
    version: CONVERSATION_VARIETY_VERSION, calls: calls.length, byCharacter, voices: voiceDistance(calls),
    formulas: topFormulas(runIndex, topLimit, true), starts: topFormulas(startIndex, topLimit, false),
  };
}

// ----------------------------------------------------------------- report

const percent = (value: number | null) => (value === null ? "–" : `${Math.round(value * 100)} %`);
const cell = (rate: Rate) => (rate.total ? `${percent(rateOf(rate))} (${rate.count}/${rate.total})` : "–");
const NAMES: Record<WrittenCharacter, string> = { max: "Max", emma: "Emma" };

export function formatVarietyReport(input: { title: string; date: string; corpus: string[]; variety: ConversationVariety; notes?: string[] }): string {
  const { variety } = input;
  const { max, emma } = variety.byCharacter;
  const row = (label: string, pick: (stats: CharacterVariety) => string) => `| ${label} | ${pick(max)} | ${pick(emma)} |`;
  const list = (items: SharedFormula[]) => (items.length
    ? ["| Suite de mots | Appels | Qui |", "|---|---|---|", ...items.map((item) => `| « ${item.run} » | ${item.calls} | ${item.characters.map((who) => NAMES[who]).join(" et ")} |`)]
    : ["Aucune."]);
  return `${[
    `# ${input.title}`, "",
    `- Date : ${input.date} · règles \`${variety.version}\` (src/services/conversationVariety.ts).`,
    "- **Comptage de mots, approximatif** : la même idée dite autrement n'est pas vue ; une formule peut être juste à sa place.",
    ...input.corpus.map((line) => `- ${line}`), "",
    `## Répétition (Max ${max.replies} répliques, Emma ${emma.replies}, ${variety.calls} appels)`, "",
    "| Mesure | Max | Emma |", "|---|---|---|",
    row(`Commence par les mêmes ${START_WORDS} mots qu'une de ses ${CALL_WINDOW} répliques précédentes de l'appel`, (stats) => cell(stats.sameStart)),
    row(`Redit ${RUN_WORDS} mots de suite d'une de ses ${CALL_WINDOW} répliques précédentes de l'appel`, (stats) => cell(stats.repeatedInCall)),
    row(`Redit ${RUN_WORDS} mots de suite d'un de ses ${CROSS_CALL_WINDOW} appels précédents`, (stats) => cell(stats.repeatedAcrossCalls)),
    row(`Redit ${RUN_WORDS} mots de suite dits par l'autre personnage dans l'appel`, (stats) => cell(stats.borrowedFromOther)),
    row("Contient au moins une formule « IA » de la Bible", (stats) => cell(stats.aiFormula)),
    row("Formules « IA » par réplique", (stats) => stats.aiFormulasPerReply.toFixed(2).replace(".", ",")), "",
    "## Ressemblance entre Max et Emma", "",
    ...(variety.voices ? [
      `- Réplique rendue au bon personnage d'après ses seuls mots : **${percent(variety.voices.attribution)}** (50 % = voix confondues, 100 % = toujours reconnaissable).`,
      `- Proximité des mots de Max et d'Emma : **${percent(variety.voices.similarity)}** ; entre deux moitiés des appels d'un même personnage : ${percent(variety.voices.selfSimilarity)}. Plus les deux chiffres sont proches, plus les voix se confondent.`,
      "- Noms, lieux, liens de parenté et mots de l'intrigue retirés : ils disent de quoi on parle, pas comment.",
    ] : ["Trop peu d'appels d'un des deux personnages pour comparer."]), "",
    "## Suites de mots les plus redites d'un appel à l'autre", "", ...list(variety.formulas), "",
    "## Débuts de réplique les plus fréquents", "", ...list(variety.starts),
    ...(input.notes?.length ? ["", "## Notes", "", ...input.notes.map((note) => `- ${note}`)] : []),
  ].join("\n")}\n`;
}
