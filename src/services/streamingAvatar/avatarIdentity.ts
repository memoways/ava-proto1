/**
 * Which avatar each character wears (Face / avatar / agent / persona IDs and the per-character
 * video service) is chosen ONCE, in the production row of `ava_streaming_avatar_settings`, and
 * read by every environment. A sandbox row never holds these fields: they are ignored on read and
 * dropped on save, so nobody copies an ID by hand per sandbox.
 *
 * What stays per environment: active provider, timeouts, quality, emotions, languages, durations.
 * Pure functions over raw JSON (they run before normalization).
 */

type Rec = Record<string, unknown>;

const rec = (value: unknown): Rec =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Rec) : {};

/** Provider block → fields that name an avatar (not how it behaves). */
const BLOCK_FIELDS: Record<string, readonly string[]> = {
  heygen: ["avatarId", "voiceId", "contextId"],
  tavus: ["replicaId", "personaId"],
  anam: ["avatarId", "avatarModel", "voiceId"],
  lemonslice: ["agentId", "agentImageUrl"],
  nuance: ["personaId"],
};

export interface AvatarIdentity {
  blocks: Record<string, Rec>;
  /** `tavus.characters.<key>.faceId` */
  tavusFaces: Record<string, string>;
  /** `characterLinks`, whole (service and IDs per character). */
  characterLinks: Rec;
}

export function extractAvatarIdentity(raw: unknown): AvatarIdentity {
  const value = rec(raw);
  const blocks: Record<string, Rec> = {};
  for (const [block, fields] of Object.entries(BLOCK_FIELDS)) {
    const source = rec(value[block]);
    const picked: Rec = {};
    for (const field of fields) if (field in source) picked[field] = source[field];
    blocks[block] = picked;
  }
  const tavusFaces: Record<string, string> = {};
  for (const [key, entry] of Object.entries(rec(rec(value.tavus).characters))) {
    const faceId = rec(entry).faceId;
    if (typeof faceId === "string" && faceId.trim()) tavusFaces[key] = faceId;
  }
  return { blocks, tavusFaces, characterLinks: { ...rec(value.characterLinks) } };
}

/** Raw settings without any identity field (what a sandbox row may hold). */
export function stripAvatarIdentity(raw: unknown): Rec {
  const value = { ...rec(raw) };
  for (const [block, fields] of Object.entries(BLOCK_FIELDS)) {
    if (!(block in value)) continue;
    const copy = { ...rec(value[block]) };
    for (const field of fields) delete copy[field];
    value[block] = copy;
  }
  const tavus = rec(value.tavus);
  if ("characters" in tavus) {
    const characters: Rec = {};
    for (const [key, entry] of Object.entries(rec(tavus.characters))) {
      const { faceId: _faceId, ...rest } = rec(entry);
      characters[key] = rest;
    }
    value.tavus = { ...tavus, characters };
  }
  delete value.characterLinks;
  return value;
}

/** `raw` with its identity replaced by `identity` (the shared one). */
export function applyAvatarIdentity(raw: unknown, identity: AvatarIdentity): Rec {
  const value = stripAvatarIdentity(raw);
  for (const [block, fields] of Object.entries(identity.blocks)) {
    if (Object.keys(fields).length === 0) continue;
    value[block] = { ...rec(value[block]), ...fields };
  }
  if (Object.keys(identity.tavusFaces).length > 0) {
    const tavus = rec(value.tavus);
    const characters = { ...rec(tavus.characters) };
    for (const [key, faceId] of Object.entries(identity.tavusFaces)) {
      characters[key] = { ...rec(characters[key]), faceId };
    }
    value.tavus = { ...tavus, characters };
  }
  value.characterLinks = identity.characterLinks;
  return value;
}

/** Sandbox settings as the call must see them: own behaviour, shared identity from production. */
export function withSharedAvatarIdentity(sandboxValue: unknown, prodValue: unknown): unknown {
  return applyAvatarIdentity(sandboxValue, extractAvatarIdentity(prodValue));
}
