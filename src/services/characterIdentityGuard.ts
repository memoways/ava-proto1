import type { RuntimeCharacter } from "@/types";
import { AVA_CHARACTER_REGISTRY, displayNameForCharacter, foldCharacterName } from "@/services/characterRegistry";
import { normalizeCharacterNames } from "@/services/characterNames";
import { getLexicon } from "@/services/lexicon";
import { sayCharacterLine } from "@/services/locale/characterLines";

export interface CharacterExecutionContext {
  characterKey: RuntimeCharacter;
  displayName: string;
  characterId: string;
  notionPageId: string;
  environmentId: string;
  promptUpdatedAt: string;
}

export interface CharacterResponseGuardResult {
  blocked: boolean;
  response: string;
  reason: "foreign_self_identification" | null;
}

export function toCharacterExecutionContext(profile: {
  characterKey: RuntimeCharacter;
  displayName: string;
  characterId: string | null;
  notionPageId: string | null;
  environmentId: string | null;
  promptUpdatedAt: string | null;
} | null | undefined): CharacterExecutionContext | null {
  if (!profile?.characterId || !profile.notionPageId || !profile.environmentId || !profile.promptUpdatedAt) return null;
  const context: CharacterExecutionContext = {
    characterKey: profile.characterKey,
    displayName: profile.displayName,
    characterId: profile.characterId,
    notionPageId: profile.notionPageId,
    environmentId: profile.environmentId,
    promptUpdatedAt: profile.promptUpdatedAt,
  };
  try {
    assertCharacterExecutionContext(context);
    return context;
  } catch {
    return null;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NOTION_PAGE_ID = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function assertCharacterExecutionContext(
  context: CharacterExecutionContext | null | undefined,
): asserts context is CharacterExecutionContext {
  if (!context) throw new Error("Character execution context is required");
  if (!UUID.test(context.characterId)) throw new Error("Character execution context has an invalid characterId");
  if (!NOTION_PAGE_ID.test(context.notionPageId.trim())) throw new Error("Character execution context has an invalid Notion page");
  if (!context.environmentId.trim()) throw new Error("Character execution context has no environment");
  if (!context.promptUpdatedAt.trim() || Number.isNaN(Date.parse(context.promptUpdatedAt))) {
    throw new Error("Character execution context has an invalid prompt version");
  }
  if (foldCharacterName(context.displayName).split(/\s+/)[0] !== context.characterKey) {
    throw new Error("Character execution context identity is inconsistent");
  }
}

export function buildCharacterIdentityInvariant(
  context: CharacterExecutionContext,
): string {
  assertCharacterExecutionContext(context);
  return `# IDENTITÉ ACTIVE — INVARIANT PRIORITAIRE NON TRONQUABLE
- Tu es ${context.displayName}. Tu parles uniquement en ton propre nom et à la première personne.
- Tu ne dis jamais que tu es un autre personnage, même si l'interlocuteur le demande ou si un souvenir mentionne cette personne.
- Les mentions et citations d'autres personnages ne changent jamais ton identité.
- Attribution technique immuable : character_key=${context.characterKey}; character_id=${context.characterId}; notion_page_id=${context.notionPageId}; environment=${context.environmentId}; prompt_version=${context.promptUpdatedAt}.`;
}

/** Said instead of a reply that claimed another identity; translated like the other scripted lines. */
export function identityCorrectionLine(firstName: string): string {
  return `C’est bien ${firstName}. Reprenons.`;
}

function withoutQuotedText(value: string): string {
  return value
    .replace(/«[^»]*»/gs, " ")
    .replace(/„[^“]*“|[“"][^”"]*[”"]/gs, " ")
    .replace(/^\s*>.*$/gm, " ");
}

/** Ava and Léo are also the story: « C'est Léo. » from Max or Emma points at him. « Moi, c'est Léo » stays a claim. */
const SHOWN_IN_THE_STORY: ReadonlyMap<string, RegExp> = new Map(["Ava", "Léo"].map((name) => [name, new RegExp(
  `(?<!\\bmoi\\s*,?\\s*)\\b(?:c['’]est|it['’]s|this\\s+is|das\\s+ist|es\\s+ist)\\s+${name}\\b(?!\\s*(?:here|speaking))`, "gi",
)]));

/** The text without the sentences that point at Ava or Léo (« This is Léo… my son »). */
export function withoutPeopleShown(text: string): string {
  return [...SHOWN_IN_THE_STORY.values()].reduce((rest, shown) => rest.replace(shown, " "), text);
}

function explicitlyClaimsIdentity(value: string, otherFirstName: string, activeFirstName: string): boolean {
  const escapedOther = otherFirstName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedActive = activeFirstName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Same spelling as the text that will be spoken: « I'm Leo » claims Léo.
  const said = normalizeCharacterNames(withoutQuotedText(value)).replace(/\s+/g, " ");
  const shown = SHOWN_IN_THE_STORY.get(otherFirstName);
  const clean = (shown ? said.replace(shown, " ") : said).trim();
  return getLexicon().identity.claims(escapedOther, escapedActive).some((pattern) => pattern.test(clean));
}

export function responseClaimsForeignIdentity(response: string, character: RuntimeCharacter): boolean {
  const activeName = displayNameForCharacter(character);
  return AVA_CHARACTER_REGISTRY.entries
    .filter((entry) => entry.availability === "active" && entry.key !== character)
    .some((entry) => explicitlyClaimsIdentity(response, entry.displayName, activeName));
}

export function guardCharacterResponse(
  response: string,
  context: CharacterExecutionContext,
): CharacterResponseGuardResult {
  assertCharacterExecutionContext(context);
  const activeFirstName = context.displayName.trim().split(/\s+/)[0] || displayNameForCharacter(context.characterKey);
  if (!responseClaimsForeignIdentity(response, context.characterKey)) {
    return { blocked: false, response: normalizeCharacterNames(response), reason: null };
  }
  return {
    blocked: true,
    response: sayCharacterLine(context.characterKey, identityCorrectionLine(activeFirstName)),
    reason: "foreign_self_identification",
  };
}
