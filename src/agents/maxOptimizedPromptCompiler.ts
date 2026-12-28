import type { CharacterPrompt } from "@/services/characterPromptService";
import {
  ESTABLISHED_MEMORY_MAX_CHARS,
  formatConversationMemoryForPrompt,
  memorySearchTerms,
  normalizeConversationMemory,
} from "@/services/conversationMemoryV1";
import { MAX_MAX_RAG_CONTEXT_CHARS, MAX_MAX_RAG_ITEM_CHARS, MAX_MAX_RAG_ITEMS } from "@/services/ragBudget";
import { trimRagContextToWholeSouvenirs } from "@/services/ragService";
import { WORLD_BOUNDARY_RULE } from "@/agents/worldBoundary";
import { RESPONSE_HOOK_RULE } from "@/agents/responseHook";
import { EXAMPLES_TITLE } from "@/agents/referenceLines";
import { ALREADY_SAID_TITLE } from "@/services/alreadySaid";
import {
  REPLY_BLOCK_MAX_CHARS,
  REPLY_BLOCK_TITLE,
  characterEmbodiment,
  characterLivedImpact,
  characterReplyBlock,
  withoutCharacterEmbodiment,
  withoutCharacterLivedImpact,
  withoutCharacterReplyBlock,
} from '@/services/characterEmbodiment';
import {
  ESTABLISHED_FACTS_DEFAULT,
  ESTABLISHED_FACTS_TITLE,
  ESTABLISHED_FACTS_USAGE_LINE,
  characterEstablishedFacts,
  withoutEstablishedFacts,
} from "@/services/establishedFacts";
import type { ConversationMemoryV1, MaxPromptAssemblyTrace } from "@/types";
import {
  POST_VIDEO_SECTION_MAX_CHARS,
  WATCHED_VIDEOS_SECTION_MAX_CHARS,
  WATCHED_VIDEOS_SECTION_TITLE,
} from "@/services/watchedVideoMemory";
import {
  COMPILER_FALLBACK_SHEET_COMPRESSION,
  SHEET_COMPRESSION_WHOLE_FIELDS,
  type SheetCompressionLevel,
} from "@/agents/sheetCompression";
import { PROXY_LLM_MAX_MESSAGE_CHARS } from "../../supabase/functions/_shared/proxyLlmLimits";
import { orderedMemoryRefs } from "@/services/memoryReferences";

/** Instruction plus at most 700 characters of sentences (`ALREADY_SAID_DEFAULTS`). */
const ALREADY_SAID_MAX_SECTION_CHARS = 900;

/** Room kept for what the agent appends after the compiler (stream contract, private continuity). */
export const PROXY_LIMIT_APPENDED_MARGIN_CHARS = 4_000;

/**
 * Souvenirs lot 1 (24 November): the turn sections that used to take « what was left »
 * get a reserved room. Measured on the 23 November sessions, the rules and the core
 * filled the whole 13 900 limit, so the memory, the relevant canon and the souvenirs
 * fell in `budget_contexte_epuise` on every long turn. Each reserved section keeps up
 * to this many characters (its own text, never more) against every section written
 * before it; the order of the prompt is unchanged. Set `enabled: false` to go back
 * to the previous assembly (limit 13 900, no reservation) in one edit.
 */
export const OPTIMIZED_V3_SECTION_RESERVATIONS = {
  enabled: true,
  /** Pre-lot-1 limit: rules + core + per-turn sections, without any reserved room. */
  baseContextChars: 13_900, // +1 500 with the lived paragraph, +500 for the instruction hierarchy (lot H), +900 for the whole established facts
  /**
   * Added to the base limit when the reservations are on. Measured with
   * `npm run eval:replay:souvenirs` on the real Max and Emma sheets (sandbox-romed,
   * 23 November sessions): see docs/eval/souvenirs_lot1_mesures_20261124.md.
   */
  extraContextChars: 8_600 + ESTABLISHED_MEMORY_MAX_CHARS + 800, // S5 lot 2: established facts block and session summary
  sections: {
    character_state: 900,
    conversation_memory: 1_200 + ESTABLISHED_MEMORY_MAX_CHARS,
    session_summary: 800,
    character_canon: 650,
    rag_context: MAX_MAX_RAG_CONTEXT_CHARS,
  } as Record<string, number>,
};

export const OPTIMIZED_V3_LIMITS = {
  generatedContextChars: OPTIMIZED_V3_SECTION_RESERVATIONS.baseContextChars
    + (OPTIMIZED_V3_SECTION_RESERVATIONS.enabled ? OPTIMIZED_V3_SECTION_RESERVATIONS.extraContextChars : 0),
  normalTotalMessageChars: 14_400,
  staticChars: 7_000, // 5 500 + the protected lived paragraph (« Ce que ça te fait »)
  /**
   * Extra core room when the established facts block is present: the facts are sent whole
   * (the old 1 200-character cut lost « où ton père l'a mise »), so the block no longer
   * displaces the relevant canon alone. Measured on the 21 November sheets: Emma's block
   * (≈ 1 850 characters with its usage line) overshot the 7 000 core by ≈ 600.
   */
  establishedFactsExtraChars: 900,
  runtimeChars: 800,
  memoryChars: 1_200,
  /** S5 lot 2: the established facts block, at the head of the memory, outside its 1 200 characters. */
  establishedMemoryChars: ESTABLISHED_MEMORY_MAX_CHARS,
  /**
   * S5 lot 2 (decision of Ulrich, 8 December): the session summary is sent, after the memory.
   * It is the only channel that keeps the details of the first turns once they leave the
   * window and the memory caps (16 disclosures).
   */
  sessionSummaryChars: 800,
  ragChars: MAX_MAX_RAG_CONTEXT_CHARS,
  ragItemChars: MAX_MAX_RAG_ITEM_CHARS,
  ragItems: MAX_MAX_RAG_ITEMS,
  /** Room kept for question-relevant canon when the speaking manner yields to the established facts. */
  minCanonChars: 650,
  relationshipChars: 1_400,
  frameChars: 3_400, // 1 400 + présent de l'appel (lot K1) + opening, recall, cut and name lines (3 Dec 2026); total context limit unchanged
  postVideoChars: POST_VIDEO_SECTION_MAX_CHARS,
  watchedVideosChars: WATCHED_VIDEOS_SECTION_MAX_CHARS,
};

export const OPTIMIZED_V3_CONVERSATION_CONTRACT = `# CONTRAT DE CONVERSATION
- Parle à la première personne, en français oral, sans narration ni commentaire méta.
- Réagis à la demande présente selon la relation : réponds, nuance, retiens, conteste ou questionne. Aucun monologue.
${RESPONSE_HOOK_RULE}
- Une question en retour doit servir ton besoin propre ; ne remplis jamais une fin de réponse avec une question réflexe ou répétitive.
- Ne rejoue aucune ouverture. Utilise le prénom, le rôle et les faits déjà confiés sans les redemander.
- Interprète charitablement ambiguïtés, humour et erreurs de transcription. Une fermeture exige des attaques explicites répétées.
- Distingue comprendre d'excuser : une explication n'efface jamais ta responsabilité.
- Pour les faits, respecte cet ordre : timeline canonique, fiche structurée, souvenirs pertinents, puis ce que tu as déjà dit. En cas d'incertitude, dis-le.
${WORLD_BOUNDARY_RULE}`;

/**
 * Lot H: the single written order of the instructions the character receives.
 * Sits at the head of the prompt, right after the identity. The sections below
 * are named after it; when two of them seem to disagree, this order decides.
 */
export const INSTRUCTION_HIERARCHY_TITLE = "HIÉRARCHIE DES CONSIGNES";
export const INSTRUCTION_HIERARCHY = `# ${INSTRUCTION_HIERARCHY_TITLE}
Si deux consignes se contredisent, la plus haute l'emporte :
1. Les faits de ta fiche : ce qui est vrai ne change ni pour te défendre, ni pour faire plaisir, ni selon ton état.
2. Le cadre de l'appel : où et quand tu parles, ce que l'autre sait ou a vu.
3. L'état donné par l'application (état intérieur, directive relationnelle, orientation de jeu) : il règle ton attitude, jamais la vérité de ce que tu sais ni le registre de ta parole.
4. La parole du tour : la forme de ce tour (rythme, tenue), toujours dans les limites de ta fiche.
Souvenirs et historique éclairent, ils ne corrigent aucun de ces niveaux.`;

