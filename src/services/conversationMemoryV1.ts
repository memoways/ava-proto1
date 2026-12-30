import { AVA_CHARACTER_KEYS, isCharacterKey } from "./characterRegistry";
import { normalizeDeliveries } from "./responseDelivery";
import { normalizeHandsFreeSettings } from "./handsFreeVoice";
import type {
  ConversationDepth,
  ConversationMemoryDelta,
  ConversationMemoryItem,
  ConversationMemoryV1,
  CharacterMemoryItemV2,
  CharacterScopedMemory,
  RuntimeCharacter,
} from "@/types";
import {
  createInitialRelationshipState,
  normalizeRelationshipState,
} from "@/services/relationshipEngine";
import { CANONICAL_CHARACTER_NAMES } from "./characterNames";
import { getLexicon } from "./lexicon";

const LIMITS = {
  traits: 8,
  userFacts: 12,
  maxDisclosures: 16,
  commitments: 10,
  openThreads: 8,
  topics: 12,
  itemChars: 180,
  lastExchangeChars: 260,
  characterItems: 32,
};

export function createEmptyConversationMemory(): ConversationMemoryV1 {
  const relationshipState = createInitialRelationshipState("max", "unversioned");
  return {
    version: 4,
    lastTurn: 0,
    interlocutor: { name: null, role: null, traits: [] },
    userFacts: [],
    maxDisclosures: [],
    commitments: [],
    openThreads: [],
    topics: [],
    relationship: {
      depth: "surface",
      trust: "neutre",
      emotionalState: null,
      sourceTurn: 0,
      ...relationshipState,
    },
    lastExchange: null,
    characterItems: [],
    characterStates: {},
    deliveryByCharacter: {},
  };
}

function emptyCharacterState(
  character: RuntimeCharacter,
  sourceTurn = 0,
  policyVersion = "unversioned",
): CharacterScopedMemory {
  const relationshipState = createInitialRelationshipState(character, policyVersion);
  return {
    userFacts: [],
    characterDisclosures: [],
    commitments: [],
    openThreads: [],
    topics: [],
    relationship: {
      depth: "surface",
      trust: "neutre",
      emotionalState: null,
      ...relationshipState,
      sourceTurn,
    },
    lastExchange: null,
  };
}

function sanitizeCharacterItems(raw: unknown, fallbackTurn: number): CharacterMemoryItemV2[] {
  if (!Array.isArray(raw)) return [];
  const items: CharacterMemoryItemV2[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Partial<CharacterMemoryItemV2>;
    const text = memoryItemText(candidate.text);
    if (!text) continue;
    if (!isCharacterKey(candidate.sourceCharacter)) continue;
    const sourceCharacter: RuntimeCharacter = candidate.sourceCharacter;
    const visibility = "private" as const;
    const visibleTo: RuntimeCharacter[] = [sourceCharacter];
    const sourceTurn = Number.isFinite(Number(candidate.sourceTurn))
      ? Math.max(0, Math.floor(Number(candidate.sourceTurn)))
      : fallbackTurn;
    items.push({
      id: normalizeMemoryText(candidate.id, 80) || stableId(`character_${sourceCharacter}`, text),
      text,
      sourceTurn,
      sourceCharacter,
      visibility,
      visibleTo,
      provenance: candidate.provenance === "character" || candidate.provenance === "gm" ? candidate.provenance : "user",
    });
  }
  return items.slice(-LIMITS.characterItems);
}

export function normalizeMemoryText(value: unknown, maxChars = LIMITS.itemChars): string {
  if (typeof value !== "string") return "";
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxChars) return clean;
  const candidate = clean.slice(0, Math.max(1, maxChars - 1)).trimEnd();
  const wordBoundary = candidate.lastIndexOf(" ");
  return `${(wordBoundary > Math.floor(maxChars * 0.5) ? candidate.slice(0, wordBoundary) : candidate).trim()}…`;
}

function comparisonKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function stableId(kind: string, text: string): string {
  const value = `${kind}:${comparisonKey(text)}`;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${kind}_${(hash >>> 0).toString(36)}`;
}

/**
 * S5 lot 2: a memory text that is only an identifier (« max_thread_ycrgkl »,
 * « maxDisclosures.emma_transformation_fear ») says nothing to the character and
 * takes room in the prompt. Such a text is dropped; an identifier glued before a
 * real sentence (« max_disclosure_611831 — Je ne suis pas monté… ») is removed.
 */
const IDENTIFIER = String.raw`[A-Za-z][A-Za-z0-9]*(?:[._][A-Za-z0-9]+)+`;
const IDENTIFIER_ONLY = new RegExp(`^${IDENTIFIER}[.;,]?$`);
const IDENTIFIER_PREFIX = new RegExp(`^${IDENTIFIER}\\s*(?:[—–:-]|\\s)\\s*`);

export function stripIdentifierText(text: string): string {
  const clean = text.trim();
  if (!clean || IDENTIFIER_ONLY.test(clean)) return "";
  const rest = clean.replace(IDENTIFIER_PREFIX, "").trim();
  // Never strip a sentence down to nothing but punctuation.
  return /[\p{L}\p{N}]/u.test(rest) ? rest : "";
}

function memoryItemText(value: unknown): string {
  return normalizeMemoryText(stripIdentifierText(typeof value === "string" ? value : ""));
}

function sanitizeItem(raw: unknown, kind: string, fallbackTurn: number): ConversationMemoryItem | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<ConversationMemoryItem>;
  const text = memoryItemText(candidate.text);
  if (!text) return null;
  const sourceTurn = Number.isFinite(Number(candidate.sourceTurn))
    ? Math.max(0, Math.floor(Number(candidate.sourceTurn)))
    : fallbackTurn;
  return {
    id: normalizeMemoryText(candidate.id, 80) || stableId(kind, text),
    text,
    sourceTurn,
    ...(candidate.supersedes ? { supersedes: normalizeMemoryText(candidate.supersedes, 80) } : {}),
  };
}

function sanitizeItems(raw: unknown, kind: string, limit: number, fallbackTurn: number): ConversationMemoryItem[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ConversationMemoryItem>();
  for (const entry of raw) {
    const item = sanitizeItem(entry, kind, fallbackTurn);
    if (!item) continue;
    const key = comparisonKey(item.text);
    const previous = byKey.get(key);
    if (!previous || previous.sourceTurn <= item.sourceTurn) byKey.set(key, item);
  }
  return [...byKey.values()]
    .sort((a, b) => a.sourceTurn - b.sourceTurn)
    .slice(-limit);
}

function isDepth(value: unknown): value is ConversationDepth {
  return value === "surface" || value === "fissure" || value === "verite" || value === "bonus";
}

const DEPTH_RANK: Record<ConversationDepth, number> = {
  surface: 0,
  fissure: 1,
  verite: 2,
  bonus: 3,
};

function persistentDepth(previous: ConversationDepth, candidate: unknown): ConversationDepth {
  if (!isDepth(candidate)) return previous;
  return DEPTH_RANK[candidate] >= DEPTH_RANK[previous] ? candidate : previous;
}

export function normalizeConversationMemory(raw: unknown): ConversationMemoryV1 {
  if (!raw || typeof raw !== "object") return createEmptyConversationMemory();
  const candidate = raw as Partial<ConversationMemoryV1>;
  const lastTurn = Number.isFinite(Number(candidate.lastTurn))
    ? Math.max(0, Math.floor(Number(candidate.lastTurn)))
    : 0;
  const interlocutor = candidate.interlocutor && typeof candidate.interlocutor === "object"
    ? candidate.interlocutor
    : { name: null, role: null, traits: [] };
  const relationship = candidate.relationship && typeof candidate.relationship === "object"
    ? candidate.relationship
    : createEmptyConversationMemory().relationship;

  return {
    version: 4,
    lastTurn,
    interlocutor: {
      name: normalizeMemoryText(interlocutor.name, 80) || null,
      role: normalizeMemoryText(interlocutor.role, 160) || null,
      traits: sanitizeItems(interlocutor.traits, "trait", LIMITS.traits, lastTurn),
    },
    userFacts: sanitizeItems(candidate.userFacts, "user", LIMITS.userFacts, lastTurn),
    maxDisclosures: sanitizeItems(candidate.maxDisclosures, "max", LIMITS.maxDisclosures, lastTurn),
    commitments: sanitizeItems(candidate.commitments, "commitment", LIMITS.commitments, lastTurn),
    openThreads: sanitizeItems(candidate.openThreads, "thread", LIMITS.openThreads, lastTurn),
    topics: sanitizeItems(candidate.topics, "topic", LIMITS.topics, lastTurn),
    relationship: {
      depth: isDepth(relationship.depth) ? relationship.depth : "surface",
      trust: relationship.trust === "fragile" || relationship.trust === "ouverte" ? relationship.trust : "neutre",
      emotionalState: normalizeMemoryText(relationship.emotionalState, 160) || null,
      ...normalizeRelationshipState(relationship, "max", "unversioned"),
    },
    lastExchange: normalizeMemoryText(candidate.lastExchange, LIMITS.lastExchangeChars) || null,
    characterItems: sanitizeCharacterItems(candidate.characterItems, lastTurn),
    characterStates: sanitizeCharacterStates(candidate.characterStates, lastTurn),
    deliveryByCharacter: normalizeDeliveries(candidate.deliveryByCharacter),
    ...(typeof candidate.incrementalOutputEnabled === "boolean" ? { incrementalOutputEnabled: candidate.incrementalOutputEnabled } : {}),
    ...(candidate.voicePreset && typeof candidate.voicePreset === "object" ? { voicePreset: {
      handsFree: normalizeHandsFreeSettings(candidate.voicePreset.handsFree),
    } } : {}),
  };
}

function sanitizeCharacterStates(
  raw: unknown,
  fallbackTurn: number,
): Partial<Record<RuntimeCharacter, CharacterScopedMemory>> {
  if (!raw || typeof raw !== "object") return {};
  const candidate = raw as Partial<Record<RuntimeCharacter, Partial<CharacterScopedMemory>>>;
  const result: Partial<Record<RuntimeCharacter, CharacterScopedMemory>> = {};
  for (const character of AVA_CHARACTER_KEYS) {
    const state = candidate[character];
    if (!state || typeof state !== "object") continue;
    const relationship = state.relationship && typeof state.relationship === "object"
      ? state.relationship
      : emptyCharacterState(character).relationship;
    const normalizedRelationship = normalizeRelationshipState(
      relationship,
      character,
      typeof relationship.policyVersion === "string" ? relationship.policyVersion : "unversioned",
    );
    result[character] = {
      userFacts: sanitizeItems(state.userFacts, `${character}_user`, LIMITS.userFacts, fallbackTurn),
      characterDisclosures: sanitizeItems(state.characterDisclosures, `${character}_disclosure`, LIMITS.maxDisclosures, fallbackTurn),
      commitments: sanitizeItems(state.commitments, `${character}_commitment`, LIMITS.commitments, fallbackTurn),
      openThreads: sanitizeItems(state.openThreads, `${character}_thread`, LIMITS.openThreads, fallbackTurn),
      topics: sanitizeItems(state.topics, `${character}_topic`, LIMITS.topics, fallbackTurn),
      relationship: {
        depth: isDepth(relationship.depth) ? relationship.depth : "surface",
        trust: relationship.trust === "fragile" || relationship.trust === "ouverte" ? relationship.trust : "neutre",
        emotionalState: normalizeMemoryText(relationship.emotionalState, 160) || null,
        ...normalizedRelationship,
      },
      lastExchange: normalizeMemoryText(state.lastExchange, LIMITS.lastExchangeChars) || null,
    };
  }
  return result;
}

function appendStrings(
  current: ConversationMemoryItem[],
  raw: string[] | undefined,
  kind: string,
  turnIndex: number,
  limit: number,
): ConversationMemoryItem[] {
  const byKey = new Map(current.map((item) => [comparisonKey(item.text), item]));
  for (const value of raw ?? []) {
    const text = memoryItemText(value);
    if (!text) continue;
    const key = comparisonKey(text);
    const previous = byKey.get(key);
    if (!previous || previous.sourceTurn <= turnIndex) {
      byKey.set(key, { id: previous?.id || stableId(kind, text), text, sourceTurn: turnIndex });
    }
  }
  return [...byKey.values()].sort((a, b) => a.sourceTurn - b.sourceTurn).slice(-limit);
}

/**
 * S5 lot 2 — names of the story's characters. The Game Master once wrote the
 * character's own name as the player's (`e019831f`, « Max » at turn 6) and the
 * rest of the call told Max he was talking to Max. Only the family's names: the
 * other people of the story (Karine, Peter, Lise, Anne, Philippe, Éric…) carry
 * first names a real player may have.
 */
export const STORY_CHARACTER_NAMES = [...CANONICAL_CHARACTER_NAMES, "Mona"] as const;
const STORY_NAME_KEYS = new Set(STORY_CHARACTER_NAMES.map((name) => comparisonKey(name)));

function nameTokens(name: string): string[] {
  return comparisonKey(name).split(" ").filter(Boolean);
}

/** True when the name is, or starts with, the name of a character of the story (« Max », « Léo Lorenzo »). */
export function isStoryCharacterName(name: string | null | undefined): boolean {
  const first = nameTokens(name ?? "")[0];
  return Boolean(first && STORY_NAME_KEYS.has(first));
}

/**
 * An explicit correction by the player: in the sentence of this turn, the player names
 * himself with `name` (« je m'appelle Romed », « appelle-moi Romed », « moi c'est Romed »).
 * A name the Game Master inferred alone never replaces one already set.
 */
export function playerNamesHimself(playerMessage: string | null | undefined, name: string): boolean {
  const wanted = nameTokens(name)[0];
  if (!playerMessage || !wanted) return false;
  for (const match of playerMessage.matchAll(getLexicon().player.selfNaming)) {
    if (nameTokens(match[1])[0] === wanted) return true;
  }
  return false;
}

/**
 * The interlocutor's name after a Game Master delta: a story character's name is never
 * taken; a name already set stays unless the new one only completes it (« Romed » →
 * « Romed Dupont ») or the player corrects it explicitly in this turn's sentence.
 */
export function resolveInterlocutorName(
  previous: string | null,
  candidate: string,
  playerMessage?: string | null,
): string | null {
  if (!candidate || isStoryCharacterName(candidate)) return previous;
  if (!previous) return candidate;
  const before = nameTokens(previous);
  const after = nameTokens(candidate);
  if (before.join(" ") === after.join(" ")) return previous;
  if (before.every((token) => after.includes(token))) return candidate;
  if (after.every((token) => before.includes(token))) return previous;
  return playerNamesHimself(playerMessage, candidate) ? candidate : previous;
}

export interface MergeConversationMemoryOptions {
  /** The player's sentence of this turn: the only way to change a name already set. */
  playerMessage?: string | null;
}

export function mergeConversationMemory(
  previousRaw: unknown,
  delta: ConversationMemoryDelta | null | undefined,
  turnIndex: number,
  activeCharacter: RuntimeCharacter,
  options: MergeConversationMemoryOptions = {},
): ConversationMemoryV1 {
  const previous = normalizeConversationMemory(previousRaw);
  if (!delta || turnIndex <= previous.lastTurn) return previous;
  const resolved = new Set((delta.resolvedThreadIds ?? []).map((value) => normalizeMemoryText(value, 80)).filter(Boolean));
  const interlocutorName = resolveInterlocutorName(
    previous.interlocutor.name,
    normalizeMemoryText(delta.interlocutor?.name, 80),
    options.playerMessage,
  );
  const interlocutorRole = normalizeMemoryText(delta.interlocutor?.role, 160);
  const emotionalState = normalizeMemoryText(delta.relationship?.emotionalState, 160);
  const previousRelationship = previous.characterStates?.[activeCharacter]?.relationship
    ?? (activeCharacter === "max" ? previous.relationship : emptyCharacterState(activeCharacter).relationship);
  const candidateTier = delta.relationship?.tier === "contact"
    || delta.relationship?.tier === "link"
    || delta.relationship?.tier === "trust"
    ? delta.relationship.tier
    : previousRelationship.tier;
  const candidateTopicOpenness = delta.relationship?.topicOpenness && typeof delta.relationship.topicOpenness === "object"
    ? Object.fromEntries(Object.entries(delta.relationship.topicOpenness).filter(([, value]) => value === "closed" || value === "partial" || value === "open"))
    : {};
  const candidateEvidence = (delta.relationship?.evidence ?? []).filter((value) =>
    value === "precise_listening"
    || value === "honesty"
    || value === "boundary_respected"
    || value === "relevant_confrontation"
    || value === "repair"
    || value === "reciprocal_disclosure"
    || value === "boundary_pressure"
    || value === "contradiction"
    || value === "hostility"
    || value === "politeness"
    || value === "character_disclosure"
  );
  const explicitCharacterItems = (delta.characterItems ?? []).map((item) => ({
    id: stableId(`character_${activeCharacter}`, item.text),
    text: item.text,
    sourceTurn: turnIndex,
    // The server-owned turn context is authoritative. A model-proposed source
    // character or visibility can never reassign memory to another avatar.
    sourceCharacter: activeCharacter,
    visibility: "private" as const,
    visibleTo: [activeCharacter] as RuntimeCharacter[],
    provenance: item.provenance ?? "gm",
  }));
  const privateUserFacts = (delta.userFacts ?? []).map((text) => ({
    id: stableId(`character_${activeCharacter}`, text),
    text,
    sourceTurn: turnIndex,
    sourceCharacter: activeCharacter,
    visibility: "private" as const,
    visibleTo: [activeCharacter],
    provenance: "user" as const,
  }));

  const mergedForActive = {
    userFacts: appendStrings(
      previous.characterStates?.[activeCharacter]?.userFacts
        ?? (activeCharacter === "max" ? previous.userFacts : []),
      delta.userFacts,
      `${activeCharacter}_user`,
      turnIndex,
      LIMITS.userFacts,
    ),
    characterDisclosures: appendStrings(
      previous.characterStates?.[activeCharacter]?.characterDisclosures
        ?? (activeCharacter === "max" ? previous.maxDisclosures : []),
      delta.maxDisclosures,
      `${activeCharacter}_disclosure`,
      turnIndex,
      LIMITS.maxDisclosures,
    ),
    commitments: appendStrings(
      previous.characterStates?.[activeCharacter]?.commitments
        ?? (activeCharacter === "max" ? previous.commitments : []),
      delta.commitments,
      `${activeCharacter}_commitment`,
      turnIndex,
      LIMITS.commitments,
    ),
    openThreads: appendStrings(
      (previous.characterStates?.[activeCharacter]?.openThreads
        ?? (activeCharacter === "max" ? previous.openThreads : [])).filter((item) => !resolved.has(item.id)),
      delta.openThreads,
      `${activeCharacter}_thread`,
      turnIndex,
      LIMITS.openThreads,
    ),
    topics: appendStrings(
      previous.characterStates?.[activeCharacter]?.topics
        ?? (activeCharacter === "max" ? previous.topics : []),
      delta.topics,
      `${activeCharacter}_topic`,
      turnIndex,
      LIMITS.topics,
    ),
    // No relationship in the delta (absent or refused): the stored one stays untouched.
    relationship: !delta.relationship ? previousRelationship : {
      depth: persistentDepth(
        previous.characterStates?.[activeCharacter]?.relationship.depth
          ?? (activeCharacter === "max" ? previous.relationship.depth : "surface"),
        delta.relationship?.depth,
      ),
      trust: delta.relationship?.trust === "fragile" || delta.relationship?.trust === "neutre" || delta.relationship?.trust === "ouverte"
        ? delta.relationship.trust
        : candidateTier === "trust"
          ? "ouverte"
          : candidateTier === "contact" && previousRelationship.trust === "fragile"
            ? "fragile"
            : "neutre",
      emotionalState: emotionalState
        || previousRelationship.emotionalState,
      sourceTurn: Number.isFinite(Number(delta.relationship?.sourceTurn))
        ? Math.max(previousRelationship.sourceTurn, Math.floor(Number(delta.relationship?.sourceTurn)))
        : turnIndex,
      tier: candidateTier,
      topicOpenness: { ...previousRelationship.topicOpenness, ...candidateTopicOpenness },
      justification: normalizeMemoryText(delta.relationship?.justification, 280)
        || previousRelationship.justification,
      evidence: candidateEvidence.length ? candidateEvidence : previousRelationship.evidence,
      characterKey: activeCharacter,
      policyVersion: normalizeMemoryText(delta.relationship?.policyVersion, 120)
        || previousRelationship.policyVersion,
    },
    lastExchange: normalizeMemoryText(delta.lastExchange, LIMITS.lastExchangeChars)
      || previous.characterStates?.[activeCharacter]?.lastExchange
      || (activeCharacter === "max" ? previous.lastExchange : null),
  } satisfies CharacterScopedMemory;

  const nextCharacterStates: Partial<Record<RuntimeCharacter, CharacterScopedMemory>> = {
    ...previous.characterStates,
    [activeCharacter]: mergedForActive,
  };

  const writeLegacyMaxFields = activeCharacter === "max";

  return normalizeConversationMemory({
    ...previous,
    lastTurn: turnIndex,
    interlocutor: {
      name: interlocutorName,
      role: interlocutorRole || previous.interlocutor.role,
      traits: appendStrings(previous.interlocutor.traits, delta.interlocutor?.traits, "trait", turnIndex, LIMITS.traits),
    },
    userFacts: writeLegacyMaxFields ? mergedForActive.userFacts : previous.userFacts,
    maxDisclosures: writeLegacyMaxFields ? mergedForActive.characterDisclosures : previous.maxDisclosures,
    commitments: writeLegacyMaxFields ? mergedForActive.commitments : previous.commitments,
    openThreads: writeLegacyMaxFields ? mergedForActive.openThreads : previous.openThreads,
    topics: writeLegacyMaxFields ? mergedForActive.topics : previous.topics,
    relationship: writeLegacyMaxFields ? mergedForActive.relationship : previous.relationship,
    lastExchange: writeLegacyMaxFields ? mergedForActive.lastExchange : previous.lastExchange,
    characterItems: [
      ...(previous.characterItems ?? []),
      ...privateUserFacts,
      ...explicitCharacterItems,
    ],
    characterStates: nextCharacterStates,
  });
}

/**
 * Produces the bounded memory visible to one character. V1 facts are treated as
 * Max-private during migration; only identity/role and explicitly shared V2
 * items cross the handoff boundary.
 */
export function filterConversationMemoryForCharacter(
  memoryRaw: unknown,
  character: RuntimeCharacter,
): ConversationMemoryV1 {
  const memory = normalizeConversationMemory(memoryRaw);
  const scoped = memory.characterStates?.[character];
  const visibleItems = (memory.characterItems ?? []).filter((item) => item.sourceCharacter === character);
  const asItems = (items: ConversationMemoryItem[]) => items;
  // The fields outside `characterStates` are Max's former memory: nobody else inherits them.
  if (character !== "max") {
    return {
      ...memory,
      characterStates: scoped ? { [character]: scoped } : {},
      deliveryByCharacter: { [character]: memory.deliveryByCharacter?.[character] ?? [] },
      userFacts: scoped ? asItems(scoped.userFacts) : [],
      maxDisclosures: scoped ? asItems(scoped.characterDisclosures) : [],
      commitments: scoped ? asItems(scoped.commitments) : [],
      openThreads: scoped ? asItems(scoped.openThreads) : [],
      topics: scoped ? asItems(scoped.topics) : [],
      relationship: scoped?.relationship ?? emptyCharacterState(character).relationship,
      lastExchange: scoped?.lastExchange ?? null,
      characterItems: visibleItems,
      interlocutor: {
        name: memory.interlocutor.name,
        role: memory.interlocutor.role,
        traits: [],
      },
    };
  }
  return {
    ...memory,
      characterStates: scoped ? { [character]: scoped } : {},
      deliveryByCharacter: { [character]: memory.deliveryByCharacter?.[character] ?? [] },
    userFacts: scoped ? asItems(scoped.userFacts) : memory.userFacts,
    maxDisclosures: scoped ? asItems(scoped.characterDisclosures) : memory.maxDisclosures,
    commitments: scoped ? asItems(scoped.commitments) : memory.commitments,
    openThreads: scoped ? asItems(scoped.openThreads) : memory.openThreads,
    topics: scoped ? asItems(scoped.topics) : memory.topics,
    relationship: scoped?.relationship ?? memory.relationship,
    lastExchange: scoped?.lastExchange ?? memory.lastExchange,
    characterItems: visibleItems,
  };
}

export interface FormatConversationMemoryOptions {
  /** Items already sent elsewhere (the established facts block): not repeated. */
  excludeIds?: ReadonlySet<string>;
  /** The interlocutor line is already sent elsewhere. */
  withoutIdentity?: boolean;
}

export function formatConversationMemory(
  memoryRaw: unknown,
  maxChars = 1_200,
  characterName = "le personnage",
  options: FormatConversationMemoryOptions = {},
): string {
  const memory = normalizeConversationMemory(memoryRaw);
  if (memory.lastTurn === 0 && !memory.interlocutor.name && !memory.interlocutor.role) return "";
  const keep = (items: ConversationMemoryItem[]) => options.excludeIds ? items.filter((item) => !options.excludeIds!.has(item.id)) : items;
  const lines: string[] = [];
  const tryLine = (line: string) => {
    const candidate = lines.length ? `${lines.join("\n")}\n${line}` : line;
    if (candidate.length > maxChars) return false;
    lines.push(line);
    return true;
  };
  const tryItems = (label: string, items: ConversationMemoryItem[], separator = " ; ") => {
    // The newest items win the room; they are still written oldest first.
    const kept: ConversationMemoryItem[] = [];
    const render = (list: ConversationMemoryItem[]) => `${label} : ${list.map((item) => item.text).join(separator)}.`;
    for (const item of [...items].reverse()) {
      if ([...lines, render([item, ...kept])].join("\n").length > maxChars) break;
      kept.unshift(item);
    }
    if (kept.length) lines.push(render(kept));
  };
  const identity = [memory.interlocutor.name, memory.interlocutor.role].filter(Boolean).join(" — ");
  if (identity && !options.withoutIdentity) tryLine(`Interlocuteur : ${identity}.`);
  const relation = [`profondeur ${memory.relationship.depth}`, `confiance ${memory.relationship.trust}`, memory.relationship.emotionalState]
    .filter(Boolean)
    .join(", ");
  tryLine(`Relation : ${relation}.`);
  if (memory.lastExchange) tryLine(`Dernier échange : ${memory.lastExchange}`);
  // S5 lot 2: promises before the open threads (they came almost last and never fitted).
  tryItems("Décisions ou promesses", keep(memory.commitments));
  tryItems("Fils ouverts", memory.openThreads);
  tryItems("Ce qu'il a montré", memory.interlocutor.traits);
  tryItems("Faits confiés", keep(memory.userFacts));
  tryItems(`Déjà révélé par ${characterName}`, memory.maxDisclosures);
  tryItems("Déjà abordé", memory.topics, ", ");
  return lines.join("\n");
}

/**
 * Room of the memory in the character's prompt. 1 200 until 29 December 2026: on a 39-reply call, 9 of the 16
 * things already revealed no longer fitted.
 */
export const CONVERSATION_MEMORY_MAX_CHARS = 3_000;
/** S5 lot 2: room of the established facts block, on top of `CONVERSATION_MEMORY_MAX_CHARS`. */
export const ESTABLISHED_MEMORY_MAX_CHARS = 600;
export const ESTABLISHED_MEMORY_TITLE = "Faits établis de l'appel (vrais jusqu'à la fin, ne pas les redemander) :";

/**
 * S5 lot 2 — what the player established, never cut by the memory limit: name and
 * status, promises, facts confided. Oldest first (the recent ones are still in the
 * window); an item that does not fit stays in the rest of the memory.
 */
export function formatEstablishedConversationFacts(
  memoryRaw: unknown,
  maxChars = ESTABLISHED_MEMORY_MAX_CHARS,
): { text: string; itemIds: Set<string>; identity: boolean } {
  const memory = normalizeConversationMemory(memoryRaw);
  const itemIds = new Set<string>();
  const lines: string[] = [];
  const length = (extra: string) => [ESTABLISHED_MEMORY_TITLE, ...lines, extra].join("\n").length;
  const identity = [memory.interlocutor.name, memory.interlocutor.role].filter(Boolean).join(" — ");
  let identitySent = false;
  if (identity) {
    const line = `- Interlocuteur : ${identity}.`;
    if (length(line) <= maxChars) { lines.push(line); identitySent = true; }
  }
  const addItems = (label: string, items: ConversationMemoryItem[]) => {
    const taken: ConversationMemoryItem[] = [];
    for (const item of items) {
      const line = `- ${label} : ${[...taken, item].map((entry) => entry.text).join(" ; ")}.`;
      if (length(line) > maxChars) break;
      taken.push(item);
    }
    if (!taken.length) return;
    lines.push(`- ${label} : ${taken.map((entry) => entry.text).join(" ; ")}.`);
    for (const item of taken) itemIds.add(item.id);
  };
  addItems("Décisions ou promesses", memory.commitments);
  addItems("Faits confiés", memory.userFacts);
  if (!lines.length) return { text: "", itemIds, identity: false };
  return { text: [ESTABLISHED_MEMORY_TITLE, ...lines].join("\n"), itemIds, identity: identitySent };
}

/**
 * The memory as the `optimized_v3` prompt receives it: the established facts block
 * first (its own room), then the rest of the memory within `maxChars`, without
 * repeating what the block already holds.
 */
export function formatConversationMemoryForPrompt(
  memoryRaw: unknown,
  characterName = "le personnage",
  maxChars = CONVERSATION_MEMORY_MAX_CHARS,
  establishedChars = ESTABLISHED_MEMORY_MAX_CHARS,
): string {
  const memory = normalizeConversationMemory(memoryRaw);
  const established = formatEstablishedConversationFacts(memory, establishedChars);
  const rest = formatConversationMemory(memory, maxChars, characterName, {
    excludeIds: established.itemIds,
    withoutIdentity: established.identity,
  });
  return [established.text, rest].filter(Boolean).join("\n");
}

export function memorySearchTerms(memoryRaw: unknown): string[] {
  const memory = normalizeConversationMemory(memoryRaw);
  return [
    ...memory.topics.map((item) => item.text),
    ...memory.openThreads.map((item) => item.text),
    memory.relationship.emotionalState || "",
  ].filter(Boolean).slice(-12);
}
