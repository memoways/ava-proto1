/**
 * Every character's IDs at every video service, typed ONCE in « Personnages › Identifiants » and
 * held by the production row of `ava_streaming_avatar_settings` (`characterIds`). Every
 * environment reads them; an environment only chooses WHICH service a character uses
 * (`characterLinks.<key>.provider`). No other screen edits an ID.
 *
 * Pure functions over raw JSON (they run before normalization).
 */
import { AVA_CHARACTER_KEYS } from "../characterRegistry";

export const VIDEO_ID_SERVICES = ["tavus", "heygen", "anam", "lemonslice", "nuance"] as const;
export type VideoIdService = (typeof VIDEO_ID_SERVICES)[number];

/** The fields that name a character at a service (what the Identifiants screen asks for). */
export const VIDEO_ID_FIELDS: Record<VideoIdService, readonly string[]> = {
  tavus: ["faceId"],
  heygen: ["avatarId", "voiceId"],
  anam: ["avatarId", "voiceId"],
  lemonslice: ["agentId", "agentImageUrl"],
  nuance: ["personaId"],
};

export const VIDEO_ID_FIELD_LABELS: Record<string, string> = {
  faceId: "Face ID",
  avatarId: "Avatar ID",
  voiceId: "Voix vidéo",
  agentId: "Agent ID",
  agentImageUrl: "Image (URL https)",
  personaId: "Persona",
};

export const VIDEO_SERVICE_LABELS: Record<VideoIdService, string> = {
  tavus: "Tavus",
  heygen: "HeyGen",
  anam: "Anam",
  lemonslice: "LemonSlice",
  nuance: "Nuance",
};

export type ServiceIds = Record<string, string>;
export type CharacterServiceIds = Record<string, Partial<Record<VideoIdService, ServiceIds>>>;

type Rec = Record<string, unknown>;
const rec = (value: unknown): Rec =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Rec) : {};

const KEY_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const ID_MAX_LENGTH = 2_000;
const FACE_MAX_LENGTH = 128;

const isService = (value: string): value is VideoIdService =>
  (VIDEO_ID_SERVICES as readonly string[]).includes(value);

function cleanId(field: string, value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  const max = field === "faceId" ? FACE_MAX_LENGTH : ID_MAX_LENGTH;
  return text && text.length <= max ? text : "";
}

/** Keeps known characters, services and fields with a non-empty valid value. */
export function normalizeCharacterIds(raw: unknown): CharacterServiceIds {
  const result: CharacterServiceIds = {};
  for (const [character, services] of Object.entries(rec(raw))) {
    if (!KEY_PATTERN.test(character)) continue;
    for (const [service, fields] of Object.entries(rec(services))) {
      if (!isService(service)) continue;
      const picked: ServiceIds = {};
      for (const field of VIDEO_ID_FIELDS[service]) {
        const value = cleanId(field, rec(fields)[field]);
        if (value) picked[field] = value;
      }
      if (Object.keys(picked).length === 0) continue;
      ((result[character] ??= {})[service]) = picked;
    }
  }
  return result;
}

/** Before `characterIds` existed the IDs sat in the link of the chosen service and in `tavus.characters`. */
export function legacyCharacterIds(raw: unknown): CharacterServiceIds {
  const value = rec(raw);
  const found: Rec = {};
  for (const [character, link] of Object.entries(rec(value.characterLinks))) {
    const provider = rec(link).provider;
    if (typeof provider === "string" && isService(provider)) found[character] = { [provider]: link };
  }
  for (const [character, entry] of Object.entries(rec(rec(value.tavus).characters))) {
    const faceId = rec(entry).faceId;
    if (typeof faceId === "string") found[character] = { ...rec(found[character]), tavus: { faceId } };
  }
  return normalizeCharacterIds(found);
}

/**
 * The central IDs of a raw settings value. A value that carries `characterIds` is the truth (an
 * emptied field stays empty); one without any (older rows, local copies) is read from its legacy
 * places. The screens refill links and Faces on every change, so a cleared ID never comes back.
 */
export function effectiveCharacterIds(raw: unknown): CharacterServiceIds {
  const value = rec(raw);
  const explicit = normalizeCharacterIds(value.characterIds);
  return Object.keys(explicit).length > 0 ? explicit : legacyCharacterIds(value);
}

/** The ID fields of `service` for `character`, empty object when none. */
export function idsOf(ids: CharacterServiceIds, character: string, service: VideoIdService): ServiceIds {
  return ids[character]?.[service] ?? {};
}