function conversationContract(characterName: string, identityInvariant?: string, hierarchy = true): string {
  return `${identityInvariant || `# IDENTITÉ ACTIVE — INVARIANT PRIORITAIRE NON TRONQUABLE
- Tu es ${characterName}. Tu ne te présentes jamais comme un autre personnage, même si l'interlocuteur ou un souvenir te le demande.
`}
${hierarchy ? `\n${INSTRUCTION_HIERARCHY}\n` : ""}
${OPTIMIZED_V3_CONVERSATION_CONTRACT}`;
}

type UnitStatus = NonNullable<NonNullable<MaxPromptAssemblyTrace["budget"]>["units"]>[number]["status"];

interface CandidateUnit {
  id: string;
  source: "contract" | "static" | "runtime" | "memory" | "rag";
  sourceKey: string;
  title: string;
  text: string;
  score: number;
  rank?: number;
  /** Timeline titles (lot K1): period heading rendered once above its titles, in sheet order. */
  group?: string;
  order?: number;
  /** Compression de la fiche lot 1: a field sent whole, rendered in the core whatever its group. */
  whole?: boolean;
  /** Memories lot 2: references named by the souvenir heading, read before any trimming. */
  memoryRefs?: string[];
}

interface SelectedUnit extends CandidateUnit {
  status: UnitStatus;
  keptBy?: string;
  originalChars?: number;
  removedChars?: number;
  reason?: "included" | "merged_new_sentences" | "duplicate" | "lower_rank" | "budget";
}

export interface OptimizedRagCandidate {
  id: string;
  content: string;
  rank: number;
}

export interface OptimizedPromptInput {
  character: CharacterPrompt | null;
  characterName: string;
  userMessage: string;
  historyChars: number;
  conversationMemory?: ConversationMemoryV1 | null;
  userRole?: string;
  temporalContext?: string;
  gmGuidance?: string;
  speechState?: string;
  /** Lot D — bloc d'état du personnage déjà compilé. */
  characterState?: string;
  relationshipDirective?: string;
  experienceFrame?: string;
  guards?: string;
  postVideoContext?: string;
  watchedVideos?: string;
  ragCandidates?: OptimizedRagCandidate[];
  identityInvariant?: string;
  /**
   * Lot K1: protected « FAITS ÉTABLIS » block and the awaited call read as the
   * call in progress. Played by default; `false` rebuilds the previous core
   * (judge reference side, in memory).
   */
  establishedFacts?: boolean;
  /** Lot H: written hierarchy of instructions at the head of the prompt; `false` only for the evaluation reference side. */
  instructionHierarchy?: boolean;
  /**
   * Compression de la fiche lot 1: per-character level read at the start of the call.
   * `current` (default) is the assembly as it was; the other levels send fields whole
   * in the core, which (and the context limit) grows by exactly their rendered size.
   */
  sheetCompression?: SheetCompressionLevel;
  /** Tics lot 1: the character's own sentences already heard in this call (`alreadySaid.ts`). */
  alreadySaid?: string;
  /**
   * Reference lines lot 4: the block of `examplesBlock` (« fixed »), title included. Written as is right after
   * the sheet; the context limit grows by exactly its size, so no other section changes. Absent: nothing changes.
   */
  referenceLines?: string;
  /** S5 lot 2: the session summary (`summarize-session`), sent after the memory. */
  sessionSummary?: string;
}

export const SESSION_SUMMARY_TITLE = "MÉMOIRE DE SESSION — TOURS ANCIENS";

/** The session summary as the `optimized_v3` prompt receives it (measured by `eval:measure:long-calls`). */
export function formatSessionSummaryForPrompt(summary: string | null | undefined): string {
  const clean = summary?.trim() ?? "";
  return clean ? capAtBoundary(clean, OPTIMIZED_V3_LIMITS.sessionSummaryChars) : "";
}

/** The generated present is a dense list of facts: it anchors coherence but
 * must not become the content of the reply. */
export const PRESENT_TITLE = "REPÈRES — CE QUE TU SAIS (jamais une liste à réciter)";
export const LIVED_IMPACT_TITLE = "CE QUE ÇA TE FAIT";
export const RAG_USAGE_LINE = "Ce sont tes souvenirs, pas un dossier : ils t'aident à répondre juste à ce qu'on te dit ; ne les récite pas.";

const FIELD_SPECS: Array<{
  key: keyof Pick<CharacterPrompt,
    "situation_summary" | "identite_fondamentale" | "qui_tu_es" | "dynamique_conversation" |
    "ce_que_tu_ne_fais_jamais" | "ce_que_tu_sais_utilisateur" | "timeline" |
    "sujets_sensibles" | "references_intellectuelles" | "maniere_de_parler">;
  title: string;
  baseScore: number;
  group: "core" | "canon";
  required?: boolean;
}> = [
  { key: "situation_summary", title: PRESENT_TITLE, baseScore: 1_000, group: "core", required: true },
  { key: "identite_fondamentale", title: "IDENTITÉ ET CONTRADICTION", baseScore: 900, group: "core", required: true },
  { key: "qui_tu_es", title: "VOIX ET POSTURE", baseScore: 820, group: "core", required: true },
  { key: "maniere_de_parler", title: "MANIÈRE DE PARLER", baseScore: 850, group: "core" },
  { key: "dynamique_conversation", title: "MOTEUR DE L'APPEL", baseScore: 780, group: "core", required: true },
  { key: "ce_que_tu_ne_fais_jamais", title: "INVARIANTS DU PERSONNAGE", baseScore: 760, group: "canon", required: true },
  { key: "ce_que_tu_sais_utilisateur", title: "RELATION À L'INTERLOCUTEUR", baseScore: 650, group: "canon" },
  { key: "timeline", title: "TIMELINE CANONIQUE PERTINENTE", baseScore: 700, group: "canon", required: true },
  { key: "sujets_sensibles", title: "SUJETS SENSIBLES PERTINENTS", baseScore: 360, group: "canon" },
  { key: "references_intellectuelles", title: "RÉFÉRENCES INTELLECTUELLES", baseScore: 260, group: "canon" },
];

