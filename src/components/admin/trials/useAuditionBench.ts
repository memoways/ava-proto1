import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getActiveEnvironment } from '@/services/environmentContext';
import { listCharacterRuntimeProfiles } from '@/services/experienceOrchestration';
import { loadCharacterPromptByName } from '@/services/characterPromptService';
import { getTTSSettings } from '@/services/settingsService';
import { getProviderById } from '@/services/tts/registry';
import { getFishSettings, getInworldSettings, getCartesiaSettings, loadFishSettingsFromDB, loadInworldSettingsFromDB, loadCartesiaSettingsFromDB } from '@/services/tts/providerSettings';
import type { GradiumBufferPreset } from '@/services/tts/gradiumStreamPlayer';
import { loadSpeechWorkshopReferences, currentGradiumSnapshot, proposePaddingComparison, VOCAL_CONTROLS, type VocalControl, type WorkshopReferences } from '@/services/tts/speechWorkshop';
import { readSavedSpeechPerformance, saveSpeechPerformanceSettings, EMPTY_SPEECH_PERFORMANCE, proposeSpeechMapping, type SpeechPerformanceSettings, type SpeechVoiceMapping, type SpeechAuditionSnapshot } from '@/services/tts/speechPerformanceSettings';
import { AUDITION_PROVIDERS, createAuditionCorpus, auditionVoice, createAuditionSnapshot, auditionIntent, auditionKey, SpeechAuditionRunner, type AuditionLine, type AuditionEvidence, type AuditionTransport } from '@/services/tts/speechAudition';
import { readWorkshop, saveWorkshopComparison, exportWorkshop, workshopEvidence, type WorkshopComparison, type WorkshopDocument } from '@/services/tts/speechWorkshopStore';
import type { TTSProviderId } from '@/services/tts/types';
import { ELEVENLABS_WORKSHOP_MODEL } from '@/services/tts/speechIntentWorkshop';
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
export interface BenchCharacter { promptId?: string; key: string; name: string; level: number; provider: TTSProviderId; states: Array<{ name: string; description: string }> }
export const NOTE_FIELDS = ['words', 'rhythm', 'timbre', 'artifacts'] as const;
export const NOTE_LABELS = ['Mots / pensée', 'Pauses / rythme', 'Affect / timbre', 'Clics / hoquets'];
const emptyNotes = () => ({ words: '', rhythm: '', timbre: '', artifacts: '' });
export type BenchResult = { key: string; variant: 'A' | 'B'; evidence: AuditionEvidence };
function referenceSummary(refs?: WorkshopReferences): Record<string, string> {
 return { copy: refs?.copy ?? 'inconnue', orchestration: refs?.orchestration ?? 'inconnue', compiler: refs?.compiler ?? 'inconnu', compilerSource: refs?.compilerSource ?? 'inconnue', llm: refs ? JSON.stringify(Object.fromEntries(['LLM_MODEL', 'LLM_MODEL_GM', 'LLM_TEMPERATURE', 'LLM_MAX_TOKENS', 'LLM_TOP_P', 'LLM_GM_TEMPERATURE', 'LLM_MAX_TOKENS_GM'].map(key => [key, refs.llm[key as keyof typeof refs.llm] ?? 'inconnu']))) : 'inconnu', llmSource: refs?.llmSource ?? 'inconnue', ttsSource: refs?.ttsSource ?? 'inconnue', editorialVersion: 'inconnue' };
}
function parameterReference(parameters: unknown): string {
 const allowed = ['temp', 'cfgCoef', 'paddingBonus', 'rewriteRules', 'pronunciationId', 'streamingFormat', 'streamingEnabled', 'outputFormat', 'modelId', 'model', 'referenceId', 'voiceId', 'speed', 'volume', 'temperature', 'topP', 'format', 'latency', 'stability', 'similarityBoost', 'style', 'speakerBoost', 'normalize', 'mp3Bitrate', 'chunkLength'];
 return auditionKey(Object.fromEntries(Object.entries(parameters ?? {}).filter(([key]) => allowed.includes(key))));
}
export function downloadComparison(comparison: WorkshopComparison, format: 'json' | 'text') {
 const url = URL.createObjectURL(new Blob([exportWorkshop(comparison, format)], { type: format === 'json' ? 'application/json' : 'text/plain;charset=utf-8' }));
 const a = document.createElement('a'); a.href = url; a.download = `comparaison-parole.${format === 'json' ? 'json' : 'txt'}`; a.click(); URL.revokeObjectURL(url);
}
export interface AuditionBenchOptions {
 /** The document read back after a save, and the one it was written over: the other bench of the same page may start from it. */
 onDocument?: (document: WorkshopDocument, before: WorkshopDocument | null) => void;
 /** A comparison already saved is never replaced by one of another line, voice or setting. */
 newPairApart?: boolean;
 /** How the rendering used by the game is saved; it also shows its own failures. */
 saveChanged?: SaveDraft<SpeechPerformanceSettings>;
}