/** `ids` with one field set (empty removes it). */
export function withCharacterId(
  ids: CharacterServiceIds,
  character: string,
  service: VideoIdService,
  field: string,
  value: string,
): CharacterServiceIds {
  const next: CharacterServiceIds = structuredClone(ids);
  const fields: ServiceIds = { ...next[character]?.[service] };
  const clean = cleanId(field, value);
  if (clean) fields[field] = clean;
  else delete fields[field];
  if (Object.keys(fields).length === 0) {
    delete next[character]?.[service];
    if (next[character] && Object.keys(next[character]).length === 0) delete next[character];
  } else {
    (next[character] ??= {})[service] = fields;
  }
  return next;
}

/** A raw `characterLinks` where every link of a service carries the central IDs of its character. */
export function fillLinkIds(links: unknown, ids: CharacterServiceIds): Rec {
  const filled: Rec = {};
  for (const [character, link] of Object.entries(rec(links))) {
    const entry = { ...rec(link) };
    const provider = entry.provider;
    if (typeof provider === "string" && isService(provider)) {
      for (const field of VIDEO_ID_FIELDS[provider]) {
        const value = idsOf(ids, character, provider)[field];
        if (value) entry[field] = value;
        else delete entry[field];
      }
    }
    filled[character] = entry;
  }
  return filled;
}

/** A raw `characterLinks` without any ID field: only the service and its behaviour remain. */
export function stripLinkIds(links: unknown): Rec {
  const stripped: Rec = {};
  for (const [character, link] of Object.entries(rec(links))) {
    const entry = { ...rec(link) };
    const provider = entry.provider;
    if (typeof provider === "string" && isService(provider)) {
      for (const field of VIDEO_ID_FIELDS[provider]) delete entry[field];
    }
    stripped[character] = entry;
  }
  return stripped;
}

/** `tavus.characters` with each Face taken from the central IDs. */
export function fillTavusFaces(characters: unknown, ids: CharacterServiceIds): Rec {
  const filled: Rec = {};
  for (const [character, entry] of Object.entries(rec(characters))) filled[character] = { ...rec(entry) };
  for (const character of new Set([...Object.keys(filled), ...AVA_CHARACTER_KEYS, ...Object.keys(ids)])) {
    const entry = { ...rec(filled[character]) };
    const faceId = idsOf(ids, character, "tavus").faceId;
    if (faceId) entry.faceId = faceId;
    else delete entry.faceId;
    filled[character] = entry;
  }
  return filled;
}

/** `tavus.characters` without the Faces (they live in `characterIds`). */
export function stripTavusFaces(characters: unknown): Rec {
  const stripped: Rec = {};
  for (const [character, entry] of Object.entries(rec(characters))) {
    const { faceId: _faceId, ...rest } = rec(entry);
    stripped[character] = rest;
  }
  return stripped;
}

export type VideoIdGap = { service: VideoIdService | null; missing: string[] };

/**
 * What is missing for a character to have a video decision: « Pas de vidéo » is complete; a
 * service needs all its IDs; no choice at all is a gap of its own. (`link` is the environment's
 * own choice, `ids` the central IDs.)
 */
export function videoIdGap(
  character: string,
  provider: string | null | undefined,
  ids: CharacterServiceIds,
): VideoIdGap & { choice: "none" | "service" | "unset" } {
  if (provider === "none") return { service: null, missing: [], choice: "none" };
  if (!provider || !isService(provider)) return { service: null, missing: ["service vidéo"], choice: "unset" };
  const own = idsOf(ids, character, provider);
  const required = provider === "lemonslice" ? ["agentId|agentImageUrl"] : VIDEO_ID_FIELDS[provider];
  const missing = required.flatMap((field) => {
    if (field === "agentId|agentImageUrl") return own.agentId || own.agentImageUrl ? [] : ["Agent ID ou image"];
    // A voice at the video service is optional (the character's own TTS voices the line).
    if (field === "voiceId") return [];
    return own[field] ? [] : [VIDEO_ID_FIELD_LABELS[field] ?? field];
  });
  return { service: provider, missing, choice: "service" };
}

/** One sentence when a typed ID cannot be one (spaces, a non-https image), `null` otherwise. */
export function videoIdError(field: string, value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  if (/\s/.test(text)) return "Un identifiant ne contient pas d’espace.";
  if (field === "agentImageUrl" && !/^https:\/\//.test(text)) return "L’image doit être une URL https.";
  if (text.length > (field === "faceId" ? FACE_MAX_LENGTH : ID_MAX_LENGTH)) return "Identifiant trop long.";
  return null;
}