function normalizeForComparison(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function keywords(value: string): Set<string> {
  return new Set(normalizeForComparison(value).split(" ").filter((token) => token.length >= 4));
}

function shingleSet(value: string, width = 5): Set<string> {
  const tokens = normalizeForComparison(value).split(" ").filter(Boolean);
  const out = new Set<string>();
  for (let index = 0; index <= tokens.length - width; index += 1) {
    out.add(tokens.slice(index, index + width).join(" "));
  }
  return out;
}

/** Above every field base score: timeline titles relevant to the question fill the canon room first. */
const TIMELINE_TITLE_PRIORITY = 1_000;
/** A question word counts fully when at most this many titles carry it, then proportionally less. */
const TIMELINE_RARE_TERM_TITLES = 3;
const TIMELINE_TITLE_MIN_RELEVANCE = 90;
const TIMELINE_PRIORITY_TITLES = 4;
/** Function words (accents removed) that never make a title relevant to a question. */
const TITLE_STOPWORDS = new Set(["chez", "avec", "dans", "pour", "vous", "nous", "quand", "comme", "tout", "toute", "tous", "cette", "etre", "avoir", "fait", "faire", "encore", "aussi", "alors", "donc", "bien", "juste", "avant", "apres", "moins", "plus", "votre", "notre", "leur", "leurs", "elle", "elles", "celui", "cela", "sans", "sous", "vers", "entre", "meme", "tres", "puis", "etait", "avais", "avait", "avez", "sont", "suis"]);
/** One named sensitive subject at most, short enough to leave room for the titles. */
const SENSITIVE_SUBJECT_PRIORITY = 2_000;
const SENSITIVE_SUBJECT_MAX_CHARS = 500;

type ComparisonProfile = { normalized: string; terms: Set<string>; shingles: Set<string> };

// The editorial sheet is identical from one turn to the next: analysing each
// unit once instead of once per comparison removes the quadratic cost that
// delayed every live turn by ~0.8 s. Profiles are read-only.
const comparisonProfiles = new Map<string, ComparisonProfile>();
const COMPARISON_PROFILE_CACHE_LIMIT = 4_000;

function comparisonProfile(text: string): ComparisonProfile {
  const cached = comparisonProfiles.get(text);
  if (cached) return cached;
  const profile = { normalized: normalizeForComparison(text), terms: keywords(text), shingles: shingleSet(text) };
  if (comparisonProfiles.size >= COMPARISON_PROFILE_CACHE_LIMIT) comparisonProfiles.clear();
  comparisonProfiles.set(text, profile);
  return profile;
}

function duplicateOf(text: string, selected: CandidateUnit[]): CandidateUnit | null {
  const { normalized, shingles, terms: lexicalTerms } = comparisonProfile(text);
  if (normalized.length < 20) return null;
  for (const candidate of selected) {
    const { normalized: other, terms: otherTerms, shingles: otherShingles } = comparisonProfile(candidate.text);
    // A separator normalizes to empty and is contained in every passage.
    // Apply the same evidence threshold on both sides of the comparison.
    if (other.length < 20) continue;
    if (other.includes(normalized) || normalized.includes(other)) return candidate;
    // A field sent whole holds most of the sheet's vocabulary: shared words prove nothing
    // there, only a copied passage (five-word overlap below) does.
    if (!candidate.whole) {
      let sharedTerms = 0;
      lexicalTerms.forEach((value) => { if (otherTerms.has(value)) sharedTerms += 1; });
      const lexicalContainment = sharedTerms / Math.max(1, Math.min(lexicalTerms.size, otherTerms.size));
      if (Math.min(lexicalTerms.size, otherTerms.size) >= 8 && lexicalContainment >= 0.82) return candidate;
    }
    if (!shingles.size) continue;
    let common = 0;
    shingles.forEach((value) => { if (otherShingles.has(value)) common += 1; });
    const containment = common / Math.max(1, Math.min(shingles.size, otherShingles.size));
    // Five-word overlap remains highly discriminating; a 55% containment
    // catches lightly rephrased copies (dates/adverbs changed) without treating
    // two passages that merely share a subject as duplicates.
    if (containment >= 0.55) return candidate;
  }
  return null;
}

function splitUnits(text: string): string[] {
  const clean = text.replace(/\r/g, "").trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n\s*\n+/).map((value) => value.trim()).filter(Boolean);
  const out: string[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.length <= 650) {
      out.push(paragraph);
      continue;
    }
    const lines = paragraph.split(/\n(?=(?:[-*•]|\d+[.)]|NIVEAU\b))/i).map((value) => value.trim()).filter(Boolean);
    if (lines.length > 1) out.push(...lines);
    else {
      const sentences = paragraph.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g)?.map((value) => value.trim()).filter(Boolean) ?? [paragraph];
      let buffer = "";
      for (const sentence of sentences) {
        const candidate = buffer ? `${buffer} ${sentence}` : sentence;
        if (candidate.length > 620 && buffer) {
          out.push(buffer);
          buffer = sentence;
        } else buffer = candidate;
      }
      if (buffer) out.push(buffer);
    }
  }
  return out;
}

function splitDedupUnits(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?…])\s+|;\s+/)
    .map((value) => value.trim())
    .filter(Boolean);
}

/**
 * Keeps the parts that are new, with their own separators (« ; », line breaks): re-joining them with a space lost
 * the « ; » and made a whole section look cut (souvenirs lot 2, point 4). A part dropped as a duplicate takes its
 * separator with it; a dangling « ; » at the end becomes a full stop.
 */
function retainNovelContent(text: string, selected: CandidateUnit[]): {
  text: string;
  removedChars: number;
  keptBy?: CandidateUnit;
} {
  const pieces = text.split(/(\n+|(?<=[.!?…])\s+|\s*;\s+)/);
  let out = "";
  let removedChars = 0;
  let keptBy: CandidateUnit | undefined;
  for (let index = 0; index < pieces.length; index += 2) {
    const part = pieces[index].trim();
    const separator = pieces[index + 1] ?? "";
    if (!part) continue;
    const duplicate = duplicateOf(part, selected);
    if (duplicate) {
      removedChars += part.length;
      keptBy ??= duplicate;
    } else {
      out += part + separator;
    }
  }
  return { text: out.trim().replace(/;$/, "."), removedChars, keptBy };
}

/** Whitespace-insensitive length: spacing normalised by `capAtBoundary` is not content removed. */
const contentLength = (value: string) => value.replace(/\s+/g, " ").trim().length;

