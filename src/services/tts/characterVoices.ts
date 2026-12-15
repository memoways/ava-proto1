import { supabase } from '@/integrations/supabase/client';
import { AVA_CHARACTER_REGISTRY } from '../characterRegistry';
import { getActiveEnvironment, readEnvironmentStorage, writeEnvironmentStorage } from '../environmentContext';
import type { TTSProviderId } from './types';

/**
 * One place for every character's voice ID at every TTS provider (« Personnages ›
 * Identifiants »). The IDs are the same for every environment: the production row of
 * `ava_tts_character_voices` holds them and a sandbox row is ignored (an environment only
 * chooses WHICH provider a character uses). The game reads the catalogue voice of the provider
 * of its profile and falls back to `character_runtime_profiles.tts_voice_id`.
 */
export const CHARACTER_VOICES_KEY = 'ava_tts_character_voices';
/** Derived from the character registry: a new character appears everywhere without another edit. */
export const VOICE_CHARACTERS: ReadonlyArray<{ key: string; label: string }> = AVA_CHARACTER_REGISTRY.entries.map(
 entry => ({ key: entry.key, label: entry.displayName }),
);
export const VOICE_PROVIDERS: TTSProviderId[] = ['gradium', 'fish', 'elevenlabs', 'inworld', 'cartesia'];
export type CharacterVoiceCatalogue = Record<string, Partial<Record<TTSProviderId, string>>>;

function clean(value: unknown): CharacterVoiceCatalogue {
 const result: CharacterVoiceCatalogue = {};
 if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
 for (const { key } of VOICE_CHARACTERS) {
  const row = (value as Record<string, unknown>)[key];
  if (!row || typeof row !== 'object') continue;
  for (const provider of VOICE_PROVIDERS) {
   const id = (row as Record<string, unknown>)[provider];
   if (typeof id === 'string' && id.trim()) (result[key] ??= {})[provider] = id.trim();
  }
 }
 return result;
}
/** Voice IDs are opaque provider identifiers: no spaces, bounded length. */
export function voiceIdError(id: string): string | null {
 const value = id.trim();
 if (!value) return null;
 if (value.length > 200) return 'Identifiant trop long (200 caractères au plus).';
 if (/\s/.test(value)) return 'Un identifiant de voix ne contient pas d’espace.';
 return null;
}
export function getCharacterVoices(): CharacterVoiceCatalogue {
 try { const raw = readEnvironmentStorage(CHARACTER_VOICES_KEY); return raw ? clean(JSON.parse(raw)) : {}; } catch { return {}; }
}
async function readProdVoices(): Promise<unknown | null> {
 const { data, error } = await supabase.from('admin_settings' as never).select('value')
  .eq('key', CHARACTER_VOICES_KEY).eq('environment_id', 'prod').maybeSingle();
 if (error) throw error;
 return (data as { value?: unknown } | null)?.value ?? null;
}
export async function loadCharacterVoicesFromDB(): Promise<CharacterVoiceCatalogue> {
 try {
  const shared = clean(await readProdVoices());
  writeEnvironmentStorage(CHARACTER_VOICES_KEY, JSON.stringify(shared));
  return shared;
 } catch (error) {
  console.warn('[Voices] shared catalogue not read:', error);
  return getCharacterVoices();
 }
}
/** Saves into the production row (shared by every environment), then rereads it; a different readback is reported, never assumed saved. */
export async function saveCharacterVoices(value: CharacterVoiceCatalogue): Promise<CharacterVoiceCatalogue> {
 const next = clean(value);
 for (const row of Object.values(next)) for (const id of Object.values(row)) { const error = voiceIdError(id ?? ''); if (error) throw new Error(error); }
 const { error } = await supabase.from('admin_settings' as never)
  .upsert({ key: CHARACTER_VOICES_KEY, environment_id: 'prod', value: next, updated_at: new Date().toISOString() } as never, { onConflict: 'key,environment_id' });
 if (error) throw error;
 const confirmed = clean(await readProdVoices());
 const mismatch = Object.entries(next).some(([character, row]) => Object.entries(row).some(([provider, id]) => confirmed[character]?.[provider as TTSProviderId] !== id));
 if (mismatch) throw new Error('Relecture différente : voix non confirmées. Rechargez la page.');
 writeEnvironmentStorage(CHARACTER_VOICES_KEY, JSON.stringify(confirmed), getActiveEnvironment());
 return confirmed;
}
export function characterVoice(catalogue: CharacterVoiceCatalogue, character: string, provider: TTSProviderId | null | undefined): string | null {
 return provider ? catalogue[character]?.[provider]?.trim() || null : null;
}
interface ProfileVoice { id: string; character_key: string; tts_provider: string | null; tts_voice_id: string | null }
/** Keeps voices already used by the game when the catalogue has no entry yet, so nothing is lost. */
export function seedFromProfiles(catalogue: CharacterVoiceCatalogue, profiles: ProfileVoice[]): CharacterVoiceCatalogue {
 const next = structuredClone(catalogue);
 for (const profile of profiles) {
  const provider = profile.tts_provider as TTSProviderId | null;
  if (!provider || !VOICE_PROVIDERS.includes(provider) || !profile.tts_voice_id?.trim() || next[profile.character_key]?.[provider]) continue;
  if (!VOICE_CHARACTERS.some(c => c.key === profile.character_key)) continue;
  (next[profile.character_key] ??= {})[provider] = profile.tts_voice_id.trim();
 }
 return next;
}
/** Profiles whose provider has a catalogue voice different from the one the game uses. */
export function profilesToSync(catalogue: CharacterVoiceCatalogue, profiles: ProfileVoice[]): Array<{ id: string; character: string; voice: string }> {
 return profiles.flatMap(profile => {
  const voice = characterVoice(catalogue, profile.character_key, profile.tts_provider as TTSProviderId | null);
  return voice && voice !== profile.tts_voice_id ? [{ id: profile.id, character: profile.character_key, voice }] : [];
 });
}
