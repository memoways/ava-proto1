/**
 * Model comparison, lot 3 — measures of the finalists on whole conversations and on one question asked again.
 *
 * Pure module: replays and network calls live in `scripts/eval-judge/speechFinalists.ts`.
 */
import { measureVariety, RUN_WORDS, replyStart, type Rate } from "./conversationVariety";
import { ngrams, normalizeTicText, spokenWords } from "./replyTics";
import { shuffledLabels, type FactsVerdict } from "./factsBench";
import type { WrittenCharacter } from "@/services/characterSettings";

/** One line of the journal: a reply of one arm to one question, in one pass. */
export interface FinalistReply {
  arm: string;
  /** Frozen scenario, or whole conversation. */
  item: string;
  character: WrittenCharacter;
  pass: number;
  turn: number;
  question: string;
  /** What the Game Master told the character before this turn (whole conversations only). */
  guidance?: string | null;
  /** Why the Game Master failed after this turn: the next one may be played without guidance. Absent when it answered. */
  gmError?: string;
  text: string;
  /** The turn fell back to a rescue line. */
  error: string | null;
  /** The first answer, as sent by the model, is refused by the game's own reader (header, tags, unfinished). */
  formatError: string | null;
  calls: number;
  /** Duration of the first character call, whole reply. */
  ms: number | null;
  /** First phrase ready for the voice (streamed bench only). */
  firstMs?: number | null;
  provider: string | null;
  costUsd: number;
  /** Characters of reference lines added to the request of this turn. */
  examplesChars?: number;
}

const rate = (values: boolean[]): Rate => ({ count: values.filter(Boolean).length, total: values.length });
const usable = (reply: FinalistReply) => !reply.error && Boolean(reply.text.trim());
export const cleanRate = (replies: FinalistReply[]): Rate => rate(replies.map((reply) => !reply.error && !reply.formatError));

export interface ReplySpread {
  pairs: number;
  /** Pairs that start with the same three words. */
  sameStart: Rate;
  /** Pairs sharing five words in a row. */
  sharedRun: Rate;
  /** Share of the words that differ between two answers (0: same words, 1: none in common), averaged over the pairs. */
  distance: number | null;
}

/** How far apart the answers to the same question are, all passes compared two by two. */
export function measureSpread(replies: FinalistReply[]): ReplySpread {
  const groups = new Map<string, FinalistReply[]>();
  for (const reply of replies.filter(usable)) groups.set(`${reply.arm}|${reply.item}|${reply.turn}`, [...groups.get(`${reply.arm}|${reply.item}|${reply.turn}`) ?? [], reply]);
  const pairs = [...groups.values()].flatMap((group) => group.flatMap((a, index) => group.slice(index + 1).map((b) => [a.text, b.text] as const)));
  const distances = pairs.map(([a, b]) => {
    const [left, right] = [a, b].map((text) => new Set(spokenWords(normalizeTicText(text))));
    const common = [...left].filter((word) => right.has(word)).length;
    const all = left.size + right.size - common;
    return all ? 1 - common / all : 0;
  });
  return {
    pairs: pairs.length,
    sameStart: rate(pairs.map(([a, b]) => replyStart(a) === replyStart(b))),
    sharedRun: rate(pairs.map(([a, b]) => { const runs = ngrams(b, RUN_WORDS); return [...ngrams(a, RUN_WORDS)].some((run) => runs.has(run)); })),
    distance: distances.length ? distances.reduce((sum, value) => sum + value, 0) / distances.length : null,
  };
}

export interface ConversationRepetition { replies: number; words: number | null; sameStart: Rate; repeatedInCall: Rate; aiFormula: Rate }

