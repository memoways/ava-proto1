import { describe, expect, it } from 'vitest';
import { normalizeDeliveries, heardPrefix, projectDeliveredConversation, formatPrivateDeliveryContext, type ResponseDeliveryReceipt } from './responseDelivery';
import { createEmptyConversationMemory, normalizeConversationMemory, mergeConversationMemory, filterConversationMemoryForCharacter } from './conversationMemoryV1';
const receipt: ResponseDeliveryReceipt = {turnId:'turn-1',turnIndex:1,character:'max',intent:{goal:'Répondre prudemment',points:[]},generated:'Bonjour. Mon secret.',delivered:'Bonjour.',uncertain:' Mon',privateContinuation:' secret.',status:'interrupted',scheduledSamples:100,playedSamples:50,sampleRate:24000};
describe('P1 V4 delivery memory',()=>{
  it.each([1,2,3] as const)('normalizes V%s without rewriting old facts or inventing delivery', version=>{
    const old={...createEmptyConversationMemory(),version,maxDisclosures:[{id:'old',text:'Fait historique.',sourceTurn:1}],deliveryByCharacter:undefined};
    const memory=normalizeConversationMemory(old);expect(memory.version).toBe(4);expect(memory.maxDisclosures).toEqual(old.maxDisclosures);expect(memory.deliveryByCharacter).toEqual({});
    const history=[{role:'max' as const,content:'Historique sans reçu.',timestamp:1}]; expect(projectDeliveredConversation(history)).toEqual(history);
  });
  it('only projects heard prefix, not uncertain words or private continuation',()=>{
    const projected=projectDeliveredConversation([{role:'max',content:receipt.generated,timestamp:1,delivery:receipt}]);expect(projected[0].content).toBe('Bonjour.');
    expect(projectDeliveredConversation([{role:'max',content:receipt.generated,timestamp:1,delivery:{...receipt,delivered:''}}])).toEqual([]);
    expect(formatPrivateDeliveryContext([receipt])).toContain('ne pas affirmer entendue');
  });
  it('keeps receipts and intentions isolated even after factual GM merge',()=>{
    const memory=normalizeConversationMemory({...createEmptyConversationMemory(),deliveryByCharacter:{max:[receipt],emma:[{...receipt,character:'emma',turnId:'emma-1'}]}});
    const merged=mergeConversationMemory(memory,{userFacts:['Alice appelle.']},2,'max');
    expect(merged.deliveryByCharacter?.max).toEqual([receipt]);
    const emma=filterConversationMemoryForCharacter(merged,'emma');expect(emma.deliveryByCharacter?.max).toBeUndefined();expect(emma.characterStates?.max).toBeUndefined();expect(emma.maxDisclosures).toEqual([]);
    expect(emma.deliveryByCharacter?.emma?.[0].character).toBe('emma');
  });
  it('rejects foreign receipts and invented prefix while bounding storage',()=>{
    const normalized=normalizeDeliveries({max:[{...receipt,character:'emma'}, {...receipt,delivered:'Ava est ici.',uncertain:'faux'}]});expect(normalized.max).toHaveLength(1);expect(normalized.max?.[0].delivered).toBe('');expect(normalized.max?.[0].privateContinuation).toBe(receipt.generated);
    expect(normalizeDeliveries({max:Array.from({length:50},(_,i)=>({...receipt,turnId:`t${i}`}))}).max).toHaveLength(16);
  });
});


describe('heardPrefix (interruption douce)', () => {
  const generated = 'Bonjour à toi. Je voulais te dire quelque chose. Et puis tu verras.';
  it('keeps the sentences heard to the end, in order, as a prefix of the generated text', () => {
    const r = heardPrefix(generated, ['Bonjour à toi.', 'Je voulais te dire quelque chose.']);
    expect(r.delivered).toBe('Bonjour à toi. Je voulais te dire quelque chose.');
    expect(generated.startsWith(r.delivered)).toBe(true);
    expect(r.uncertain).toBe(' Et puis tu verras.');
    // Survives the stored form: the uncertain part still follows the heard prefix exactly.
    const stored = normalizeDeliveries({ max: [{ ...receipt, generated, delivered: r.delivered, uncertain: r.uncertain, privateContinuation: '' }] }).max?.[0];
    expect(stored?.uncertain).toBe(' Et puis tu verras.');
  });
  it('is empty when nothing was heard to the end, and stops at a segment that does not match', () => {
    expect(heardPrefix(generated, [])).toEqual({ delivered: '', uncertain: generated });
    expect(heardPrefix(generated, ['Bonjour à toi.', 'Autre chose.']).delivered).toBe('Bonjour à toi.');
  });
  it('does not skip a sentence: a later segment alone is not a heard prefix', () => {
    expect(heardPrefix(generated, ['Et puis tu verras.']).delivered).toBe('');
  });
  it('everything heard gives no uncertain part', () => {
    expect(heardPrefix(generated, ['Bonjour à toi.', 'Je voulais te dire quelque chose.', 'Et puis tu verras.']).uncertain).toBe('');
  });
});