function capAtBoundary(value: string, maxChars: number): string {
  const clean = value
    .replace(/[\t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (clean.length <= maxChars) return clean;
  const slice = clean.slice(0, Math.max(0, maxChars - 1)).trimEnd();
  const sentenceEnd = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
  if (sentenceEnd >= Math.floor(maxChars * 0.45)) return slice.slice(0, sentenceEnd + 1);
  const wordEnd = slice.lastIndexOf(" ");
  // A lone ellipsis would still append a section header past the budget.
  const head = slice.slice(0, Math.max(0, wordEnd)).trim();
  return head ? `${head}…` : "";
}

function cleanRagContent(value: string): string {
  return value
    // Chunk header from sync-notion: archive metadata, not something the character remembers.
    .replace(/^\s*Personnage\s*:[^|\n]*(?:\|\s*Archétype\s*:[^|\n]*)?(?:\|\s*Partie\s+\d+\s*\/\s*\d+\s*)?/gim, "")
    .replace(/\bPartie\s+\d+\s*\/\s*\d+\b\s*[:—-]?/gi, "")
    .replace(/^\s*\[[^\]]+\]\s*/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreText(text: string, queryTerms: Set<string>, baseScore: number, sourceKey: string): number {
  const unitTerms = keywords(text);
  let overlap = 0;
  queryTerms.forEach((term) => { if (unitTerms.has(term)) overlap += 1; });
  const recentTimelineBoost = sourceKey === "timeline" && /aujourd|hier|cinq jours|jour 4|retour|police/i.test(text) ? 260 : 0;
  return baseScore + overlap * 90 + recentTimelineBoost;
}

interface ProtectedSection { key: string; title: string; content: string; whole?: boolean }

/** A field sent whole is no longer a selection: its title drops « pertinent(e)(s) ». */
const WHOLE_FIELD_TITLES: Record<string, string> = {
  timeline: "TIMELINE CANONIQUE",
  sujets_sensibles: "SUJETS SENSIBLES",
};

function staticSize(units: Array<Pick<CandidateUnit, "sourceKey" | "title" | "text" | "whole">>, canonicalName: string): number {
  const core = renderGroupedStatic(units as CandidateUnit[], 'core', canonicalName);
  const canon = renderGroupedStatic(units as CandidateUnit[], 'canon', canonicalName);
  return (core ? `\n\n# NOYAU DE ${canonicalName.toLocaleUpperCase('fr')}\n${core}`.length : 0)
    + (canon ? `\n\n# CANON PERTINENT\n${canon}`.length : 0);
}

const protectedSize = (sections: ProtectedSection[], canonicalName: string) =>
  staticSize(sections.map(section => ({ sourceKey: section.key, title: section.title, text: section.content, whole: section.whole })), canonicalName);

/**
 * The speaking manner gives up trailing paragraphs, last first, only as far as
 * the established facts need. Its opening and the speech-state list (read by
 * the turn's speech directive) are never touched.
 */
function boundSpeakingManner(manner: string, fits: (candidate: string) => boolean): { content: string; dropped: string[] } {
  const blocks = manner.replace(/\r\n?/g, "\n").split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  let keepAtLeast = 1;
  blocks.forEach((block, index) => { if (/^- .+ : /m.test(block)) keepAtLeast = index + 1; });
  const dropped: string[] = [];
  while (blocks.length > keepAtLeast && !fits(blocks.join("\n\n"))) dropped.unshift(blocks.pop()!);
  return dropped.length ? { content: blocks.join("\n\n"), dropped } : { content: manner, dropped };
}

/**
 * Lot K1 — one unit per timeline title, so the titles the question touches are
 * the ones kept (« Emma te tend le couteau pour le chevreuil »), instead of the
 * first lines of one period. Each title keeps its period heading for rendering.
 */
function timelineTitleUnits(timeline: string): Array<{ text: string; group?: string }> {
  const out: Array<{ text: string; group?: string }> = [];
  for (const paragraph of timeline.replace(/\r/g, "").split(/\n\s*\n+/).map(value => value.trim()).filter(Boolean)) {
    const lines = paragraph.split("\n").map(value => value.trim()).filter(Boolean);
    const titles = lines.filter(line => /^SOUVENIR\b/.test(line));
    if (!titles.length) {
      splitUnits(paragraph).forEach(text => out.push({ text }));
      continue;
    }
    const heading = lines.filter(line => !/^SOUVENIR\b/.test(line)).join(" ");
    titles.forEach(text => out.push({ text, group: heading || undefined }));
  }
  return out;
}

/** A budget decision the player-side trace must show: nothing the sheet holds leaves the prompt unannounced. */
export interface PromptBudgetWarning {
  code: "canon_squeezed" | "souvenirs_evinces" | "memoire_evincee" | "canon_evince" | "reply_block_too_long" | "proxy_limit_exceeded" | "core_enlarged";
  message: string;
}

/**
 * Cadre de l'appel lot 2: the « Comment tu réponds » block brings its own room.
 * The core and the whole context grow by exactly its rendered size, so every
 * other section keeps the room it had without the block; no block, no change.
 */
function sentReplyBlock(character: CharacterPrompt): { content: string; room: number } | null {
  const block = characterReplyBlock(character);
  if (!block || block.tooLong) return null;
  return { content: block.content, room: `\n\n## ${REPLY_BLOCK_TITLE}\n${block.content}`.length };
}

function protectedCharacterSections(character: CharacterPrompt, establishedFacts = false, canonicalName = character.name ?? "", wholeManner = false): {
  sections: ProtectedSection[];
  yielded: string[];
  warnings: PromptBudgetWarning[];
} {
  const present = character.situation_summary.trim();
  const lived = characterLivedImpact(character);
  const reply = sentReplyBlock(character);
  const base = (facts: string | null, manner?: string): ProtectedSection[] => [
    ...(present ? [{ key: 'situation_summary', title: PRESENT_TITLE, content: present }] : []),
    ...(facts ? [{ key: 'faits_etablis', title: ESTABLISHED_FACTS_TITLE, content: facts }] : []),
    ...(lived ? [{ key: 'vecu', title: LIVED_IMPACT_TITLE, content: lived.content }] : []),
    ...characterEmbodiment(character).map(section => section.key === 'maniere_de_parler' && manner !== undefined
      ? { ...section, content: manner } : section),
    ...(reply ? [{ key: 'comment_tu_reponds', title: REPLY_BLOCK_TITLE, content: reply.content }] : []),
  ];
  const extracted = establishedFacts ? characterEstablishedFacts(character)?.content ?? null : null;
  const facts = extracted ? `${ESTABLISHED_FACTS_USAGE_LINE}\n${extracted}` : null;
  if (!facts) return { sections: base(null), yielded: [], warnings: [] };
  const limit = OPTIMIZED_V3_LIMITS.staticChars + OPTIMIZED_V3_LIMITS.establishedFactsExtraChars + (reply?.room ?? 0);
  const fitsWith = (room: number) => (manner: string) => protectedSize(base(facts, manner), canonicalName) + room <= limit;
  const manner = character.maniere_de_parler?.trim() ?? "";
  // Compression de la fiche lot 1: above « Actuel » the sheet brings its own room,
  // so the speaking manner no longer yields to the facts.
  if (wholeManner) return { sections: base(facts), yielded: [], warnings: [] };
  // Priority: facts, then the relevant canon, then the speaking manner (which yields first).
  let bounded = boundSpeakingManner(manner, fitsWith(OPTIMIZED_V3_LIMITS.minCanonChars));
  const warnings: PromptBudgetWarning[] = [];
  if (!fitsWith(0)(bounded.content)) bounded = boundSpeakingManner(manner, fitsWith(0));
  // Too long for the usual room whatever yields: nothing is taken away, the core grows (`core_enlarged`).
  if (!fitsWith(0)(bounded.content)) return { sections: base(facts), yielded: [], warnings };
  if (!fitsWith(OPTIMIZED_V3_LIMITS.minCanonChars)(bounded.content)) {
    warnings.push({
      code: "canon_squeezed",
      message: `Les faits établis (${facts.length} car.) et la manière de parler restante ne laissent presque aucune place au canon pertinent (moins de ${OPTIMIZED_V3_LIMITS.minCanonChars} car.).`,
    });
  }
  return { sections: base(facts, bounded.content), yielded: bounded.dropped, warnings };
}

function selectStaticUnits(character: CharacterPrompt, query: string, contract: string, canonicalName: string, establishedFacts: boolean, level: SheetCompressionLevel = COMPILER_FALLBACK_SHEET_COMPRESSION): { selected: SelectedUnit[]; all: SelectedUnit[]; warnings: PromptBudgetWarning[]; limit: number; whole: ProtectedSection[]; wholeRoom: number; extraRoom: number } {
  const queryTerms = keywords(query);
  const candidates: CandidateUnit[] = [];
  const wholeManner = SHEET_COMPRESSION_WHOLE_FIELDS[level].length > 0;
  const protectedCore = protectedCharacterSections(character, establishedFacts, canonicalName, wholeManner);
  const hasFacts = protectedCore.sections.some(section => section.key === 'faits_etablis');
  const withoutProtected = withoutCharacterReplyBlock(withoutCharacterLivedImpact(withoutCharacterEmbodiment(character)));
  const staticLimit = OPTIMIZED_V3_LIMITS.staticChars + (hasFacts ? OPTIMIZED_V3_LIMITS.establishedFactsExtraChars : 0)
    + (sentReplyBlock(character)?.room ?? 0);
  const selectable = hasFacts ? withoutEstablishedFacts(withoutProtected) : withoutProtected;
  // Compression de la fiche lot 1: the fields of the level go whole, in sheet order,
  // without what the protected sections already carry (facts, lived, motive, reply block).
  const wholeKeys = new Set<string>(SHEET_COMPRESSION_WHOLE_FIELDS[level]);
  const whole: ProtectedSection[] = FIELD_SPECS
    .filter(spec => wholeKeys.has(spec.key))
    .map(spec => ({ key: spec.key, title: WHOLE_FIELD_TITLES[spec.key] ?? spec.title, content: (selectable[spec.key] ?? "").trim(), whole: true }))
    .filter(section => section.content);
  // Their own room: exactly what they (and the speaking manner given back whole) add to
  // the rendered core of « Actuel », nothing taken from the rest. The core of « Actuel » counts
  // for its limit at most: above it, a sheet sent whole brings the difference too. Otherwise a
  // longer « Situation actuelle » made every turn throw, and Emma only said rescue lines (28 Dec 2026).
  const wholeRoom = wholeManner
    ? protectedSize([...protectedCore.sections, ...whole], canonicalName)
      - Math.min(staticLimit, protectedSize(protectedCharacterSections(character, establishedFacts, canonicalName).sections, canonicalName))
    : 0;
  FIELD_SPECS.forEach((spec, fieldIndex) => {
    // The current scene is one atomic editorial unit, never a relevance candidate.
    if (spec.key === 'situation_summary') return;
    if (wholeKeys.has(spec.key)) return;
    if (hasFacts && spec.key === 'timeline') {
      const titleUnits = timelineTitleUnits(selectable.timeline || "");
      // Match the question against the title itself, not the place and time of day shared by many titles.
      const titleTerms = titleUnits.map(unit => keywords(unit.group ? unit.text.slice(unit.text.lastIndexOf(" — ") + 3) : unit.text));
      // A word found in many titles (« chalet », « vous ») says little: rare words carry the match.
      const frequency = new Map<string, number>();
      titleTerms.forEach(terms => terms.forEach(term => frequency.set(term, (frequency.get(term) ?? 0) + 1)));
      titleUnits.forEach((unit, unitIndex) => {
        const base = spec.baseScore - fieldIndex;
        let relevance = 0;
        titleTerms[unitIndex].forEach(term => {
          if (queryTerms.has(term) && !TITLE_STOPWORDS.has(term)) relevance += 90 * Math.min(1, TIMELINE_RARE_TERM_TITLES / (frequency.get(term) ?? 1));
        });
        candidates.push({
          id: `static:timeline:${unitIndex}`,
          source: "static",
          sourceKey: spec.key,
          title: spec.title,
          text: unit.text,
          group: unit.group,
          order: unitIndex,
          // A title the question touches goes before any other relevance fragment;
          // without any, the most recent titles (end of the sheet) come first.
          score: (unit.group && relevance >= TIMELINE_TITLE_MIN_RELEVANCE ? TIMELINE_TITLE_PRIORITY : base) + relevance + unitIndex * 0.01,
        });
      });
      return;
    }
    splitUnits(selectable[spec.key] || "").forEach((text, unitIndex) => {
      // A lone heading or separator (« --- », a title without its paragraph) carries nothing.
      if (hasFacts && normalizeForComparison(text).length < 20) return;
      const base = spec.baseScore - unitIndex * 3 - fieldIndex;
      let score = scoreText(text, queryTerms, base, spec.key);
      // Lot K1: the sensitive subject the question names by its own label (« - Mona : … »)
      // goes with the relevant timeline titles, before the generic fragments.
      const label = spec.key === "sujets_sensibles" ? text.match(/^[-*•]\s*([^:\n]{2,40}?)\s*:/)?.[1] : undefined;
      if (hasFacts && label && text.length <= SENSITIVE_SUBJECT_MAX_CHARS && [...keywords(label)].some(term => queryTerms.has(term))) {
        score += SENSITIVE_SUBJECT_PRIORITY - base;
      }
      candidates.push({
        id: `static:${spec.key}:${unitIndex}`,
        source: "static",
        sourceKey: spec.key,
        title: spec.title,
        text,
        score,
      });
    });
  });
  const protectedUnits: SelectedUnit[] = [...protectedCore.sections, ...whole].map(section => ({
    id: `static:${section.key}:${section.whole ? 'whole' : 'protected'}`, source: 'static', sourceKey: section.key,
    title: section.title, text: section.content, score: 10_000, status: 'selected',
    originalChars: section.content.length, removedChars: 0, reason: 'included',
    ...(section.whole ? { whole: true } : {}),
  }));
  const selected: CandidateUnit[] = [...protectedUnits];
  const decisions = new Map<string, SelectedUnit>();
  protectedUnits.forEach(unit => decisions.set(unit.id, unit));
  const yieldedUnits: SelectedUnit[] = protectedCore.yielded.map((text, index) => ({
    id: `static:maniere_de_parler:yielded:${index}`, source: 'static', sourceKey: 'maniere_de_parler',
    title: 'MANIÈRE DE PARLER', text, score: 0, status: 'budget',
    originalChars: text.length, removedChars: text.length, reason: 'budget',
  }));
  const contractReference: CandidateUnit = {
    id: "contract:conversation",
    source: "contract",
    sourceKey: "technical_rules",
    title: "Contrat de conversation",
    text: contract,
    score: 10_000,
  };
  // A sheet never silences its character: compulsory texts above the limit bring their own room, and it is said.
  // When they fill it exactly, the passages picked for the question still get their minimum.
  const compulsoryChars = staticSize(selected, canonicalName);
  const enlarged = compulsoryChars > staticLimit + wholeRoom || (compulsoryChars === staticLimit + wholeRoom && candidates.length > 0);
  const extraRoom = enlarged ? compulsoryChars + (candidates.length ? OPTIMIZED_V3_LIMITS.minCanonChars : 0) - staticLimit - wholeRoom : 0;
  const staticLimitWithWhole = staticLimit + wholeRoom + extraRoom;
  const warnings = [...protectedCore.warnings];
  if (compulsoryChars > staticLimit + wholeRoom) {
    warnings.push({
      code: "core_enlarged",
      message: `Noyau agrandi : les textes obligatoires de la fiche font ${compulsoryChars} car. pour ${staticLimit + wholeRoom} prévus. Le personnage les reçoit en entier ; resserrer « Situation actuelle » ou « Manière de parler » dans Notion raccourcirait la demande.`,
    });
  }
  const trySelect = (candidate: CandidateUnit) => {
    if (decisions.has(candidate.id)) return;
    const novelty = retainNovelContent(candidate.text, [contractReference]);
    if (!novelty.text) {
      decisions.set(candidate.id, {
        ...candidate,
        status: "duplicate_static",
        keptBy: contractReference.id,
        originalChars: candidate.text.length,
        removedChars: candidate.text.length,
        reason: "duplicate",
      });
      return;
    }
    const effective = { ...candidate, text: novelty.text };
    const duplicate = duplicateOf(effective.text, selected);
    if (duplicate) {
      decisions.set(candidate.id, { ...effective, status: "duplicate_static", keptBy: duplicate.id, originalChars: candidate.text.length, removedChars: candidate.text.length, reason: "duplicate" });
      return;
    }
    if (staticSize([...selected, effective], canonicalName) > staticLimitWithWhole) {
      decisions.set(candidate.id, { ...effective, status: "budget", originalChars: candidate.text.length, removedChars: novelty.removedChars, reason: "budget" });
      return;
    }
    selected.push(effective);
    decisions.set(candidate.id, {
      ...effective,
      status: "selected",
      originalChars: candidate.text.length,
      removedChars: novelty.removedChars,
      reason: novelty.removedChars ? "merged_new_sentences" : "included",
      ...(novelty.keptBy ? { keptBy: novelty.keptBy.id } : {}),
    });
  };

  // Timeline wins duplicate arbitration even though it is rendered later in
  // the human-readable prompt. This preserves the declared factual priority.
  const requiredSpecs = FIELD_SPECS
    .filter((item) => item.required)
    .sort((a, b) => Number(b.key === "timeline") - Number(a.key === "timeline"));
  // Lot K1: the timeline titles and sensitive subjects the question touches come
  // before the other fields' generic fragments, a few at most.
  candidates.filter((candidate) => candidate.sourceKey === "sujets_sensibles" && candidate.score >= SENSITIVE_SUBJECT_PRIORITY)
    .sort((a, b) => b.score - a.score).slice(0, 1).forEach(trySelect);
  candidates.filter((candidate) => candidate.sourceKey === "timeline" && candidate.score >= TIMELINE_TITLE_PRIORITY)
    .sort((a, b) => b.score - a.score).slice(0, TIMELINE_PRIORITY_TITLES).forEach(trySelect);
  for (const spec of requiredSpecs) {
    const best = candidates.filter((candidate) => candidate.sourceKey === spec.key).sort((a, b) => b.score - a.score)[0];
    if (best) trySelect(best);
  }
  candidates.sort((a, b) => b.score - a.score).forEach(trySelect);
  const selectedIds = new Set(selected.map((candidate) => candidate.id));
  const selectedWithStatus = [...decisions.values()].filter((candidate) => selectedIds.has(candidate.id));
  const all = [...protectedUnits, ...yieldedUnits, ...candidates.map((candidate) => decisions.get(candidate.id) ?? {
    ...candidate,
    status: "lower_rank" as const,
    originalChars: candidate.text.length,
    removedChars: 0,
    reason: "lower_rank" as const,
  })];
  return { selected: selectedWithStatus, all, warnings, limit: staticLimitWithWhole, whole, wholeRoom, extraRoom };
}

function renderGroupedStatic(units: CandidateUnit[], group: "core" | "canon", characterName: string): string {
  const blocks: string[] = [];
  if (group === 'core') {
    const motive = units.find(unit => unit.sourceKey === 'moteur_intime');
    if (motive) blocks.push(`## ${motive.title}\n${motive.text}`);
    const lived = units.find(unit => unit.sourceKey === 'vecu');
    if (lived) blocks.push(`## ${lived.title}\n${lived.text}`);
  }
  for (const spec of FIELD_SPECS) {
    // A field sent whole sits in the core, in sheet order, whatever its usual group.
    const own = units.filter((unit) => unit.sourceKey === spec.key && (unit.whole ? group === "core" : spec.group === group));
    const grouped = own.some((unit) => unit.order !== undefined);
    const parts: string[] = [];
    let heading: string | undefined;
    for (const unit of grouped ? [...own].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : own) {
      if (grouped && unit.group && unit.group !== heading) parts.push(unit.group);
      heading = unit.group;
      parts.push(unit.text);
    }
    const baseTitle = own.find((unit) => unit.whole)?.title ?? spec.title;
    const title = baseTitle === "INVARIANTS DU PERSONNAGE"
      ? `INVARIANTS DE ${characterName.toLocaleUpperCase("fr")}`
      : baseTitle;
    if (parts.length) blocks.push(`## ${title}\n${parts.join("\n")}`);
    if (spec.group !== group) continue;
    if (spec.key === 'maniere_de_parler') {
      // Cadre de l'appel lot 2: how the character answers sits right after how it speaks.
      const reply = units.find(unit => unit.sourceKey === 'comment_tu_reponds');
      if (reply) blocks.push(`## ${reply.title}\n${reply.text}`);
    }
    if (spec.key === 'situation_summary') {
      // Established facts sit right after the present, before identity and voice.
      const facts = units.find(unit => unit.sourceKey === 'faits_etablis');
      if (facts) blocks.push(`## ${facts.title}\n${facts.text}`);
    }
  }
  return blocks.join("\n\n");
}

export function buildOptimizedPromptAssembly(input: OptimizedPromptInput): MaxPromptAssemblyTrace {
  if (!input.character) throw new Error("Fiche personnage absente : génération interdite");
  const establishedFacts = input.establishedFacts ?? ESTABLISHED_FACTS_DEFAULT;
  // Read at call time: the awaited call is the one taking place (in memory, the sheet is untouched).
  const character = input.character;
  const canonicalName = character.name?.trim() || input.characterName.trim();
  if (!canonicalName) throw new Error("Fiche personnage incohérente : identité absente");
  const firstName = canonicalName.split(/\s+/)[0].toLocaleLowerCase("fr");
  if (firstName !== input.characterName.trim().split(/\s+/)[0].toLocaleLowerCase("fr")) {
    throw new Error("Fiche personnage incohérente : attribution incorrecte");
  }
  const contract = conversationContract(canonicalName, input.identityInvariant, input.instructionHierarchy !== false);
  const memory = normalizeConversationMemory(input.conversationMemory);
  const query = [input.userMessage, ...memorySearchTerms(memory)].join(" ");
  const sheetCompression = input.sheetCompression ?? COMPILER_FALLBACK_SHEET_COMPRESSION;
  const staticSelection = selectStaticUnits(character, query, contract, canonicalName, establishedFacts, sheetCompression);
  const replyBlock = characterReplyBlock(character);
  const replyRoom = sentReplyBlock(character)?.room ?? 0;
  const referenceText = input.referenceLines ? `\n\n${input.referenceLines}` : "";
  const contextLimitChars = OPTIMIZED_V3_LIMITS.generatedContextChars + replyRoom + staticSelection.wholeRoom + staticSelection.extraRoom + referenceText.length;
  // The examples' room is added after the floor too: a very long history never takes it from the other sections.
  let systemLimit = Math.max(2_000, contextLimitChars - referenceText.length - input.historyChars) + referenceText.length;
  const core = renderGroupedStatic(staticSelection.selected, "core", canonicalName);
  if (!core) throw new Error("Fiche personnage incohérente : noyau éditorial vide");
  const canon = renderGroupedStatic(staticSelection.selected, "canon", canonicalName);
  const contractUnit: SelectedUnit = {
    id: "contract:conversation",
    source: "contract",
    sourceKey: "technical_rules",
    title: "Contrat de conversation",
    text: contract,
    score: 10_000,
    status: "selected",
    originalChars: contract.length,
    removedChars: 0,
    reason: "included",
  };
  // Compression de la fiche lot 1: the turn sections (memory, state, directive…) are not
  // trimmed against the fields sent whole, so they keep their place at every level; the
  // souvenirs, which are sheet text, are still deduplicated against everything sent.
  const selectedForDedup: CandidateUnit[] = [contractUnit, ...staticSelection.selected.filter((unit) => !unit.whole).map((unit) => ({ ...unit }))];
  const unitDecisions: SelectedUnit[] = [contractUnit, ...staticSelection.all];
  const injectedSections: MaxPromptAssemblyTrace["injectedSections"] = [];
  const budgetSections: NonNullable<MaxPromptAssemblyTrace["budget"]>["sections"] = [];
  let prompt = contract;
  budgetSections.push({
    key: "technical_rules",
    title: "Contrat de conversation",
    chars: prompt.length,
    originalChars: prompt.length,
    included: true,
    truncated: false,
  });

  // Souvenirs lot 1: the souvenirs are chosen before any section is written, so their
  // room can be reserved. The memory dedup below only shortens them, so this first
  // pass (without memory) is an upper bound of what the section will need.
  const selectRag = (memoryRefs: CandidateUnit[]) => {
    const decisions: SelectedUnit[] = [];
    const ragSelected: CandidateUnit[] = [];
    let ragUsed = RAG_USAGE_LINE.length + 2; // the usage line shares the souvenirs budget
    const blocks: string[] = [];
    for (const candidate of input.ragCandidates ?? []) {
      const clean = cleanRagContent(candidate.content);
      const unit: CandidateUnit = {
        id: candidate.id,
        source: "rag",
        sourceKey: "rag_candidate",
        title: "Souvenir",
        text: clean,
        score: Math.max(0, 1_000 - candidate.rank),
        rank: candidate.rank,
      };
      const afterStatic = retainNovelContent(clean, staticSelection.selected);
      if (!afterStatic.text) {
        decisions.push({ ...unit, status: "duplicate_static", keptBy: afterStatic.keptBy?.id, originalChars: clean.length, removedChars: clean.length, reason: "duplicate" });
        continue;
      }
      const afterMemory = retainNovelContent(afterStatic.text, memoryRefs);
      if (!afterMemory.text) {
        decisions.push({ ...unit, status: "duplicate_memory", keptBy: afterMemory.keptBy?.id, originalChars: clean.length, removedChars: clean.length, reason: "duplicate" });
        continue;
      }
      const afterRag = retainNovelContent(afterMemory.text, ragSelected);
      if (!afterRag.text) {
        decisions.push({ ...unit, status: "lower_rank", keptBy: afterRag.keptBy?.id, originalChars: clean.length, removedChars: clean.length, reason: "lower_rank" });
        continue;
      }
      if (ragSelected.length >= OPTIMIZED_V3_LIMITS.ragItems) {
        decisions.push({ ...unit, status: "lower_rank", originalChars: clean.length, removedChars: clean.length - afterRag.text.length, reason: "lower_rank" });
        continue;
      }
      const room = Math.min(OPTIMIZED_V3_LIMITS.ragItemChars, OPTIMIZED_V3_LIMITS.ragChars - ragUsed);
      if (afterRag.text.length > room) {
        decisions.push({ ...unit, status: "budget", originalChars: clean.length, removedChars: clean.length - afterRag.text.length, reason: "budget" });
        continue;
      }
      const removedChars = Math.max(0, clean.length - afterRag.text.length);
      const selected = { ...unit, text: afterRag.text, memoryRefs: orderedMemoryRefs([candidate.content]) };
      ragSelected.push(selected);
      blocks.push(`Souvenir ${ragSelected.length}\n${afterRag.text}`);
      ragUsed += afterRag.text.length;
      decisions.push({
        ...selected,
        status: "selected",
        originalChars: clean.length,
        removedChars,
        reason: removedChars ? "merged_new_sentences" : "included",
        ...((afterStatic.keptBy || afterMemory.keptBy || afterRag.keptBy)
          ? { keptBy: (afterStatic.keptBy || afterMemory.keptBy || afterRag.keptBy)?.id }
          : {}),
      });
    }
    return { decisions, selected: ragSelected, text: blocks.length ? [RAG_USAGE_LINE, ...blocks].join("\n\n") : "" };
  };

  const memoryText = formatConversationMemoryForPrompt(memory, canonicalName, OPTIMIZED_V3_LIMITS.memoryChars, OPTIMIZED_V3_LIMITS.establishedMemoryChars);
  const summaryText = formatSessionSummaryForPrompt(input.sessionSummary);
  const reservation = OPTIMIZED_V3_SECTION_RESERVATIONS;
  const sectionTitles: Record<string, string> = {
    character_state: "ÉTAT DU PERSONNAGE À CE TOUR",
    conversation_memory: "HISTORIQUE DE LA CONVERSATION",
    session_summary: SESSION_SUMMARY_TITLE,
    character_canon: "CANON PERTINENT",
    rag_context: "SOUVENIRS COMPLÉMENTAIRES",
  };
  const reservedText: Record<string, string> = {
    character_state: input.characterState?.trim() ?? "",
    conversation_memory: memoryText.trim(),
    session_summary: summaryText,
    character_canon: canon.trim(),
    rag_context: selectRag([]).text,
  };
  // Room still owed to the reserved sections not written yet: a section's own text,
  // capped by its reservation, plus its heading. An empty section reserves nothing.
  const pendingReservations = new Map<string, number>();
  if (reservation.enabled) {
    for (const [key, cap] of Object.entries(reservation.sections)) {
      const text = reservedText[key];
      if (text) pendingReservations.set(key, Math.min(cap, text.length) + `\n\n# ${sectionTitles[key]}\n`.length);
    }
  }
  // Lot 5: what the player has just watched still comes before the souvenirs,
  // so the two video sections may use the souvenirs' reserved room (never the reverse).
  const mayUseRagReservation = new Set(["post_video", "watched_videos"]);
  const owedAfter = (key: string) => {
    let owed = 0;
    pendingReservations.forEach((chars, owner) => {
      if (owner === key) return;
      if (owner === "rag_context" && mayUseRagReservation.has(key)) return;
      owed += chars;
    });
    return owed;
  };

  const append = (key: string, title: string, raw: string | undefined, cap: number, source: CandidateUnit["source"]) => {
    // The core is never squeezed by a reservation (the limit moves rather than shrink it).
    // Whatever happens next, this section no longer holds room for itself.
    const owed = key === "character_core" ? 0 : owedAfter(key);
    pendingReservations.delete(key);
    const original = raw?.trim() ?? "";
    if (!original) {
      budgetSections.push({ key, title, chars: 0, originalChars: 0, included: false, truncated: false, omissionReason: "section_vide" });
      return "";
    }
    const cappedOriginal = source === 'static' ? original : key === "rag_context"
      ? trimRagContextToWholeSouvenirs(original, cap)
      : capAtBoundary(original, cap);
    // The shared frame and watched videos block must retain the same facts and
    // wording as the GM's; lexical overlap is not redundancy here.
    // The already-said block quotes the character on purpose: trimming it against the
    // sheet or the memory would drop exactly the sentences it must not repeat.
    const sharedFrame = key === "experience_frame" || key === "watched_videos" || key === "already_said";
    const novelty = sharedFrame || source === "static" || source === "rag"
      ? { text: cappedOriginal, removedChars: 0, keptBy: undefined }
      : retainNovelContent(cappedOriginal, selectedForDedup);
    const content = novelty.text;
    // Static sections are rendered from the very units already registered as
    // canonical references. Comparing the rendered block to those references
    // would incorrectly make the section a duplicate of itself.
    const duplicate = content ? (sharedFrame || source === "static" || source === "rag" ? null : duplicateOf(content, selectedForDedup)) : novelty.keptBy;
    const id = `${source}:${key}`;
    if (duplicate) {
      const status: UnitStatus = duplicate.source === "memory" ? "duplicate_memory" : "duplicate_static";
      unitDecisions.push({ id, source, sourceKey: key, title, text: cappedOriginal, score: 0, status, keptBy: duplicate.id, originalChars: original.length, removedChars: cappedOriginal.length, reason: "duplicate" });
      budgetSections.push({ key, title, chars: 0, originalChars: original.length, included: false, truncated: false, omissionReason: `doublon:${duplicate.id}` });
      return "";
    }
    const prefix = `\n\n# ${title}\n`;
    // The core is written before the examples: their room is not its own.
    const usableLimit = key === "character_core" ? systemLimit - referenceText.length : systemLimit;
    const remaining = usableLimit - prompt.length - prefix.length - owed;
    // All protected editorial units are in the core. Never normalize, shorten or omit it: when a long
    // conversation has consumed its room, the limit moves (`withinBudget` then says so in the trace).
    if (key === 'character_core' && content.length > remaining) systemLimit += content.length - remaining;
    const trimmedRag = key === "rag_context" ? trimRagContextToWholeSouvenirs(content, Math.max(0, remaining)) : "";
    const bounded = key === 'character_core' ? content : key === "rag_context"
      // The usage line alone, without any souvenir, is not worth a section.
      ? (/\bSouvenir \d+\n/.test(trimmedRag) ? trimmedRag : "")
      : capAtBoundary(content, Math.max(0, remaining));
    if (!bounded) {
      unitDecisions.push({ id, source, sourceKey: key, title, text: content, score: 0, status: "budget", originalChars: original.length, removedChars: novelty.removedChars, reason: "budget" });
      budgetSections.push({ key, title, chars: 0, originalChars: original.length, included: false, truncated: false, omissionReason: "budget_contexte_epuise" });
      return "";
    }
    prompt += `${prefix}${bounded}`;
    injectedSections.push({ key, title, content: bounded });
    // « Coupé » only when content was removed (length, truncation or duplicate), never for spacing or punctuation.
    const truncated = novelty.removedChars > 0 || contentLength(bounded) < contentLength(original);
    budgetSections.push({ key, title, chars: prefix.length + bounded.length, originalChars: original.length, included: true, truncated });
    const candidate: CandidateUnit = { id, source, sourceKey: key, title, text: bounded, score: 0 };
    // A core holding whole fields shares nearly every word with any sentence: as a
    // reference it would trim memory and turn sections at random. Its parts already are.
    if (!(key === "character_core" && staticSelection.whole.length)) selectedForDedup.push(candidate);
    unitDecisions.push({
      ...candidate,
      status: "selected",
      originalChars: original.length,
      removedChars: novelty.removedChars,
      reason: novelty.removedChars ? "merged_new_sentences" : "included",
      ...(novelty.keptBy ? { keptBy: novelty.keptBy.id } : {}),
    });
    return bounded;
  };

  append("character_core", `NOYAU DE ${canonicalName.toLocaleUpperCase("fr")}`, core, staticSelection.limit, "static");
  if (input.referenceLines) {
    // Romed's words, sent whole. Never a reference for the duplicates: a memory or a souvenir telling the same
    // fact must not be shortened because an example mentions it.
    prompt += referenceText;
    const heading = `# ${EXAMPLES_TITLE}\n`;
    const content = input.referenceLines.startsWith(heading) ? input.referenceLines.slice(heading.length) : input.referenceLines;
    injectedSections.push({ key: "reference_lines", title: EXAMPLES_TITLE, content });
    budgetSections.push({ key: "reference_lines", title: EXAMPLES_TITLE, chars: referenceText.length, originalChars: content.length, included: true, truncated: false });
    unitDecisions.push({ id: "static:reference_lines", source: "static", sourceKey: "reference_lines", title: EXAMPLES_TITLE, text: content, score: 0, status: "selected", originalChars: content.length, removedChars: 0, reason: "included" });
  }
  append("experience_frame", "CADRE DE L'APPEL — PRIORITAIRE", input.experienceFrame, OPTIMIZED_V3_LIMITS.frameChars, "runtime");
  append("relationship_directive", "DIRECTIVE RELATIONNELLE DU TOUR — PRIORITAIRE", input.relationshipDirective, OPTIMIZED_V3_LIMITS.relationshipChars, "runtime");
  append("speech_state", "PAROLE DU TOUR", input.speechState, 800, "runtime");
  append("character_state", sectionTitles.character_state, input.characterState, 900, "runtime");
  const runtime = [input.userRole ? `Interlocuteur : ${input.userRole}` : "", input.temporalContext || "", input.gmGuidance ? `Orientation de jeu : ${input.gmGuidance}` : "", input.guards || ""]
    .filter(Boolean).join("\n");
  append("runtime_context", "ÉTAT DU TOUR", runtime, OPTIMIZED_V3_LIMITS.runtimeChars, "runtime");
  append("already_said", ALREADY_SAID_TITLE, input.alreadySaid, ALREADY_SAID_MAX_SECTION_CHARS, "runtime");
  const memorySent = append("conversation_memory", sectionTitles.conversation_memory, memoryText, OPTIMIZED_V3_LIMITS.memoryChars + OPTIMIZED_V3_LIMITS.establishedMemoryChars, "memory");
  append("session_summary", sectionTitles.session_summary, summaryText, OPTIMIZED_V3_LIMITS.sessionSummaryChars, "memory");
  const canonSent = append("character_canon", sectionTitles.character_canon, canon, staticSelection.limit, "static");

  const rag = selectRag(selectedForDedup.filter((selected) => selected.source === "memory"));
  unitDecisions.push(...rag.decisions);
  // Lot 5 : ce que le joueur vient de voir passe avant les souvenirs complémentaires,
  // qui cèdent la place quand le contexte est plein (jamais l'inverse).
  append("post_video", "CONTEXTE POST-VIDÉO", input.postVideoContext, OPTIMIZED_V3_LIMITS.postVideoChars, "runtime");
  append("watched_videos", WATCHED_VIDEOS_SECTION_TITLE, input.watchedVideos, OPTIMIZED_V3_LIMITS.watchedVideosChars, "runtime");
  const ragSent = append("rag_context", sectionTitles.rag_context, rag.text, OPTIMIZED_V3_LIMITS.ragChars, "rag");
  // A souvenir is sent when its block made it into the final section, whole.
  const sentUnits = rag.selected.filter((_, index) => ragSent.includes(`Souvenir ${index + 1}\n`));
  const sentRagIds = sentUnits.map((unit) => unit.id);
  const sentMemoryRefs = [...new Set(sentUnits.flatMap((unit) => unit.memoryRefs ?? []))];
  // Extracts lot 18: each sent souvenir with its code and full text, to identify the one being told.
  const sentMemories = sentUnits.flatMap((unit) => {
    const ref = unit.memoryRefs?.[0];
    const content = (input.ragCandidates ?? []).find((candidate) => candidate.id === unit.id)?.content;
    return ref && content ? [{ ref, text: cleanRagContent(content) }] : [];
  });

  // Souvenirs lot 1: every removal of a turn section is announced, never silent.
  const turnWarnings: PromptBudgetWarning[] = [];
  if (rag.selected.length && sentRagIds.length < rag.selected.length) {
    turnWarnings.push({
      code: "souvenirs_evinces",
      message: `Souvenirs retirés faute de place : ${rag.selected.length - sentRagIds.length} sur ${rag.selected.length} retenus ne sont pas envoyés au personnage.`,
    });
  }
  if (memoryText.trim() && !memorySent) {
    const why = budgetSections.find((section) => section.key === "conversation_memory")?.omissionReason;
    if (why === "budget_contexte_epuise") turnWarnings.push({ code: "memoire_evincee", message: "Résumé de la conversation retiré faute de place : le personnage ne voit que les dernières répliques." });
  }
  if (canon.trim() && !canonSent) {
    turnWarnings.push({ code: "canon_evince", message: "Canon pertinent retiré faute de place : les passages de la fiche liés à la question ne sont pas envoyés." });
  }
  if (replyBlock?.tooLong) {
    turnWarnings.push({
      code: "reply_block_too_long",
      message: `Bloc « Comment tu réponds » non envoyé : ${replyBlock.content.length} car., au-delà de ${REPLY_BLOCK_MAX_CHARS}. Il reste lu comme le reste de son champ ; à resserrer dans Notion.`,
    });
  }
  // The proxy refuses an oversized request: the turn would fall back, so it must be said here.
  const requestChars = prompt.length + PROXY_LIMIT_APPENDED_MARGIN_CHARS + input.historyChars + input.userMessage.length;
  if (requestChars > PROXY_LLM_MAX_MESSAGE_CHARS) {
    turnWarnings.push({
      code: "proxy_limit_exceeded",
      message: `Prompt trop long pour proxy-llm : ≈ ${requestChars} car. avec l'historique, au-delà de ${PROXY_LLM_MAX_MESSAGE_CHARS}. Le personnage répondrait par la réplique de secours ; choisir un niveau de fiche plus court.`,
    });
  }
  const warnings = [...staticSelection.warnings, ...turnWarnings];

  const deliveredCore = injectedSections.find(section => section.key === 'character_core')?.content ?? '';
  if ([...protectedCharacterSections(character, establishedFacts, canonicalName, staticSelection.whole.length > 0).sections, ...staticSelection.whole].some(section => !deliveredCore.includes(section.content))) {
    throw new Error('Présent canonique ou parole éditoriale incomplets : génération interdite');
  }
  const staticRendered = [core, canon].filter(Boolean).join("\n\n");
  const staticChars = budgetSections.filter((section) => section.key === "character_core" || section.key === "character_canon").reduce((sum, section) => sum + section.chars, 0);
  const totalMessageChars = prompt.length + input.historyChars + input.userMessage.length;
  const deduplicatedChars = unitDecisions
    .reduce((sum, unit) => sum + (unit.removedChars ?? 0), 0);

  return {
    baseSystemPrompt: staticRendered,
    baseSource: {
      kind: "compiled",
      characterId: character.character_id,
      canonicalName,
      updatedAt: character.updated_at ?? null,
    },
    characterPrompt: {
      characterId: character.character_id,
      canonicalName,
      updatedAt: character.updated_at ?? null,
      renderedSections: staticRendered,
    },
    technicalRules: contract,
    injectedSections,
    budget: {
      variant: "optimized_v3",
      limitChars: systemLimit,
      staticLimitChars: staticSelection.limit,
      staticChars,
      totalSystemChars: prompt.length,
      historyChars: input.historyChars,
      currentUserChars: input.userMessage.length,
      totalMessageChars,
      systemToConversationRatio: input.historyChars + input.userMessage.length ? prompt.length / (input.historyChars + input.userMessage.length) : null,
      withinBudget: prompt.length + input.historyChars <= contextLimitChars,
      contextLimitChars,
      oversizedCurrentUser: totalMessageChars > OPTIMIZED_V3_LIMITS.normalTotalMessageChars && prompt.length + input.historyChars <= contextLimitChars,
      deduplicatedChars,
      sections: budgetSections,
      units: unitDecisions.map((unit) => ({
        id: unit.id,
        source: unit.source,
        sourceKey: unit.sourceKey,
        chars: unit.text.length,
        score: unit.score,
        status: unit.status,
        ...(unit.keptBy ? { keptBy: unit.keptBy } : {}),
        ...(typeof unit.originalChars === "number" ? { originalChars: unit.originalChars } : {}),
        ...(typeof unit.removedChars === "number" ? { removedChars: unit.removedChars } : {}),
        ...(unit.reason ? { reason: unit.reason } : {}),
      })),
      ragSelection: unitDecisions.filter((unit) => unit.source === "rag" && unit.sourceKey === "rag_candidate").map((unit) => ({
        id: unit.id,
        rank: unit.rank ?? 0,
        chars: unit.text.length,
        status: unit.status === "empty" ? "budget" : unit.status,
        ...(typeof unit.removedChars === "number" ? { removedChars: unit.removedChars } : {}),
        ...(unit.reason ? { reason: unit.reason } : {}),
      })),
      memoryLastTurn: memory.lastTurn,
      sentRagIds,
      sentMemoryRefs,
      sentMemories,
      reservedSections: OPTIMIZED_V3_SECTION_RESERVATIONS.enabled ? { ...OPTIMIZED_V3_SECTION_RESERVATIONS.sections } : {},
      ...(replyBlock ? { replyBlock: {
        field: replyBlock.field,
        chars: replyBlock.content.length,
        maxChars: REPLY_BLOCK_MAX_CHARS,
        sent: !replyBlock.tooLong,
        roomChars: replyRoom,
      } } : {}),
      sheetCompression: {
        level: sheetCompression,
        wholeFields: staticSelection.whole.map((section) => section.key),
        roomChars: staticSelection.wholeRoom,
      },
      ...(warnings.length ? { warnings } : {}),
    },
    finalSystemPrompt: prompt,
  };
}
