import { beforeEach, describe, expect, it, vi } from 'vitest';
const store = vi.hoisted(() => ({ prod: undefined as unknown, upserts: [] as unknown[], tamper: false }));
vi.mock('@/integrations/supabase/client', () => ({
 supabase: { from: () => ({
  select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: store.tamper ? { value: { max: { fish: 'other' } } } : store.prod === undefined ? null : { value: store.prod }, error: null }) }) }) }),
  upsert: async (row: { value: unknown; environment_id: string }) => { store.upserts.push(row); store.prod = structuredClone(row.value); return { error: null }; },
 }) },
}));
import { CHARACTER_VOICES_KEY, VOICE_CHARACTERS, characterVoice, loadCharacterVoicesFromDB, profilesToSync, saveCharacterVoices, seedFromProfiles, voiceIdError } from './characterVoices';

const profiles = [
 { id: 'p-max', character_key: 'max', tts_provider: 'gradium', tts_voice_id: 'max-old' },
 { id: 'p-emma', character_key: 'emma', tts_provider: 'gradium', tts_voice_id: 'emma-gradium' },
 { id: 'p-leo', character_key: 'leo', tts_provider: null, tts_voice_id: null },
];
describe('AP4-bis — one voice catalogue for four characters and five providers', () => {
 beforeEach(() => { Object.assign(store, { prod: undefined, upserts: [], tamper: false }); });
 it('lists the four registered characters, derived from the registry', () => {
  expect(VOICE_CHARACTERS.map(c => c.key)).toEqual(['max', 'emma', 'ava', 'leo']);
 });
 it('saves trimmed IDs into the production row, rereads them and refuses a different readback', async () => {
  const saved = await saveCharacterVoices({ max: { gradium: ' max-new ', fish: '' }, ava: { cartesia: 'ava-c' }, unknown: { fish: 'x' } });
  expect(saved).toEqual({ max: { gradium: 'max-new' }, ava: { cartesia: 'ava-c' } });
  expect(store.upserts).toEqual([expect.objectContaining({ key: CHARACTER_VOICES_KEY, environment_id: 'prod', value: saved })]);
  store.tamper = true;
  await expect(saveCharacterVoices({ max: { fish: 'max-fish' } })).rejects.toThrow('Relecture différente');
 });
 it('reads the production row only: the same IDs for every environment', async () => {
  store.prod = { max: { fish: 'shared' } };
  expect(await loadCharacterVoicesFromDB()).toEqual({ max: { fish: 'shared' } });
 });
 it('rejects IDs with spaces or too long before writing', async () => {
  expect(voiceIdError('abc def')).toMatch(/espace/); expect(voiceIdError('x'.repeat(201))).toMatch(/trop long/); expect(voiceIdError('')).toBeNull();
  await expect(saveCharacterVoices({ max: { fish: 'a b' } })).rejects.toThrow(/espace/); expect(store.upserts).toHaveLength(0);
 });
 it('keeps voices already used by the game, and lists only profiles whose voice must follow the catalogue', () => {
  const seeded = seedFromProfiles({ max: { gradium: 'max-new' } }, profiles);
  expect(seeded).toEqual({ max: { gradium: 'max-new' }, emma: { gradium: 'emma-gradium' } });
  expect(profilesToSync(seeded, profiles)).toEqual([{ id: 'p-max', character: 'max', voice: 'max-new' }]);
  expect(characterVoice(seeded, 'emma', 'fish')).toBeNull(); expect(characterVoice(seeded, 'emma', null)).toBeNull();
 });
});