describe('private note of a cut reply with no confirmed text', () => {
  const cut: ResponseDeliveryReceipt = { ...receipt, status: 'cancelled', delivered: '', uncertain: receipt.generated, privateContinuation: '', scheduledSamples: null, playedSamples: null, sampleRate: null };
  it('says how long the voice ran, without claiming which words were heard', () => {
    const note = formatPrivateDeliveryContext([{ ...cut, audibleMs: 6200 }]);
    expect(note).toContain('environ 6 secondes');
    expect(note).toContain('on ne sait pas jusqu\'où');
    expect(note).toContain('(aucun confirmé)');
  });
  it('says the player hardly heard it under two seconds', () => {
    expect(formatPrivateDeliveryContext([{ ...cut, audibleMs: 400 }])).toContain('pratiquement pas entendu');
  });
  it('adds nothing when the duration is unknown or a prefix is confirmed', () => {
    expect(formatPrivateDeliveryContext([cut])).not.toMatch(/secondes|pratiquement/);
    expect(formatPrivateDeliveryContext([{ ...cut, delivered: 'Bonjour.', uncertain: ' Mon secret.', audibleMs: 6200 }])).not.toMatch(/secondes|pratiquement/);
  });
});

describe('a reply the player cut before hearing it (lot 19)', () => {
  // Call f014f1db, turn 14: cut after 0.2 s, then copied word for word on the next turn.
  const reply = 'Peter, c’est le mari d’Anne. C’est pour ça qu’elle le cherchait avec moi.';
  const cut: ResponseDeliveryReceipt = { ...receipt, intent: { goal: 'Dire qui est Peter', points: [] }, generated: reply, delivered: '', uncertain: reply,
    privateContinuation: '', status: 'cancelled', scheduledSamples: null, playedSamples: null, sampleRate: null, audibleMs: 232, cutByPlayer: true };

  it('gives the character no private note, so it has nothing to copy', () => {
    expect(formatPrivateDeliveryContext([cut])).toBe('');
    expect(formatPrivateDeliveryContext([{ ...cut, audibleMs: 0 }])).toBe('');
  });
  it('stays out of the note of the following turns too', () => {
    expect(formatPrivateDeliveryContext([cut, { ...receipt, turnId: 'turn-2', turnIndex: 2, status: 'completed' }])).toBe('');
  });
  it('keeps the note once the voice ran two seconds, or when its duration is unknown', () => {
    expect(formatPrivateDeliveryContext([{ ...cut, audibleMs: 2107 }])).toContain(reply);
    expect(formatPrivateDeliveryContext([{ ...cut, audibleMs: undefined }])).toContain(reply);
  });
  it('keeps the note of a reply nobody cut', () => {
    expect(formatPrivateDeliveryContext([{ ...cut, cutByPlayer: undefined }])).toContain(reply);
  });
});

describe('a reply the player cut after hearing its start (lot 19b)', () => {
  // Call 01214128, turn cut after 4.7 s, then copied word for word on the next turn.
  const reply = 'C’est un camp de quarantaine. Les autorités y mettent les personnes contaminées…';
  const cut: ResponseDeliveryReceipt = { ...receipt, intent: { goal: 'Expliquer le camp', points: [] }, generated: reply, delivered: '', uncertain: reply,
    privateContinuation: '', status: 'cancelled', scheduledSamples: null, playedSamples: null, sampleRate: null, audibleMs: 4712, cutByPlayer: true };

  it('asks to answer the new sentence instead of resuming', () => {
    const note = formatPrivateDeliveryContext([cut]);
    expect(note).toContain(reply);
    expect(note).toContain('environ 5 secondes');
    expect(note).toContain('sans recommencer cette réplique');
    expect(note).not.toMatch(/à reprendre|Continuation|Expliquer le camp/);
  });
  it('does not claim a duration it does not know', () => {
    expect(formatPrivateDeliveryContext([{ ...cut, audibleMs: undefined }])).not.toMatch(/secondes/);
  });
  it('keeps the resume note when a prefix is confirmed heard', () => {
    expect(formatPrivateDeliveryContext([{ ...cut, delivered: 'C’est un camp de quarantaine.', uncertain: '' }])).toContain('à reprendre');
  });
});
