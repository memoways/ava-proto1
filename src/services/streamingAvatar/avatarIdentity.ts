/**
 * Which avatar each character wears is typed ONCE, in the production row of
 * `ava_streaming_avatar_settings`, and read by every environment:
 * - `characterIds`: every character's IDs at every video service (Face, avatar, agent, persona…);
 * - the provider blocks' IDs (`heygen.avatarId`, `tavus.replicaId`…): the global fallbacks.
 * A sandbox row never holds them: they are ignored on read and dropped on save, so nobody copies
 * an ID by hand per sandbox.
 *
 * What stays per environment: active provider, timeouts, quality, emotions, languages, durations
 * and WHICH video service each character uses (`characterLinks.<key>.provider`): Romed may try
 * Anam while production runs Tavus, both pointing at the same central IDs.
 * Pure functions over raw JSON (they run before normalization).
 */
import {
  effectiveCharacterIds,
  stripLinkIds,
  stripTavusFaces,
  type CharacterServiceIds,
} from "./characterIds";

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
  /** Every character's IDs at every service. */
  characterIds: CharacterServiceIds;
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
  return { blocks, characterIds: effectiveCharacterIds(value) };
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
  if ("characters" in tavus) value.tavus = { ...rec(value.tavus), characters: stripTavusFaces(tavus.characters) };
  if ("characterLinks" in value) value.characterLinks = stripLinkIds(value.characterLinks);
  delete value.characterIds;
  return value;
}

/** `raw` with its identity replaced by `identity` (the shared one); its own service choices stay. */
export function applyAvatarIdentity(raw: unknown, identity: AvatarIdentity): Rec {
  const value = stripAvatarIdentity(raw);
  for (const [block, fields] of Object.entries(identity.blocks)) {
    if (Object.keys(fields).length === 0) continue;
    value[block] = { ...rec(value[block]), ...fields };
  }
  value.characterIds = identity.characterIds;
  return value;
}

/**
 * Sandbox settings as the call must see them: its own behaviour and its own service choices
 * (a character without one follows production's), the identity from production.
 */
export function withSharedAvatarIdentity(sandboxValue: unknown, prodValue: unknown): unknown {
  const value = applyAvatarIdentity(sandboxValue, extractAvatarIdentity(prodValue));
  value.characterLinks = {
    ...stripLinkIds(rec(prodValue).characterLinks),
    ...rec(value.characterLinks),
  };
  return value;
}