/** One line in two versions, and the rendering used by the game: the logic of both admins. */
export function useAuditionBench({ onDocument, newPairApart, saveChanged }: AuditionBenchOptions = {}) {
 const environment = getActiveEnvironment();
 const [characters, setCharacters] = useState<BenchCharacter[]>([]);
 const [character, setCharacter] = useState('max');
 const [references, setReferences] = useState<Record<string, WorkshopReferences>>({});
 const [baseline, setBaseline] = useState<SpeechAuditionSnapshot | null>(null);
 const [saved, setSaved] = useState<SpeechPerformanceSettings>(EMPTY_SPEECH_PERFORMANCE);
 const [mappingDraft, setMappingDraft] = useState<SpeechPerformanceSettings>(EMPTY_SPEECH_PERFORMANCE);
 const [corpora, setCorpora] = useState<Record<string, AuditionLine[]>>({});
 const [voices, setVoices] = useState<Record<string, string>>({});
 const [provider, setProvider] = useState<TTSProviderId>('gradium');
 const [level, setLevel] = useState(3);
 const [lineIndex, setLineIndex] = useState(0);
 const [control, setControl] = useState<VocalControl>('paddingBonus');
 const [vocalValue, setVocalValue] = useState(0);
 const [speed, setSpeed] = useState(1);
 const [mappingControl, setMappingControl] = useState<'speed' | 'emotion' | 'delivery' | 'instruction'>('speed');
 const [mappingValue, setMappingValue] = useState('neutral');
 const [comparison, setComparison] = useState<'vocal' | 'pauses'>('vocal');
 const [transport, setTransport] = useState<AuditionTransport>('rest');
 const [bufferPreset, setBufferPreset] = useState<GradiumBufferPreset>('current');
 const [step, setStep] = useState(1);
 const [phase, setPhase] = useState<'initial' | 'finalists'>('initial');
 const [finalists, setFinalists] = useState<string[]>([]);
 const [results, setResults] = useState<BenchResult[]>([]);
 const [document, setDocument] = useState<WorkshopDocument | null>(null);
 const [storeReady, setStoreReady] = useState(false);
 const [name, setName] = useState('');
 const [hypothesis, setHypothesis] = useState('Un rythme global différent rend-il cette réplique plus naturelle ?');
 const [notes, setNotes] = useState(emptyNotes);
 const [unsavedNotes, setUnsavedNotes] = useState(false);
 const [decision, setDecision] = useState<WorkshopComparison['decision']>('relisten');
 const [editing, setEditing] = useState<WorkshopComparison | null>(null);
 const [loadedReferences, setLoadedReferences] = useState<Record<string, string> | null>(null);
 const [loadedCurrentIdentity, setLoadedCurrentIdentity] = useState<string | null>(null);
 const [ready, setReady] = useState(false);
 const [busy, setBusy] = useState(false);
 const [saving, setSaving] = useState(false);
 const [error, setError] = useState('');
 const [storeError, setStoreError] = useState('');
 const [status, setStatus] = useState('');
 const runner = useRef(new SpeechAuditionRunner());
 const sequence = useRef(0);
 const mounted = useRef(true);
 const currentEnvironment = useRef(environment); currentEnvironment.current = environment;
 const stop = () => { sequence.current++; runner.current.stop(); setBusy(false); };
 const resetPair = () => { stop(); setStep(1); setStatus(''); };
 const stillHere = () => mounted.current && currentEnvironment.current === environment && getActiveEnvironment() === environment;
 useEffect(() => {
  mounted.current = true;
  if (environment === 'prod') return;
  let current = true;
  const owner = runner.current;
  const invalidate = () => { sequence.current++; };
  setReady(false); setBusy(false); setSaving(false); setStoreReady(false); setDocument(null); setResults([]); setEditing(null); setNotes(emptyNotes()); setName(''); setDecision('relisten'); setLoadedReferences(null); setLoadedCurrentIdentity(null); setBaseline(null); setReferences({}); setCharacters([]); setPhase('initial'); setFinalists([]); setLineIndex(0); setControl('paddingBonus'); setComparison('vocal'); setBufferPreset('current'); setStatus(''); setStep(1); setError(''); setStoreError('');
  void readWorkshop(environment).then(value => { if (current && getActiveEnvironment() === environment) { setDocument(value); setStoreReady(true); } }).catch(e => { if (current) setStoreError(String(e)); });
  Promise.all([listCharacterRuntimeProfiles(), readSavedSpeechPerformance(environment), loadFishSettingsFromDB(), loadInworldSettingsFromDB(), loadCartesiaSettingsFromDB()]).then(async ([profiles, settings]) => {
   const loaded = await Promise.all(profiles.filter(p => ['max', 'emma'].includes(p.character_key)).map(async p => {
    const prompt = await loadCharacterPromptByName(p.display_name);
    return { key: p.character_key, name: p.display_name, promptId: prompt?.character_id, states: prompt?.speech_states ?? [], level: p.rugosite, provider: p.tts_provider as TTSProviderId };
   }));
   const refs = Object.fromEntries(await Promise.all(loaded.map(async c => [c.key, await loadSpeechWorkshopReferences(c.promptId)] as const)));
   if (!current || getActiveEnvironment() !== environment) return;
   const max = loaded.find(c => c.key === 'max');
   if (!max || !AUDITION_PROVIDERS.includes(max.provider) || !Number.isInteger(max.level)) throw new Error('Profil Max indisponible ou incomplet.');
   setCharacters(loaded); setSaved(settings); setMappingDraft(structuredClone(settings)); setReferences(refs);
   setCorpora(Object.fromEntries(loaded.map(c => [c.key, createAuditionCorpus(c.key, c.states.map(s => s.name))])));
   setVoices(Object.fromEntries(profiles.filter(p => p.tts_provider && p.tts_voice_id).map(p => [`${p.character_key}:${p.tts_provider}`, p.tts_voice_id ?? ''])));
   const base = createAuditionSnapshot('max', max.states, settings, settings.gradiumPausesEnabled === true, true);
   base.gradium = currentGradiumSnapshot('max'); setBaseline(base); setCharacter('max'); setProvider(max.provider); setLevel(max.level);
   setVocalValue(proposePaddingComparison(base.gradium.paddingBonus)); setTransport(base.gradium.streamingEnabled ? 'websocket' : 'rest'); setReady(true);
  }).catch(e => { if (current) setError(String(e)); });
  return () => { current = false; mounted.current = false; invalidate(); owner.clear(); };
 }, [environment]);
 const active = characters.find(c => c.key === character);
 const line = corpora[character]?.[lineIndex];
 const voice = auditionVoice(voices, character, provider);
 const requestedTransport = provider !== 'gradium' ? 'rest' : comparison === 'pauses' ? 'websocket' : transport;
 const a = baseline ? structuredClone(baseline) : null;
 if (a && comparison === 'pauses') a.settings.gradiumPausesEnabled = false;
 const b = a ? structuredClone(a) : null;
 if (b) {
  if (comparison === 'pauses') b.settings.gradiumPausesEnabled = true;
  else if (provider === 'gradium') b.gradium[control] = vocalValue;
  else if (line?.state && b.settings.byCharacter[character]?.[line.state]) Object.assign(b.settings.byCharacter[character][line.state], { [mappingControl]: mappingControl === 'speed' ? speed : mappingValue });
 }
 const parameters = provider === 'gradium' ? a?.gradium : provider === 'elevenlabs' ? getTTSSettings() : provider === 'fish' ? getFishSettings() : provider === 'inworld' ? getInworldSettings() : getCartesiaSettings();
 const diff = comparison === 'pauses' && provider === 'gradium' ? 'Pauses explicites : désactivées → activées (WS expérimental)'
  : provider === 'gradium' ? `${VOCAL_CONTROLS[control].label} : version actuelle = ${a?.gradium[control] ?? 'inconnue'} → essai = ${vocalValue}`
  : `${{ speed: 'Débit relatif', emotion: 'Émotion', delivery: 'Delivery', instruction: 'Instruction' }[mappingControl]} : version actuelle = ${a?.settings.byCharacter[character]?.[line?.state ?? '']?.[mappingControl] ?? 'mapping absent'} → essai = ${mappingControl === 'speed' ? speed : mappingValue}`;
 const keyFor = (snapshot: SpeechAuditionSnapshot | null) => auditionKey({ character, provider, level, line, voice, snapshot, parameters, requestedTransport, bufferPreset });
 const aResult = results.find(r => r.variant === 'A' && r.key === keyFor(a));
 const bResult = results.find(r => r.variant === 'B' && r.key === keyFor(b));
 const eligible = phase === 'initial' ? lineIndex < 2 : finalists.includes(line?.id ?? '');
 const providerParametersChanged = provider !== 'gradium' && loadedReferences?.requestedParameters && loadedReferences.requestedParameters !== parameterReference(parameters);
 const contextReady = ready && baseline?.environment === environment && baseline?.character === character;
 const valid = contextReady && !providerParametersChanged && a && b && voice && line?.text.trim() && line.state && active?.states.some(s => s.name === line.state) && a.validStates.includes(line.state) && b.validStates.includes(line.state) && eligible;
 const differs = auditionKey(a) !== auditionKey(b) && (provider === 'gradium' || a?.settings.enabled === true);
 const refs: Record<string, string> = { ...referenceSummary(references[character]), requestedParameters: parameterReference(parameters) };
 const currentIdentity = auditionKey({ settings: saved, gradium: ready ? currentGradiumSnapshot(character) : null, voice: auditionVoice(voices, character, provider) });
 const referencesChanged = !!loadedReferences && (auditionKey(loadedReferences) !== auditionKey(refs) || loadedCurrentIdentity !== currentIdentity);
 function selectCharacter(key: string) {
  resetPair(); const c = characters.find(c => c.key === key); if (!c) return;
  const base = createAuditionSnapshot(key, c.states, saved, saved.gradiumPausesEnabled === true, true); base.gradium = currentGradiumSnapshot(key);
  setCharacter(key); setLineIndex(0); setBaseline(base); setLevel(c.level); setProvider(c.provider); setComparison('vocal'); setVocalValue(proposePaddingComparison(base.gradium.paddingBonus)); setTransport(base.gradium.streamingEnabled ? 'websocket' : 'rest'); setEditing(null); setLoadedReferences(null); setLoadedCurrentIdentity(null); setNotes(emptyNotes()); setName(''); setDecision('relisten');
 }
 function patchLine(patch: Partial<AuditionLine>) { resetPair(); setCorpora(old => ({ ...old, [character]: (old[character] ?? []).map((l, i) => i === lineIndex ? { ...l, ...patch } : l) })); }
 async function listen(variant: 'A' | 'B') {
  const snapshot = variant === 'A' ? a : b;
  if (!valid || !snapshot || !line || !voice || !stillHere()) return;
  stop(); const requestId = ++sequence.current; setBusy(true); setError('');
  const key = keyFor(snapshot);
  try {
   const evidence = await runner.current.listen(key, line.text, getProviderById(provider), {
    characterKey: character, voiceId: voice, performance: auditionIntent(snapshot, line.text, line.state, level),
    ...(provider === 'gradium' ? { speechAudition: structuredClone(snapshot), bufferPreset } : {}),
    ...(provider === 'elevenlabs' ? { auditionModelId: ELEVENLABS_WORKSHOP_MODEL } : {}),
   }, requestedTransport);
   if (requestId !== sequence.current || !stillHere()) return;
   setResults(old => [{ key, variant, evidence }, ...old.filter(r => !(r.key === key && r.variant === variant))].slice(0, 32)); setStep(variant === 'A' ? 3 : 4);
  } catch (e) { if (requestId === sequence.current && stillHere()) setError(e instanceof Error ? e.message : String(e)); }
  finally { if (requestId === sequence.current && stillHere()) setBusy(false); }
 }
 const samePair = !!editing && auditionKey({ a: editing.a, b: editing.b, line: editing.line, voice: editing.voice, provider: editing.provider, level: editing.level, transport: editing.transport, buffer: editing.bufferPreset ?? 'current' }) === auditionKey({ a, b, line, voice, provider, level, transport: requestedTransport, buffer: bufferPreset });
 const savedApart = !!newPairApart && !!editing && !samePair;
 function draftComparison(): WorkshopComparison {
  if (!valid || !a || !b || !line || !voice) throw new Error('Choisir une réplique, son état et une voix avant d’enregistrer.');
  const replaced = savedApart ? null : editing;
  return { id: replaced?.id ?? crypto.randomUUID(), name, hypothesis, environment, createdAt: replaced?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(), character, provider, voice, level, line: structuredClone(line), a, b, control: comparison === 'pauses' ? 'pauses' : provider === 'gradium' ? control : mappingControl, diff, transport: requestedTransport, bufferPreset,
   references: loadedReferences ?? refs, evidence: (['A', 'B'] as const).flatMap(variant => { const result = variant === 'A' ? aResult : bResult; return result ? [workshopEvidence(result.evidence, variant)] : samePair ? editing.evidence.filter(e => e.variant === variant) : []; }), notes, decision, cost: null };
 }
 async function saveComparison() {
  stop(); setSaving(true); setStoreError(''); setStatus('');
  try {
   if (!storeReady) throw new Error('Recharger les variantes avant toute sauvegarde.');
   const value = draftComparison(); const confirmed = await saveWorkshopComparison(value, document, environment);
   if (!stillHere()) return;
   setDocument(confirmed); onDocument?.(confirmed, document); setEditing(confirmed.comparisons.find(c => c.id === value.id)!); setUnsavedNotes(false); setStatus('Comparaison enregistrée et relue dans cette sandbox. Aucun réglage du jeu modifié.');
  } catch (e) { if (stillHere()) setStoreError(e instanceof Error ? e.message : String(e)); return false; }
  finally { if (stillHere()) setSaving(false); }
 }
 /** Starts from what the other bench saved, unless that would hide a colleague's change to the comparison in hand. */
 function adoptDocument(next: WorkshopDocument, before: WorkshopDocument | null) {
  const untouched = !editing || auditionKey(next.comparisons.find(c => c.id === editing.id)) === auditionKey(editing);
  setDocument(old => untouched || auditionKey(old) === auditionKey(before) ? next : old);
 }
 async function reloadDocuments() {
  setStoreError(''); setStoreReady(false);
  try { const value = await readWorkshop(environment); if (stillHere()) { setDocument(value); setStoreReady(true); setStatus('Variantes rechargées ; votre brouillon est conservé.'); } }
  catch (e) { if (stillHere()) setStoreError(String(e)); }
 }
 function restore(c: WorkshopComparison) {
  resetPair(); runner.current.clear(); setResults([]);
  const target = characters.find(item => item.key === c.character);
  if (c.environment !== environment || !target?.states.some(s => s.name === c.line.state)) { setError('Personnage ou état absent de la fiche actuelle. Le document reste consultable et exportable.'); return; }
  setLoadedCurrentIdentity(auditionKey({ settings: saved, gradium: currentGradiumSnapshot(c.character), voice: auditionVoice(voices, c.character, c.provider) }));
  setCharacter(c.character); setProvider(c.provider); setLevel(c.level); setBaseline(structuredClone(c.a));
  setCorpora(old => ({ ...old, [c.character]: [structuredClone(c.line), ...(old[c.character] ?? []).filter(l => l.id !== c.line.id)] })); setLineIndex(0);
  setVoices(old => ({ ...old, [`${c.character}:${c.provider}`]: c.voice })); setControl(c.control in VOCAL_CONTROLS ? c.control as VocalControl : 'paddingBonus'); setComparison(c.control === 'pauses' ? 'pauses' : 'vocal');
  if (['speed', 'emotion', 'delivery', 'instruction'].includes(c.control)) { setMappingControl(c.control as typeof mappingControl); setMappingValue(String(c.b.settings.byCharacter[c.character]?.[c.line.state]?.[c.control as keyof SpeechVoiceMapping] ?? 'neutral')); }
  setVocalValue(c.control in VOCAL_CONTROLS ? c.b.gradium[c.control as VocalControl] : c.b.gradium.paddingBonus); setSpeed(c.b.settings.byCharacter[c.character]?.[c.line.state]?.speed ?? 1); setTransport(c.transport); setBufferPreset(c.bufferPreset ?? 'current'); setLoadedReferences(c.references);
  setName(c.name); setHypothesis(c.hypothesis); setNotes(c.notes); setDecision(c.decision); setEditing(c); setUnsavedNotes(false); setStatus('Brouillon chargé sans audio ni sauvegarde. Une nouvelle écoute régénère : l’ancien son exact n’est pas conservé.');
 }
 /** The current version follows the rendering just read, except for a comparison loaded with its own values. */
 function followMapping(fresh: SpeechPerformanceSettings) {
  const owner = characters.find(c => c.key === baseline?.character);
  if (!baseline || !owner || loadedReferences || (editing && unsavedNotes)) return;
  const { settings } = createAuditionSnapshot(owner.key, owner.states, fresh, fresh.gradiumPausesEnabled === true, true);
  // A new version number alone must not make a paid listening void.
  if (auditionKey({ ...settings, version: '' }) === auditionKey({ ...baseline.settings, version: '' })) return;
  setBaseline({ ...baseline, settings }); setStep(old => Math.min(old, 2));
 }
 async function saveMapping() {
  if (!contextReady) return;
  stop(); setSaving(true); setError('');
  try { const confirmed = saveChanged ? await saveChanged(mappingDraft, saved) : await saveSpeechPerformanceSettings(mappingDraft, saved, environment); if (stillHere()) { setSaved(confirmed); setMappingDraft(structuredClone(confirmed)); if (saveChanged) followMapping(confirmed); toast.success('Mapping du jeu sauvegardé et relu ; essais existants conservés.'); } }
  catch (e) { if (stillHere() && !saveChanged) setError(String(e)); return false; } finally { if (stillHere()) setSaving(false); }
 }
 /** Starts again from what is saved now; the draft of the rendering is replaced. Returns why it failed, if it did. */
 async function reloadMapping() {
  try { const fresh = await readSavedSpeechPerformance(environment); if (stillHere()) { setSaved(fresh); setMappingDraft(structuredClone(fresh)); followMapping(fresh); } return null; }
  catch (e) { return e instanceof Error ? e.message : String((e as { message?: string } | null)?.message ?? e); }
 }
 function patchMapping(state: string, patch: Partial<SpeechVoiceMapping>) {
  stop(); setMappingDraft(old => ({ ...old, byCharacter: { ...old.byCharacter, [character]: { ...old.byCharacter[character], [state]: { ...(old.byCharacter[character]?.[state] ?? proposeSpeechMapping(state, active?.states.find(s => s.name === state)?.description ?? '')), ...patch } } } }));
 }
 const mappingDirty = contextReady && auditionKey(saved) !== auditionKey(mappingDraft);
 const dropMapping = saveChanged ? () => setMappingDraft(structuredClone(saved)) : undefined;
 useUnsavedChanges({ dirty: mappingDirty, label: saveChanged ? 'Rendu des voix dans le jeu' : 'Mapping des états de parole du jeu', saving, save: saveMapping, discard: dropMapping });
 useUnsavedChanges({ dirty: unsavedNotes, label: 'Comparaison A/B : hypothèse et avis', saving, save: saveComparison, discard: onDocument ? () => setUnsavedNotes(false) : undefined,
  blocked: storeReady && name.trim() && hypothesis.trim() ? null : 'Nom et hypothèse requis.' });
 return {
  environment, characters, character, saved, mappingDraft, setMappingDraft, corpora, voices, setVoices, provider, setProvider, level, setLevel, lineIndex, setLineIndex, control, setControl, vocalValue, setVocalValue, speed, setSpeed, mappingControl, setMappingControl, mappingValue, setMappingValue, comparison, setComparison, setTransport, bufferPreset, setBufferPreset, step, setStep, phase, setPhase, finalists, setFinalists, setResults, document, storeReady, name, setName, hypothesis, setHypothesis, notes, setNotes, setUnsavedNotes, decision, setDecision, loadedReferences, ready, busy, saving, error, storeError, status, setStatus, runner, stop, resetPair, active, line, voice, requestedTransport, a, b, diff, aResult, bResult, eligible, providerParametersChanged, contextReady, valid, differs, refs, referencesChanged, selectCharacter, patchLine, listen, saveComparison, reloadDocuments, restore, saveMapping, patchMapping,
  adoptDocument, savedApart, unsavedNotes, editing, mappingDirty, reloadMapping,
 };
}
export type AuditionBench = ReturnType<typeof useAuditionBench>;