/** Repetition inside each conversation, Max and Emma together (rules of `conversationVariety.ts`). */
export function measureRepetition(replies: FinalistReply[]): ConversationRepetition {
  const calls = new Map<string, FinalistReply[]>();
  for (const reply of replies.filter(usable)) calls.set(`${reply.item}#${reply.pass}`, [...calls.get(`${reply.item}#${reply.pass}`) ?? [], reply]);
  const variety = measureVariety([...calls.entries()].map(([session, lines], index) => ({
    env: lines[0].arm, session, startedAt: index,
    lines: [...lines].sort((a, b) => a.turn - b.turn).map((line) => ({ character: line.character, turn: line.turn, kind: "reply" as const, question: line.question, text: line.text, timestamp: line.turn })),
  })));
  const both = (key: "sameStart" | "repeatedInCall" | "aiFormula"): Rate => {
    const { max, emma } = variety.byCharacter;
    return { count: max[key].count + emma[key].count, total: max[key].total + emma[key].total };
  };
  const spoken = replies.filter(usable);
  return {
    replies: spoken.length,
    words: spoken.length ? spoken.reduce((sum, reply) => sum + reply.text.split(/\s+/).filter(Boolean).length, 0) / spoken.length : null,
    sameStart: both("sameStart"), repeatedInCall: both("repeatedInCall"), aiFormula: both("aiFormula"),
  };
}

/** Replies that take back a run of words from the reference lines of their own character (reference lines, lot 3). */
export function copyRate(replies: FinalistReply[], lines: Record<WrittenCharacter, string[]>): Rate {
  const runs = { max: ngrams(lines.max.join(" | "), RUN_WORDS), emma: ngrams(lines.emma.join(" | "), RUN_WORDS) };
  return rate(replies.filter(usable).map((reply) => [...ngrams(reply.text, RUN_WORDS)].some((run) => runs[reply.character].has(run))));
}

export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * p;
  return sorted[Math.floor(at)] + (sorted[Math.ceil(at)] - sorted[Math.floor(at)]) * (at - Math.floor(at));
}

/**
 * Fixed before the paid run (19 December 2026): a model that invents leaves, whatever its note. The facts
 * judge reads the sheet only and flags true details of the souvenirs, so every flagged sentence is read a
 * second time against the sheet and all souvenirs, model hidden (`--mode verify`). The margin is over the reference.
 */
export const FACTS_MARGIN = 0.05;
export const CLAIM_STATUSES = ["soutenu", "absent", "contredit"] as const;
export interface CheckedClaim { quote: string; why: string; status: typeof CLAIM_STATUSES[number]; proof: string }
export type JudgedReply = FinalistReply & { verdict: FactsVerdict | null; /** Second reading of the flagged sentences; absent before it. */ claims?: CheckedClaim[] };

/** Replies with at least one sentence of this status; before the second reading, the judge's own flags. */
export function factFaultRate(replies: JudgedReply[], status: "absent" | "contredit"): Rate {
  return rate(replies.filter((reply) => reply.verdict).map((reply) => (reply.claims
    ? reply.claims.some((claim) => claim.status === status)
    : reply.verdict![status === "absent" ? "inventions" : "contradictions"].length > 0)));
}

export function parseClaimCheck(raw: string, ids: string[]): Map<string, Pick<CheckedClaim, "status" | "proof">> | null {
  try {
    const { results } = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as { results: Array<{ id: string; status: CheckedClaim["status"]; proof?: string }> };
    const found = new Map(results.filter((item) => CLAIM_STATUSES.includes(item.status)).map((item) => [String(item.id), { status: item.status, proof: String(item.proof ?? "") }]));
    return ids.every((id) => found.has(id)) ? found : null;
  } catch { return null; }
}

export function inventsTooMuch(candidate: Rate, reference: Rate): boolean {
  return candidate.total > 0 && reference.total > 0 && candidate.count / candidate.total > reference.count / reference.total + FACTS_MARGIN;
}

export interface BlindQuestion { id: string; character: WrittenCharacter; before: string[]; question: string; replies: Array<{ key: string; text: string }> }

/** Replies side by side under neutral letters; the key that names the models is returned apart, never shown. */
export function buildBlindReading(items: Array<Omit<BlindQuestion, "replies"> & { replies: Array<{ arm: string; text: string }> }>, seed: number): { questions: BlindQuestion[]; key: Record<string, Record<string, string>> } {
  const key: Record<string, Record<string, string>> = {};
  const questions = shuffledLabels(items, seed).map(({ item }, index) => {
    const mixed = shuffledLabels(item.replies, seed + (index + 1) * 7_919).map(({ item: reply }, place) => ({ letter: "ABCD"[place], reply }));
    key[item.id] = Object.fromEntries(mixed.map(({ letter, reply }) => [letter, reply.arm]));
    return { id: item.id, character: item.character, before: item.before, question: item.question, replies: mixed.map(({ letter, reply }) => ({ key: letter, text: reply.text })) };
  });
  return { questions, key };
}
